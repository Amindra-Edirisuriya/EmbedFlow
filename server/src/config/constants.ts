export const PROJECT_CATEGORIES = ['IoT', 'Embedded Systems', 'Electronics', 'Robotics', 'Power Electronics', 'Wearables', 'Automotive'] as const;
export const PROJECT_STATUSES = ['planning', 'in_progress', 'testing', 'completed', 'on_hold'] as const;
export const HARDWARE_PLATFORMS = ['ESP32', 'Arduino', 'STM32', 'Raspberry Pi Pico', 'nRF52', 'Custom PCB'] as const;

export const DESIGN_FILE_TYPES = ['kicad_sch', 'kicad_pcb', 'kicad_pro', 'pdf', 'image', 'bom_csv'] as const;
export const DESIGN_EXTENSIONS: Record<(typeof DESIGN_FILE_TYPES)[number], string[]> = {
  kicad_sch: ['.kicad_sch'],
  kicad_pcb: ['.kicad_pcb'],
  kicad_pro: ['.kicad_pro'],
  pdf: ['.pdf'],
  image: ['.png', '.jpg', '.jpeg', '.svg', '.webp'],
  bom_csv: ['.csv'],
};
export const VALIDATION_STATUSES = ['not_run', 'running', 'passed', 'warnings', 'failed'] as const;
export const VALIDATION_TYPES = ['erc', 'drc', 'integrity'] as const;
export const ISSUE_SEVERITIES = ['error', 'warning', 'info'] as const;

export const COMPONENT_CATEGORIES = ['Resistors', 'Capacitors', 'Inductors', 'Diodes', 'Transistors', 'MOSFETs', 'ICs', 'Microcontrollers', 'Sensors', 'Connectors'] as const;

export const FIRMWARE_PLATFORMS = ['espressif32', 'atmelavr'] as const;
export const FIRMWARE_FRAMEWORKS = ['arduino', 'espidf'] as const;
export const FIRMWARE_BOARDS = [
  { id: 'esp32dev', name: 'Espressif ESP32 Dev Module', platform: 'espressif32', mcu: 'ESP32', frameworks: ['arduino', 'espidf'], flashKb: 4096, ramKb: 320 },
  { id: 'esp32-s3-devkitc-1', name: 'Espressif ESP32-S3-DevKitC-1', platform: 'espressif32', mcu: 'ESP32-S3', frameworks: ['arduino', 'espidf'], flashKb: 8192, ramKb: 320 },
  { id: 'esp32-c3-devkitm-1', name: 'Espressif ESP32-C3-DevKitM-1', platform: 'espressif32', mcu: 'ESP32-C3', frameworks: ['arduino', 'espidf'], flashKb: 4096, ramKb: 320 },
  { id: 'uno', name: 'Arduino Uno', platform: 'atmelavr', mcu: 'ATmega328P', frameworks: ['arduino'], flashKb: 32, ramKb: 2 },
  { id: 'nanoatmega328', name: 'Arduino Nano ATmega328', platform: 'atmelavr', mcu: 'ATmega328P', frameworks: ['arduino'], flashKb: 30, ramKb: 2 },
  { id: 'megaatmega2560', name: 'Arduino Mega 2560', platform: 'atmelavr', mcu: 'ATmega2560', frameworks: ['arduino'], flashKb: 248, ramKb: 8 },
] as const;
export type FirmwareBoardId = (typeof FIRMWARE_BOARDS)[number]['id'];
export const BUILD_STATUSES = ['queued', 'running', 'success', 'failed', 'cancelled'] as const;

export const TEST_CATEGORIES = ['unit', 'integration', 'firmware_build', 'hardware_validation', 'manual'] as const;
export const TEST_CASE_STATUSES = ['passed', 'failed', 'pending', 'skipped'] as const;
export const RUN_STATUSES = ['running', 'passed', 'failed', 'partial'] as const;

export const PIPELINE_KINDS = ['frontend', 'backend', 'firmware', 'hardware', 'deployment'] as const;
export const PIPELINE_STAGES = ['Checkout', 'Install Dependencies', 'Static Analysis', 'Build', 'Test', 'Docker Build', 'Deployment'] as const;
export const STAGE_STATUSES = ['pending', 'running', 'success', 'failed', 'skipped'] as const;

export const REPORT_CATEGORIES = ['hardware_validation', 'firmware_builds', 'project_progress', 'bom', 'testing', 'cicd'] as const;

export const NOTIFICATION_TYPES = ['build_success', 'build_failure', 'validation_complete', 'project_update', 'pipeline_status', 'deployment'] as const;
export const ACTIVITY_TYPES = ['project', 'design', 'validation', 'component', 'bom', 'firmware', 'build', 'test', 'pipeline', 'report'] as const;
