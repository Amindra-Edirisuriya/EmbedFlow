import { createHash } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import type { Model, Types } from 'mongoose';
import {
  Activity,
  BomItem,
  Component,
  Firmware,
  FirmwareBuild,
  HardwareDesign,
  Notification,
  Pipeline,
  PipelineRun,
  Project,
  Report,
  TestRun,
  TestSuite,
  ValidationRun,
} from '../models/index.js';
import { PIPELINE_STAGES } from '../config/constants.js';
import { env } from '../config/env.js';
import { boardInfo, generateBuild } from '../services/firmwareEngine.js';
import { planRun, PIPELINE_SIMULATION_NOTICE, stageLogs } from '../services/pipelineEngine.js';
import { generateResults, summarize } from '../services/testEngine.js';
import { outcomeFromIssues, simulateRuleCheck } from '../services/validationEngine.js';
import { seededRandom } from '../utils/random.js';

/**
 * Seeds a realistic demonstration workspace for one user. Every record is flagged isDemo so the
 * UI can label it, and simulated runs keep engine='simulated'.
 */

const DAY = 86_400_000;
const ago = (days: number, hours = 0) => new Date(Date.now() - days * DAY - hours * 3_600_000);
const sha = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 7);

// Mongoose treats createdAt as immutable, so backdating goes through the raw driver.
async function backdate(model: Model<any>, items: { id: unknown; at: Date; updated?: Date }[]) {
  if (!items.length) return;
  await model.collection.bulkWrite(
    items.map((i) => ({ updateOne: { filter: { _id: i.id as Types.ObjectId }, update: { $set: { createdAt: i.at, updatedAt: i.updated ?? i.at } } } })),
  );
}

const lookup = (pn: string) => `https://octopart.com/search?q=${encodeURIComponent(pn)}`;

const COMPONENTS = [
  // Resistors
  { name: 'Thick film resistor 10 kΩ 1%', category: 'Resistors', manufacturer: 'Yageo', partNumber: 'RC0603FR-0710KL', package: '0603', value: '10kΩ', description: 'General purpose pull-up / divider resistor', voltageRating: '75 V', currentRating: '', powerRating: '0.1 W', unitPrice: 0.01, stock: 4800 },
  { name: 'Thick film resistor 330 Ω 1%', category: 'Resistors', manufacturer: 'Yageo', partNumber: 'RC0603FR-07330RL', package: '0603', value: '330Ω', description: 'LED current limiting resistor', voltageRating: '75 V', currentRating: '', powerRating: '0.1 W', unitPrice: 0.01, stock: 2500 },
  { name: 'Thick film resistor 4.7 kΩ 1%', category: 'Resistors', manufacturer: 'Vishay', partNumber: 'CRCW08054K70FKEA', package: '0805', value: '4.7kΩ', description: 'I²C bus pull-up resistor', voltageRating: '150 V', currentRating: '', powerRating: '0.125 W', unitPrice: 0.02, stock: 1200 },
  // Capacitors
  { name: 'MLCC 100 nF 16 V X7R', category: 'Capacitors', manufacturer: 'Murata', partNumber: 'GRM188R71C104KA01D', package: '0603', value: '100nF', description: 'Decoupling capacitor', voltageRating: '16 V', currentRating: '', powerRating: '', unitPrice: 0.01, stock: 9000 },
  { name: 'MLCC 10 µF 25 V X5R', category: 'Capacitors', manufacturer: 'Samsung Electro-Mechanics', partNumber: 'CL21A106KAYNNNE', package: '0805', value: '10µF', description: 'Bulk decoupling for regulators', voltageRating: '25 V', currentRating: '', powerRating: '', unitPrice: 0.05, stock: 3000 },
  { name: 'MLCC 1 µF 50 V X5R', category: 'Capacitors', manufacturer: 'Samsung Electro-Mechanics', partNumber: 'CL10A105KB8NNNC', package: '0603', value: '1µF', description: 'Local decoupling and RC timing', voltageRating: '50 V', currentRating: '', powerRating: '', unitPrice: 0.02, stock: 4000 },
  // Inductors
  { name: 'Shielded power inductor 4.7 µH', category: 'Inductors', manufacturer: 'Bourns', partNumber: 'SRN4018-4R7M', package: '4.0×4.0 mm', value: '4.7µH', description: 'Buck converter output inductor', voltageRating: '', currentRating: '1.9 A', powerRating: '', unitPrice: 0.28, stock: 250 },
  { name: 'WE-TPC power inductor 10 µH', category: 'Inductors', manufacturer: 'Würth Elektronik', partNumber: '744043100', package: '4.8×4.8 mm', value: '10µH', description: 'Low profile SMD power inductor', voltageRating: '', currentRating: '1.0 A', powerRating: '', unitPrice: 0.62, stock: 140 },
  // Diodes
  { name: 'Small signal switching diode', category: 'Diodes', manufacturer: 'Diodes Incorporated', partNumber: '1N4148W-7-F', package: 'SOD-123', value: '', description: 'Fast switching diode', voltageRating: '75 V', currentRating: '300 mA', powerRating: '0.4 W', unitPrice: 0.03, stock: 1500 },
  { name: 'Schottky rectifier 40 V 3 A', category: 'Diodes', manufacturer: 'Vishay', partNumber: 'SS34-E3/57T', package: 'SMA (DO-214AC)', value: '', description: 'Reverse polarity protection and flyback diode', voltageRating: '40 V', currentRating: '3 A', powerRating: '', unitPrice: 0.12, stock: 800 },
  { name: 'TVS diode 5 V unidirectional', category: 'Diodes', manufacturer: 'Littelfuse', partNumber: 'SMBJ5.0A', package: 'SMB (DO-214AA)', value: '', description: 'Transient voltage suppression on 5 V input', voltageRating: '5 V', currentRating: '', powerRating: '600 W (peak)', unitPrice: 0.18, stock: 300 },
  // Transistors
  { name: 'NPN general purpose transistor', category: 'Transistors', manufacturer: 'onsemi', partNumber: 'MMBT3904LT1G', package: 'SOT-23', value: '', description: 'Low-side switching and level shifting', voltageRating: '40 V', currentRating: '200 mA', powerRating: '0.225 W', unitPrice: 0.03, stock: 1200 },
  { name: 'NPN general purpose transistor', category: 'Transistors', manufacturer: 'Nexperia', partNumber: 'BC847B,215', package: 'SOT-23', value: '', description: 'Small signal amplification and switching', voltageRating: '45 V', currentRating: '100 mA', powerRating: '0.25 W', unitPrice: 0.02, stock: 900 },
  // MOSFETs
  { name: 'N-channel logic level MOSFET 30 V', category: 'MOSFETs', manufacturer: 'Alpha & Omega Semiconductor', partNumber: 'AO3400A', package: 'SOT-23', value: '', description: 'Low-side load switch driven from 3.3 V logic', voltageRating: '30 V', currentRating: '5.7 A', powerRating: '1.4 W', unitPrice: 0.08, stock: 700 },
  { name: 'P-channel MOSFET 30 V', category: 'MOSFETs', manufacturer: 'Alpha & Omega Semiconductor', partNumber: 'AO3401A', package: 'SOT-23', value: '', description: 'High-side power switching', voltageRating: '-30 V', currentRating: '-4 A', powerRating: '1.4 W', unitPrice: 0.08, stock: 500 },
  { name: 'N-channel logic level power MOSFET 55 V', category: 'MOSFETs', manufacturer: 'Infineon', partNumber: 'IRLZ44NPBF', package: 'TO-220AB', value: '', description: 'Solenoid valve and pump driver', voltageRating: '55 V', currentRating: '47 A', powerRating: '110 W', unitPrice: 1.45, stock: 60 },
  // ICs
  { name: 'LDO regulator 3.3 V 1 A', category: 'ICs', manufacturer: 'Advanced Monolithic Systems', partNumber: 'AMS1117-3.3', package: 'SOT-223', value: '3.3V', description: 'Low dropout linear regulator', voltageRating: '15 V (max input)', currentRating: '1 A', powerRating: '', unitPrice: 0.15, stock: 400 },
  { name: 'USB to UART bridge', category: 'ICs', manufacturer: 'Silicon Labs', partNumber: 'CP2102N-A02-GQFN28', package: 'QFN-28', value: '', description: 'USB programming and debug interface', voltageRating: '3.6 V', currentRating: '', powerRating: '', unitPrice: 2.1, stock: 90 },
  { name: 'Current/power monitor with I²C', category: 'ICs', manufacturer: 'Texas Instruments', partNumber: 'INA219AIDCNR', package: 'SOT-23-8', value: '', description: 'High-side current shunt and power monitor', voltageRating: '26 V (bus)', currentRating: '', powerRating: '', unitPrice: 1.95, stock: 120 },
  { name: 'Dual operational amplifier', category: 'ICs', manufacturer: 'Texas Instruments', partNumber: 'LM358DR', package: 'SOIC-8', value: '', description: 'Sensor signal conditioning', voltageRating: '32 V', currentRating: '', powerRating: '', unitPrice: 0.22, stock: 350 },
  { name: '16-bit ADC with PGA, 4 channel', category: 'ICs', manufacturer: 'Texas Instruments', partNumber: 'ADS1115IDGSR', package: 'VSSOP-10', value: '', description: 'Precision analog acquisition over I²C', voltageRating: '5.5 V', currentRating: '', powerRating: '', unitPrice: 4.2, stock: 45 },
  // Microcontrollers
  { name: 'ESP32 Wi-Fi + Bluetooth module', category: 'Microcontrollers', manufacturer: 'Espressif Systems', partNumber: 'ESP32-WROOM-32E', package: 'Module (18×25.5 mm)', value: '', description: 'Dual-core Xtensa LX6 module with 4 MB flash', voltageRating: '3.0–3.6 V', currentRating: '', powerRating: '', unitPrice: 3.4, stock: 75 },
  { name: 'ESP32-S3 Wi-Fi + BLE module', category: 'Microcontrollers', manufacturer: 'Espressif Systems', partNumber: 'ESP32-S3-WROOM-1-N8R2', package: 'Module (18×25.5 mm)', value: '', description: 'Dual-core LX7, 8 MB flash, 2 MB PSRAM', voltageRating: '3.0–3.6 V', currentRating: '', powerRating: '', unitPrice: 4.1, stock: 40 },
  { name: 'ESP32-C3 Wi-Fi + BLE module', category: 'Microcontrollers', manufacturer: 'Espressif Systems', partNumber: 'ESP32-C3-MINI-1', package: 'Module (13.2×16.6 mm)', value: '', description: 'Single-core RISC-V module, 4 MB flash', voltageRating: '3.0–3.6 V', currentRating: '', powerRating: '', unitPrice: 2.2, stock: 60 },
  { name: '8-bit AVR microcontroller', category: 'Microcontrollers', manufacturer: 'Microchip Technology', partNumber: 'ATmega328P-AU', package: 'TQFP-32', value: '', description: '32 KB flash, 2 KB SRAM, 20 MHz', voltageRating: '1.8–5.5 V', currentRating: '', powerRating: '', unitPrice: 2.6, stock: 30 },
  { name: 'ARM Cortex-M3 MCU 64 KB', category: 'Microcontrollers', manufacturer: 'STMicroelectronics', partNumber: 'STM32F103C8T6', package: 'LQFP-48', value: '', description: '72 MHz Cortex-M3 with USB and CAN', voltageRating: '2.0–3.6 V', currentRating: '', powerRating: '', unitPrice: 3.1, stock: 25 },
  // Sensors
  { name: 'Humidity, pressure and temperature sensor', category: 'Sensors', manufacturer: 'Bosch Sensortec', partNumber: 'BME280', package: 'LGA-8 (2.5×2.5 mm)', value: '', description: 'Environmental sensor with I²C/SPI', voltageRating: '1.71–3.6 V', currentRating: '3.6 µA @ 1 Hz', powerRating: '', unitPrice: 4.5, stock: 50 },
  { name: 'Digital humidity and temperature sensor', category: 'Sensors', manufacturer: 'Sensirion', partNumber: 'SHT31-DIS-B', package: 'DFN-8', value: '', description: '±2% RH accuracy, I²C', voltageRating: '2.15–5.5 V', currentRating: '', powerRating: '', unitPrice: 4.8, stock: 35 },
  { name: 'Photoacoustic CO₂ sensor', category: 'Sensors', manufacturer: 'Sensirion', partNumber: 'SCD40-D-R2', package: 'LGA (10.1×10.1 mm)', value: '', description: 'CO₂, temperature and humidity over I²C', voltageRating: '2.4–5.5 V', currentRating: '', powerRating: '', unitPrice: 29.0, stock: 8 },
  { name: 'Hall-effect current sensor ±20 A', category: 'Sensors', manufacturer: 'Allegro MicroSystems', partNumber: 'ACS712ELCTR-20A-T', package: 'SOIC-8', value: '', description: 'Isolated AC/DC current sensing', voltageRating: '5 V', currentRating: '±20 A', powerRating: '', unitPrice: 3.6, stock: 20 },
  { name: '1-Wire digital thermometer', category: 'Sensors', manufacturer: 'Analog Devices (Maxim)', partNumber: 'DS18B20+', package: 'TO-92', value: '', description: 'Soil / water temperature probe sensor', voltageRating: '3.0–5.5 V', currentRating: '', powerRating: '', unitPrice: 3.9, stock: 40 },
  // Connectors
  { name: 'JST PH 2-pin header, vertical', category: 'Connectors', manufacturer: 'JST', partNumber: 'B2B-PH-K-S(LF)(SN)', package: 'THT, 2.0 mm pitch', value: '', description: 'Battery / sensor connector', voltageRating: '100 V', currentRating: '2 A', powerRating: '', unitPrice: 0.1, stock: 600 },
  { name: 'USB Type-C receptacle, USB 2.0', category: 'Connectors', manufacturer: 'GCT', partNumber: 'USB4105-GF-A', package: 'SMD/THT', value: '', description: 'Power and data input', voltageRating: '20 V', currentRating: '3 A', powerRating: '', unitPrice: 0.75, stock: 150 },
  { name: 'Terminal block 2 pos 5.08 mm', category: 'Connectors', manufacturer: 'Phoenix Contact', partNumber: '1935161', package: 'THT, 5.08 mm pitch', value: '', description: 'Field wiring for valves and pumps', voltageRating: '250 V', currentRating: '16 A', powerRating: '', unitPrice: 0.65, stock: 220 },
  { name: 'Pin header 4-pin 2.54 mm', category: 'Connectors', manufacturer: 'Würth Elektronik', partNumber: '61300411121', package: 'THT, 2.54 mm pitch', value: '', description: 'I²C / debug header', voltageRating: '250 V', currentRating: '3 A', powerRating: '', unitPrice: 0.12, stock: 800 },
] as const;

export async function seedDemoWorkspace(owner: Types.ObjectId, actor: string): Promise<void> {
  const rng = seededRandom(owner.toString());

  // ---------- Projects ----------
  const projectDefs = [
    { name: 'Smart Environmental Monitoring System', key: 'SEMS', description: 'Battery-powered ESP32 sensor node measuring temperature, humidity, pressure and CO₂, publishing telemetry over MQTT to a cloud dashboard.', category: 'IoT', hardwarePlatform: 'ESP32', microcontroller: 'ESP32-WROOM-32E', status: 'in_progress', progress: 62, startDate: ago(74), targetDate: ago(-46), tags: ['mqtt', 'low-power', 'sensors'], updated: ago(0, 2) },
    { name: 'Automated Irrigation Controller', key: 'AIC', description: 'Four-zone irrigation controller with soil moisture sensing, solenoid valve drivers and a scheduling web UI served from the ESP32-S3.', category: 'Embedded Systems', hardwarePlatform: 'ESP32', microcontroller: 'ESP32-S3-WROOM-1', status: 'testing', progress: 84, startDate: ago(120), targetDate: ago(-14), tags: ['valves', 'scheduling', 'web-ui'], updated: ago(0, 6) },
    { name: 'Smart Energy Monitoring', key: 'SEM', description: 'Non-invasive mains energy monitor using INA219 and ACS712 current sensing on an ESP32-C3, reporting kWh usage per circuit.', category: 'Electronics', hardwarePlatform: 'ESP32', microcontroller: 'ESP32-C3-MINI-1', status: 'planning', progress: 18, startDate: ago(12), targetDate: ago(-95), tags: ['power', 'metering'], updated: ago(1, 3) },
    { name: 'Line Following Robot', key: 'LFR', description: 'Differential drive robot with an IR reflectance array and PID steering on an Arduino Uno. Used as a teaching platform.', category: 'Robotics', hardwarePlatform: 'Arduino', microcontroller: 'ATmega328P', status: 'completed', progress: 100, startDate: ago(160), targetDate: ago(40), tags: ['pid', 'education'], updated: ago(18) },
    { name: 'Portable Data Logger', key: 'PDL', description: 'Handheld 4-channel 16-bit data logger with SD card storage. On hold pending enclosure redesign.', category: 'Electronics', hardwarePlatform: 'STM32', microcontroller: 'STM32F103C8T6', status: 'on_hold', progress: 35, startDate: ago(90), targetDate: ago(-30), tags: ['adc', 'sd-card'], updated: ago(9) },
  ] as const;
  const projects = await Project.insertMany(projectDefs.map(({ updated: _u, ...p }) => ({ ...p, owner, isDemo: true })));
  await backdate(Project, projects.map((p, i) => ({ id: p._id, at: projectDefs[i]!.startDate, updated: projectDefs[i]!.updated })));
  const [sems, aic, sem, lfr, pdl] = projects as unknown as [(typeof projects)[0], (typeof projects)[0], (typeof projects)[0], (typeof projects)[0], (typeof projects)[0]];

  // ---------- Components ----------
  const components = await Component.insertMany(COMPONENTS.map((c) => ({ ...c, owner, datasheetUrl: lookup(c.partNumber), isDemo: true })));
  const byPn = (pn: string) => components.find((c) => c.partNumber === pn)!;

  // ---------- BOM ----------
  const bomDefs: { project: typeof sems; pn: string; ref: string; qty: number }[] = [
    { project: sems, pn: 'ESP32-WROOM-32E', ref: 'U1', qty: 1 },
    { project: sems, pn: 'BME280', ref: 'U2', qty: 1 },
    { project: sems, pn: 'SCD40-D-R2', ref: 'U3', qty: 1 },
    { project: sems, pn: 'AMS1117-3.3', ref: 'U4', qty: 1 },
    { project: sems, pn: 'CP2102N-A02-GQFN28', ref: 'U5', qty: 1 },
    { project: sems, pn: 'GRM188R71C104KA01D', ref: 'C1, C2, C3, C4, C5, C6', qty: 6 },
    { project: sems, pn: 'CL21A106KAYNNNE', ref: 'C7, C8', qty: 2 },
    { project: sems, pn: 'RC0603FR-0710KL', ref: 'R1, R2, R3, R4', qty: 4 },
    { project: sems, pn: 'CRCW08054K70FKEA', ref: 'R5, R6', qty: 2 },
    { project: sems, pn: 'SS34-E3/57T', ref: 'D1', qty: 1 },
    { project: sems, pn: 'AO3401A', ref: 'Q1', qty: 1 },
    { project: sems, pn: 'USB4105-GF-A', ref: 'J1', qty: 1 },
    { project: sems, pn: 'B2B-PH-K-S(LF)(SN)', ref: 'J2', qty: 1 },
    { project: aic, pn: 'ESP32-S3-WROOM-1-N8R2', ref: 'U1', qty: 1 },
    { project: aic, pn: 'AMS1117-3.3', ref: 'U2', qty: 1 },
    { project: aic, pn: 'SHT31-DIS-B', ref: 'U3', qty: 1 },
    { project: aic, pn: 'ADS1115IDGSR', ref: 'U4', qty: 1 },
    { project: aic, pn: 'IRLZ44NPBF', ref: 'Q1, Q2, Q3, Q4', qty: 4 },
    { project: aic, pn: 'SS34-E3/57T', ref: 'D1, D2, D3, D4', qty: 4 },
    { project: aic, pn: 'SMBJ5.0A', ref: 'D5', qty: 1 },
    { project: aic, pn: 'RC0603FR-0710KL', ref: 'R1, R2, R3, R4, R5, R6, R7, R8', qty: 8 },
    { project: aic, pn: 'GRM188R71C104KA01D', ref: 'C1, C2, C3, C4, C5', qty: 5 },
    { project: aic, pn: '1935161', ref: 'J1, J2, J3, J4, J5', qty: 5 },
    { project: aic, pn: 'DS18B20+', ref: 'U5', qty: 1 },
    { project: sem, pn: 'ESP32-C3-MINI-1', ref: 'U1', qty: 1 },
    { project: sem, pn: 'INA219AIDCNR', ref: 'U2', qty: 1 },
    { project: sem, pn: 'ACS712ELCTR-20A-T', ref: 'U3', qty: 1 },
    { project: lfr, pn: 'ATmega328P-AU', ref: 'U1', qty: 1 },
    { project: lfr, pn: 'LM358DR', ref: 'U2, U3', qty: 2 },
    { project: lfr, pn: 'MMBT3904LT1G', ref: 'Q1, Q2, Q3, Q4', qty: 4 },
  ];
  await BomItem.insertMany(
    bomDefs.map((b) => {
      const c = byPn(b.pn);
      return { owner, project: b.project._id, component: c._id, reference: b.ref, name: c.name, manufacturer: c.manufacturer, partNumber: c.partNumber, package: c.package, quantity: b.qty, unitPrice: c.unitPrice, isDemo: true };
    }),
  );

  // ---------- Hardware designs ----------
  const rev = (revision: string, fileName: string, daysAgo: number, notes: string, size: number) => ({
    revision,
    fileName,
    storedName: null,
    size,
    mimeType: 'text/plain',
    checksum: '',
    notes,
    uploadedBy: actor,
    uploadedAt: ago(daysAgo),
  });
  const designDefs = [
    { project: sems, name: 'sensor-node.kicad_sch', fileType: 'kicad_sch', description: 'Main schematic: ESP32 module, sensor I²C bus, USB-UART and power path', revisions: [rev('A', 'sensor-node.kicad_sch', 60, 'Initial schematic capture', 412_000), rev('B', 'sensor-node.kicad_sch', 31, 'Added SCD40 CO₂ sensor and load switch', 455_800), rev('C', 'sensor-node.kicad_sch', 3, 'Fixed I²C pull-up values, added TVS on VBUS', 461_200)] },
    { project: sems, name: 'sensor-node.kicad_pcb', fileType: 'kicad_pcb', description: '2-layer 50×35 mm board, 1.6 mm FR-4', revisions: [rev('A', 'sensor-node.kicad_pcb', 28, 'First layout', 1_280_000), rev('B', 'sensor-node.kicad_pcb', 2, 'Moved antenna keep-out, rerouted 3V3', 1_334_500)] },
    { project: sems, name: 'sensor-node.kicad_pro', fileType: 'kicad_pro', description: 'KiCad project settings and net classes', revisions: [rev('A', 'sensor-node.kicad_pro', 60, 'Project created', 9_800)] },
    { project: sems, name: 'sensor-node-bom.csv', fileType: 'bom_csv', description: 'BOM export from schematic rev C', revisions: [rev('C', 'sensor-node-bom.csv', 3, 'Exported from KiCad', 3_100)] },
    { project: sems, name: 'sensor-node-schematic.pdf', fileType: 'pdf', description: 'Schematic plot for design review', revisions: [rev('C', 'sensor-node-schematic.pdf', 3, 'Plot for review meeting', 842_000)] },
    { project: aic, name: 'irrigation-controller.kicad_sch', fileType: 'kicad_sch', description: 'Controller schematic with 4 valve driver channels', revisions: [rev('A', 'irrigation-controller.kicad_sch', 90, 'Initial capture', 380_000), rev('B', 'irrigation-controller.kicad_sch', 22, 'Added flyback diodes and TVS', 402_000)] },
    { project: aic, name: 'irrigation-controller.kicad_pcb', fileType: 'kicad_pcb', description: '4-layer 100×80 mm board', revisions: [rev('A', 'irrigation-controller.kicad_pcb', 70, 'First layout', 2_100_000), rev('B', 'irrigation-controller.kicad_pcb', 15, 'Widened valve current traces to 1.2 mm', 2_180_000)] },
    { project: aic, name: 'enclosure-render.png', fileType: 'image', description: 'IP65 enclosure fit check render', revisions: [rev('A', 'enclosure-render.png', 20, 'Fit check', 1_480_000)] },
    { project: sem, name: 'energy-meter.kicad_sch', fileType: 'kicad_sch', description: 'Early schematic: current sensing front end', revisions: [rev('A', 'energy-meter.kicad_sch', 5, 'Concept schematic', 210_000)] },
    { project: lfr, name: 'line-follower.kicad_pcb', fileType: 'kicad_pcb', description: 'Final 2-layer robot main board', revisions: [rev('C', 'line-follower.kicad_pcb', 70, 'Production release', 880_000), rev('D', 'line-follower.kicad_pcb', 45, 'Silkscreen corrections', 882_000)] },
    { project: pdl, name: 'data-logger.kicad_sch', fileType: 'kicad_sch', description: 'Logger schematic with ADS1115 front end', revisions: [rev('A', 'data-logger.kicad_sch', 40, 'Initial capture', 300_000)] },
  ] as const;
  const designs = await HardwareDesign.insertMany(
    designDefs.map((d) => ({ owner, project: d.project._id, name: d.name, fileType: d.fileType, description: d.description, revisions: d.revisions, currentRevision: d.revisions[d.revisions.length - 1]!.revision, isDemo: true })),
  );
  await backdate(HardwareDesign, designs.map((d, i) => ({ id: d._id, at: designDefs[i]!.revisions[0]!.uploadedAt, updated: designDefs[i]!.revisions[designDefs[i]!.revisions.length - 1]!.uploadedAt })));

  // ---------- Validation runs ----------
  const validationDocs: any[] = [];
  const validationDates: Date[] = [];
  const designStatus = new Map<string, { status: string; at: Date }>();
  const pcb = designs[1]!;
  // Headline run from the specification: 12 checks passed, 3 warnings, 2 errors.
  const headline = outcomeFromIssues(
    'simulated',
    [
      { severity: 'error', rule: 'clearance', description: 'Clearance violation (0.15 mm < 0.20 mm) between +3V3 and GND tracks on F.Cu', file: 'sensor-node.kicad_pcb', location: 'F.Cu @ (32.40, 18.75) mm', status: 'open' },
      { severity: 'error', rule: 'unconnected_items', description: 'Missing connection between U3 pad 7 and net SDA', file: 'sensor-node.kicad_pcb', location: 'F.Cu @ (21.10, 12.30) mm', status: 'open' },
      { severity: 'warning', rule: 'silk_over_copper', description: 'Silkscreen of J1 overlaps exposed copper', file: 'sensor-node.kicad_pcb', location: 'F.SilkS @ (4.20, 17.50) mm', status: 'open' },
      { severity: 'warning', rule: 'courtyards_overlap', description: 'Courtyards of C5 and R3 overlap', file: 'sensor-node.kicad_pcb', location: 'F.Cu @ (28.85, 9.40) mm', status: 'open' },
      { severity: 'warning', rule: 'track_width', description: 'Track width 0.13 mm below net class minimum 0.15 mm', file: 'sensor-node.kicad_pcb', location: 'B.Cu @ (40.05, 25.60) mm', status: 'open' },
    ],
    17,
    3240,
  );
  validationDocs.push({ owner, project: sems._id, design: pcb._id, designName: pcb.name, revision: 'B', type: 'drc', ...headline, startedAt: ago(0, 3), completedAt: ago(0, 3), isDemo: true });
  validationDates.push(ago(0, 3));
  designStatus.set(pcb._id.toString(), { status: headline.status, at: ago(0, 3) });

  for (const d of designs) {
    if (d.fileType !== 'kicad_sch' && d.fileType !== 'kicad_pcb') continue;
    const type = d.fileType === 'kicad_sch' ? 'erc' : 'drc';
    const revs = d.revisions.map((r) => r.revision);
    for (let i = 0; i < revs.length; i++) {
      if (d._id.equals(pcb._id) && revs[i] === 'B') continue;
      const r = d.revisions[i]!;
      const runs = 1 + Math.floor(rng() * 2);
      for (let k = 0; k < runs; k++) {
        const at = new Date(r.uploadedAt!.getTime() + (k + 1) * 3_600_000 * (2 + Math.floor(rng() * 20)));
        if (at > new Date()) continue;
        const o = simulateRuleCheck(type, `${d._id.toString()}:${r.revision}:${k}`, r.fileName);
        validationDocs.push({ owner, project: d.project, design: d._id, designName: d.name, revision: r.revision, type, ...o, startedAt: at, completedAt: new Date(at.getTime() + o.durationMs), isDemo: true });
        validationDates.push(at);
        const prev = designStatus.get(d._id.toString());
        if (r.revision === d.currentRevision && (!prev || prev.at < at)) designStatus.set(d._id.toString(), { status: o.status, at });
      }
    }
  }
  const vRuns = await ValidationRun.insertMany(validationDocs);
  await backdate(ValidationRun, vRuns.map((v, i) => ({ id: v._id, at: validationDates[i]! })));
  await Promise.all([...designStatus].map(([id, s]) => HardwareDesign.collection.updateOne({ _id: designs.find((d) => d._id.toString() === id)!._id }, { $set: { validationStatus: s.status, lastValidatedAt: s.at } })));

  // ---------- Firmware ----------
  const fwDefs = [
    { project: sems, name: 'sensor-node-fw', description: 'Sensor sampling, deep-sleep scheduling and MQTT telemetry', repositoryUrl: 'https://github.com/example/sensor-node-fw', branch: 'develop', board: 'esp32dev', framework: 'arduino', currentVersion: '1.4.2', buildFlags: ['-DCORE_DEBUG_LEVEL=3', '-DMQTT_MAX_PACKET_SIZE=1024'], builds: [{ n: 98, ok: true, v: '1.4.0', d: 9 }, { n: 99, ok: true, v: '1.4.1', d: 6 }, { n: 100, ok: true, v: '1.4.1', d: 4 }, { n: 101, ok: false, v: '1.4.2', d: 2 }, { n: 102, ok: true, v: '1.4.2', d: 1 }] },
    { project: aic, name: 'irrigation-controller-fw', description: 'Valve scheduling, moisture calibration and embedded web UI', repositoryUrl: 'https://github.com/example/irrigation-controller-fw', branch: 'main', board: 'esp32-s3-devkitc-1', framework: 'espidf', currentVersion: '2.1.0', buildFlags: ['-DCONFIG_ZONES=4'], builds: [{ n: 45, ok: true, v: '2.0.3', d: 13 }, { n: 46, ok: false, v: '2.1.0', d: 11 }, { n: 47, ok: true, v: '2.1.0', d: 8 }, { n: 48, ok: true, v: '2.1.0', d: 5 }, { n: 49, ok: true, v: '2.1.0', d: 0.4 }] },
    { project: sem, name: 'energy-meter-fw', description: 'Prototype firmware for INA219 sampling', repositoryUrl: 'https://github.com/example/energy-meter-fw', branch: 'feature/ina219-driver', board: 'esp32-c3-devkitm-1', framework: 'arduino', currentVersion: '0.2.0', buildFlags: [], builds: [{ n: 3, ok: false, v: '0.2.0', d: 3 }, { n: 4, ok: true, v: '0.2.0', d: 2.5 }] },
    { project: lfr, name: 'line-follower-fw', description: 'PID line tracking with IR sensor array', repositoryUrl: 'https://github.com/example/line-follower-fw', branch: 'main', board: 'uno', framework: 'arduino', currentVersion: '1.0.0', buildFlags: ['-DKP=0.8', '-DKD=2.4'], builds: [{ n: 11, ok: true, v: '0.9.5', d: 47 }, { n: 12, ok: true, v: '1.0.0', d: 41 }] },
  ] as const;
  const buildDocs: any[] = [];
  const buildDates: Date[] = [];
  for (const def of fwDefs) {
    const board = boardInfo(def.board)!;
    const last = def.builds[def.builds.length - 1]!;
    const fw = await Firmware.create({
      owner, project: def.project._id, name: def.name, description: def.description, repositoryUrl: def.repositoryUrl, branch: def.branch, platform: board.platform, board: def.board, framework: def.framework,
      targetMcu: board.mcu, currentVersion: def.currentVersion, buildFlags: [...def.buildFlags], lastBuildStatus: last.ok ? 'success' : 'failed', lastBuildAt: ago(last.d), nextBuildNumber: last.n + 1, isDemo: true,
    });
    for (const b of def.builds) {
      const commit = sha(`${def.name}${b.n}`);
      const g = generateBuild({ board: def.board, platform: board.platform, framework: def.framework, version: b.v, branch: def.branch, commit, flags: [...def.buildFlags], seed: `${def.name}-${b.n}`, forceFail: !b.ok, forceSuccess: b.ok });
      const start = ago(b.d);
      buildDocs.push({
        owner, firmware: fw._id, project: def.project._id, number: b.n, status: b.ok ? 'success' : 'failed', version: b.v, branch: def.branch, commit, board: def.board, environment: def.board, engine: 'simulated',
        triggeredBy: actor, logs: g.stages.flat(), errorSummary: g.errorSummary, flashUsedKb: g.flashUsedKb, flashTotalKb: g.flashTotalKb, ramUsedKb: g.ramUsedKb, ramTotalKb: g.ramTotalKb, artifact: g.artifact,
        durationMs: g.durationMs, startedAt: start, finishedAt: new Date(start.getTime() + g.durationMs), isDemo: true,
      });
      buildDates.push(start);
    }
  }
  const builds = await FirmwareBuild.insertMany(buildDocs);
  await backdate(FirmwareBuild, builds.map((b, i) => ({ id: b._id, at: buildDates[i]! })));

  // ---------- Testing ----------
  const a = (name: string) => ({ name, kind: 'automated' as const, description: '' });
  const m = (name: string) => ({ name, kind: 'manual' as const, description: '' });
  const suiteDefs = [
    { project: sems, name: 'Sensor driver unit tests', category: 'unit', description: 'Host-side unit tests for sensor drivers (pio test -e native)', cases: [a('BME280 compensation: temperature'), a('BME280 compensation: pressure'), a('BME280 compensation: humidity'), a('SCD40 CRC-8 validation'), a('I²C timeout handling'), a('Deep-sleep interval scheduler'), a('Ring buffer overflow behaviour'), a('Telemetry JSON serialisation')] },
    { project: sems, name: 'MQTT telemetry integration', category: 'integration', description: 'End-to-end publish to a local Mosquitto broker', cases: [a('Connects to broker with TLS'), a('Publishes telemetry within 2 s'), a('Reconnects after broker restart'), a('Retained status message on boot'), a('Offline queue flushes on reconnect')] },
    { project: sems, name: 'Firmware build verification', category: 'firmware_build', description: 'Builds every environment and checks size budgets', cases: [a('esp32dev release build'), a('Flash usage below 80%'), a('RAM usage below 60%'), a('No compiler warnings with -Wall')] },
    { project: sems, name: 'Design rule gate', category: 'hardware_validation', description: 'Gate that requires ERC/DRC with zero errors before fabrication', cases: [a('ERC: zero errors on schematic'), a('DRC: zero errors on PCB'), a('BOM matches schematic symbols')] },
    { project: sems, name: 'Board bring-up checklist', category: 'manual', description: 'Bench verification for new board revisions', cases: [m('3V3 rail within ±3% under load'), m('USB enumerates as CP210x'), m('Deep-sleep current below 150 µA'), m('Antenna keep-out respected (visual)'), m('All sensors respond on I²C scan')] },
    { project: aic, name: 'Valve control unit tests', category: 'unit', description: 'Scheduling and valve state machine', cases: [a('Zone schedule overlap detection'), a('Valve max-on-time watchdog'), a('Moisture threshold hysteresis'), a('DST transition handling'), a('NVS schedule persistence'), a('Rain delay override')] },
    { project: aic, name: 'Field calibration', category: 'manual', description: 'On-site soil moisture calibration', cases: [m('Dry soil reading recorded'), m('Saturated soil reading recorded'), m('Valve 1-4 actuation verified')] },
    { project: lfr, name: 'PID controller tests', category: 'unit', description: 'Controller response on recorded sensor traces', cases: [a('Straight line tracking error < 5 mm'), a('90° corner recovery'), a('Lost-line search behaviour')] },
  ] as const;
  const runDocs: any[] = [];
  const runDates: Date[] = [];
  for (const def of suiteDefs) {
    const runCount = def.category === 'manual' ? 1 : 3 + Math.floor(rng() * 3);
    const suite = await TestSuite.create({ owner, project: def.project._id, name: def.name, description: def.description, category: def.category, cases: def.cases.map((c) => ({ ...c })), isDemo: true });
    let lastStatus = 'never_run';
    let lastAt: Date | undefined;
    for (let n = 1; n <= runCount; n++) {
      const at = ago((runCount - n) * 3 + rng() * 2, 1);
      const results = generateResults(def.cases.map((c) => ({ name: c.name, kind: c.kind })), `${def.name}-${n}`);
      if (def.category === 'manual') {
        // Partially verified checklist
        results.forEach((r, i) => {
          if (i < results.length - 2) Object.assign(r, { status: 'passed', message: `Verified manually by ${actor}` });
        });
      }
      const s = summarize(results);
      runDocs.push({ owner, suite: suite._id, project: def.project._id, suiteName: def.name, category: def.category, number: n, status: s.status, passed: s.passed, failed: s.failed, pending: s.pending, skipped: s.skipped, durationMs: s.durationMs, results, triggeredBy: actor, startedAt: at, finishedAt: new Date(at.getTime() + s.durationMs), isDemo: true });
      runDates.push(at);
      lastStatus = s.status;
      lastAt = at;
    }
    await TestSuite.updateOne({ _id: suite._id }, { lastStatus, lastRunAt: lastAt });
  }
  const testRuns = await TestRun.insertMany(runDocs);
  await backdate(TestRun, testRuns.map((r, i) => ({ id: r._id, at: runDates[i]! })));

  // ---------- Pipelines ----------
  const all = [...PIPELINE_STAGES];
  const pipelineDefs = [
    { name: 'Frontend CI', kind: 'frontend', project: null, description: 'Lint, typecheck, build and test the React client', repository: 'embedflow/client', branch: 'development', jenkinsJob: 'embedflow/frontend-ci', stages: all.filter((s) => s !== 'Deployment'), environment: '' },
    { name: 'Backend CI', kind: 'backend', project: null, description: 'Lint, typecheck, build, test and containerise the API', repository: 'embedflow/server', branch: 'development', jenkinsJob: 'embedflow/backend-ci', stages: all.filter((s) => s !== 'Deployment'), environment: '' },
    { name: 'Firmware CI', kind: 'firmware', project: sems._id, description: 'PlatformIO static analysis, build and native unit tests', repository: 'example/sensor-node-fw', branch: 'develop', jenkinsJob: 'firmware/sensor-node', stages: ['Checkout', 'Install Dependencies', 'Static Analysis', 'Build', 'Test'], environment: '' },
    { name: 'Hardware Validation CI', kind: 'hardware', project: sems._id, description: 'ERC/DRC gates and fabrication output generation', repository: 'example/sensor-node-hw', branch: 'main', jenkinsJob: 'hardware/sensor-node', stages: ['Checkout', 'Install Dependencies', 'Static Analysis', 'Build', 'Test'], environment: '' },
    { name: 'Deployment Pipeline', kind: 'deployment', project: null, description: 'Build images and roll out EmbedFlow to staging', repository: 'embedflow/embedflow', branch: 'main', jenkinsJob: 'embedflow/deploy', stages: all, environment: 'staging' },
  ] as const;
  const prDocs: any[] = [];
  const prDates: Date[] = [];
  for (const def of pipelineDefs) {
    const count = 6 + Math.floor(rng() * 5);
    const p = await Pipeline.create({ ...def, stages: [...def.stages], owner, nextRunNumber: count + 1, isDemo: true });
    let lastStatus: 'success' | 'failed' = 'success';
    let lastAt = new Date();
    for (let n = 1; n <= count; n++) {
      const at = ago((count - n) * 2.2 + rng(), 2);
      const commit = sha(`${def.name}${n}`);
      const plan = planRun([...def.stages], `${def.name}-${n}`);
      let failed = false;
      const stages = def.stages.map((name, i) => {
        if (failed) return { name, status: 'skipped', durationMs: 0, logs: [] };
        const isFail = name === plan.failAt;
        failed = isFail;
        const logs = stageLogs(name, { branch: def.branch, commit, kind: def.kind, env: def.environment }, isFail);
        return { name, status: isFail ? 'failed' : 'success', durationMs: (plan.durations[i] ?? 2000) * (4 + Math.floor(rng() * 14)), logs: i === 0 ? [PIPELINE_SIMULATION_NOTICE, ...logs] : logs };
      });
      const durationMs = stages.reduce((s, st) => s + st.durationMs, 0);
      lastStatus = failed ? 'failed' : 'success';
      lastAt = new Date(at.getTime() + durationMs);
      prDocs.push({ owner, pipeline: p._id, pipelineName: def.name, kind: def.kind, number: n, status: lastStatus, engine: 'simulated', trigger: n % 3 === 0 ? 'manual' : 'push', triggeredBy: actor, branch: def.branch, commit, environment: def.environment, stages, durationMs, startedAt: at, finishedAt: lastAt, isDemo: true });
      prDates.push(at);
    }
    await Pipeline.updateOne({ _id: p._id }, { lastStatus, lastRunAt: lastAt });
  }
  const pRuns = await PipelineRun.insertMany(prDocs);
  await backdate(PipelineRun, pRuns.map((r, i) => ({ id: r._id, at: prDates[i]! })));

  // ---------- Activity ----------
  const act = [
    { project: sems, type: 'validation', action: 'failed', message: 'DRC (simulated) on sensor-node.kicad_pcb rev B: 2 errors, 3 warnings, 12/17 checks passed', link: `/validation/${vRuns[0]!._id}`, status: 'failed', at: ago(0, 3) },
    { project: sems, type: 'build', action: 'build_succeeded', message: 'Build #102 of sensor-node-fw succeeded (v1.4.2, simulated)', link: '', status: 'success', at: ago(1) },
    { project: aic, type: 'build', action: 'build_succeeded', message: 'Build #49 of irrigation-controller-fw succeeded (v2.1.0, simulated)', link: '', status: 'success', at: ago(0, 10) },
    { project: sems, type: 'design', action: 'revised', message: 'Uploaded revision B of sensor-node.kicad_pcb', link: `/hardware/${designs[1]!._id}`, status: '', at: ago(2) },
    { project: sems, type: 'build', action: 'build_failed', message: 'Build #101 of sensor-node-fw failed (v1.4.2, simulated)', link: '', status: 'failed', at: ago(2, 1) },
    { project: sems, type: 'design', action: 'revised', message: 'Uploaded revision C of sensor-node.kicad_sch', link: `/hardware/${designs[0]!._id}`, status: '', at: ago(3) },
    { project: sem, type: 'project', action: 'status_changed', message: 'Changed status of Smart Energy Monitoring to planning', link: `/projects/${sem._id}`, status: '', at: ago(5, 2) },
    { project: sem, type: 'design', action: 'uploaded', message: 'Uploaded energy-meter.kicad_sch (rev A)', link: `/hardware/${designs[8]!._id}`, status: '', at: ago(5) },
    { project: aic, type: 'project', action: 'status_changed', message: 'Changed status of Automated Irrigation Controller to testing', link: `/projects/${aic._id}`, status: '', at: ago(7) },
    { project: aic, type: 'bom', action: 'added', message: 'Added D5 (SMBJ5.0A) x1 to the BOM', link: '', status: '', at: ago(8) },
    { project: pdl, type: 'project', action: 'status_changed', message: 'Changed status of Portable Data Logger to on hold', link: `/projects/${pdl._id}`, status: '', at: ago(9) },
    { project: aic, type: 'design', action: 'revised', message: 'Uploaded revision B of irrigation-controller.kicad_pcb', link: `/hardware/${designs[6]!._id}`, status: '', at: ago(15) },
    { project: lfr, type: 'project', action: 'status_changed', message: 'Changed status of Line Following Robot to completed', link: `/projects/${lfr._id}`, status: '', at: ago(18) },
  ] as const;
  const acts = await Activity.insertMany(act.map(({ at: _at, project, ...x }) => ({ ...x, owner, project: project._id, actor, isDemo: true })));
  await backdate(Activity, acts.map((x, i) => ({ id: x._id, at: act[i]!.at })));

  // ---------- Notifications ----------
  const notes = [
    { type: 'validation_complete', title: 'DRC (simulated) failed: sensor-node.kicad_pcb', message: '2 errors, 3 warnings, 12/17 checks passed', link: `/validation/${vRuns[0]!._id}`, read: false, at: ago(0, 3) },
    { type: 'build_success', title: 'irrigation-controller-fw build #49 succeeded', message: 'Firmware v2.1.0 for esp32-s3-devkitc-1 built (simulated).', link: '/firmware', read: false, at: ago(0, 10) },
    { type: 'pipeline_status', title: 'Backend CI passed', message: 'development completed all stages (demo run).', link: '/pipelines', read: false, at: ago(0, 20) },
    { type: 'build_success', title: 'sensor-node-fw build #102 succeeded', message: 'Firmware v1.4.2 for esp32dev built (simulated).', link: '/firmware', read: true, at: ago(1) },
    { type: 'build_failure', title: 'sensor-node-fw build #101 failed', message: "src/sensors.cpp: error: 'readCalibrationOffset' was not declared in this scope", link: '/firmware', read: true, at: ago(2, 1) },
    { type: 'deployment', title: 'Deployment Pipeline deployed to staging', message: 'main completed all stages (demo run).', link: '/pipelines', read: true, at: ago(3) },
    { type: 'project_update', title: 'Automated Irrigation Controller: status changed', message: 'Status is now testing.', link: `/projects/${aic._id}`, read: true, at: ago(7) },
    { type: 'validation_complete', title: 'ERC (simulated) completed: irrigation-controller.kicad_sch', message: '0 errors, 1 warnings, 13/14 checks passed', link: '/validation', read: true, at: ago(12) },
  ] as const;
  const ns = await Notification.insertMany(notes.map(({ at: _at, ...n }) => ({ ...n, owner, isDemo: true })));
  await backdate(Notification, ns.map((n, i) => ({ id: n._id, at: notes[i]!.at })));
}

/** Removes every demo record belonging to a user. */
/**
 * Removes everything an account owns (demo and user-created records, reports and uploaded files).
 * Used when refreshing the dedicated demo account so no record is left pointing at a deleted project.
 */
export async function clearWorkspace(owner: Types.ObjectId): Promise<void> {
  const designs = await HardwareDesign.find({ owner }).select('revisions.storedName').lean();
  const files = designs.flatMap((d) => d.revisions.map((r) => r.storedName).filter((n): n is string => !!n));
  await Promise.all(files.map((f) => unlink(path.resolve(env.UPLOAD_DIR, f)).catch(() => undefined)));
  await Promise.all([Project, Component, BomItem, HardwareDesign, ValidationRun, Firmware, FirmwareBuild, TestSuite, TestRun, Pipeline, PipelineRun, Activity, Notification, Report].map((m) => (m as Model<any>).deleteMany({ owner })));
}

