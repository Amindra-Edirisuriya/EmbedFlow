import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { DESIGN_EXTENSIONS, type VALIDATION_TYPES } from '../config/constants.js';
import { pick, randInt, seededRandom, shuffle } from '../utils/random.js';

export type ValidationType = (typeof VALIDATION_TYPES)[number];
export interface Issue {
  severity: 'error' | 'warning' | 'info';
  rule: string;
  description: string;
  file: string;
  location: string;
  status: 'open' | 'passed' | 'ignored';
}
export interface ValidationOutcome {
  engine: 'simulated' | 'local';
  toolVersion: string;
  status: 'passed' | 'warnings' | 'failed';
  errorCount: number;
  warningCount: number;
  passedChecks: number;
  failedChecks: number;
  totalChecks: number;
  durationMs: number;
  issues: Issue[];
}

export const SIMULATOR_VERSION = 'EmbedFlow rule simulator 0.1 (KiCad CLI integration pending)';
export const INTEGRITY_VERSION = 'EmbedFlow integrity checker 1.0';

interface RuleDef {
  rule: string;
  severity: 'error' | 'warning';
  describe: (rng: () => number) => string;
}

const refs = (rng: () => number, prefixes: string[]) => `${pick(rng, prefixes)}${randInt(rng, 1, 24)}`;
const nets = ['GND', '+3V3', '+5V', 'VBUS', 'SDA', 'SCL', 'EN', 'IO0', 'TXD0', 'RXD0', 'MOSI', 'MISO', 'SCK', 'ADC_IN'];

const ERC_RULES: RuleDef[] = [
  { rule: 'pin_not_connected', severity: 'error', describe: (r) => `Pin ${randInt(r, 1, 38)} of ${refs(r, ['U'])} is not connected` },
  { rule: 'power_pin_not_driven', severity: 'error', describe: (r) => `Input power pin not driven by any output power pin on net ${pick(r, ['+3V3', '+5V', 'VBUS'])}` },
  { rule: 'pin_to_pin', severity: 'warning', describe: (r) => `Pin conflict: output pin of ${refs(r, ['U'])} connected to output pin of ${refs(r, ['U'])}` },
  { rule: 'label_dangling', severity: 'warning', describe: (r) => `Label '${pick(r, nets)}' is not connected to anything` },
  { rule: 'duplicate_reference', severity: 'error', describe: (r) => `Duplicate reference designator ${refs(r, ['R', 'C'])}` },
  { rule: 'unannotated', severity: 'warning', describe: (r) => `Symbol ${pick(r, ['R?', 'C?', 'D?'])} has not been annotated` },
  { rule: 'no_connect_connected', severity: 'warning', describe: (r) => `No-connect flag on pin ${randInt(r, 1, 20)} of ${refs(r, ['U', 'J'])} is connected to a net` },
  { rule: 'hier_label_mismatch', severity: 'error', describe: (r) => `Hierarchical label '${pick(r, nets)}' has no matching sheet pin` },
  { rule: 'missing_power_flag', severity: 'warning', describe: () => 'Power net has no PWR_FLAG driver' },
  { rule: 'lib_symbol_mismatch', severity: 'warning', describe: (r) => `Symbol ${refs(r, ['U', 'Q'])} differs from library version` },
];
const DRC_RULES: RuleDef[] = [
  { rule: 'clearance', severity: 'error', describe: (r) => `Clearance violation (0.${randInt(r, 10, 19)} mm < 0.20 mm) between tracks on ${pick(r, ['F.Cu', 'B.Cu'])}` },
  { rule: 'unconnected_items', severity: 'error', describe: (r) => `Missing connection between ${refs(r, ['U', 'R', 'C'])} pad ${randInt(r, 1, 8)} and net ${pick(r, nets)}` },
  { rule: 'track_width', severity: 'warning', describe: (r) => `Track width 0.${randInt(r, 10, 14)} mm below net class minimum 0.15 mm` },
  { rule: 'annular_width', severity: 'warning', describe: (r) => `Via annular ring 0.0${randInt(r, 5, 9)} mm below minimum 0.10 mm` },
  { rule: 'hole_clearance', severity: 'error', describe: () => 'Hole to copper clearance below 0.25 mm' },
  { rule: 'courtyards_overlap', severity: 'warning', describe: (r) => `Courtyards of ${refs(r, ['C', 'R'])} and ${refs(r, ['C', 'R'])} overlap` },
  { rule: 'silk_over_copper', severity: 'warning', describe: (r) => `Silkscreen of ${refs(r, ['U', 'J'])} overlaps exposed copper` },
  { rule: 'copper_edge_clearance', severity: 'error', describe: () => 'Copper within 0.30 mm of board edge (Edge.Cuts)' },
  { rule: 'solder_mask_bridge', severity: 'warning', describe: (r) => `Solder mask aperture bridges pads of ${refs(r, ['U'])}` },
  { rule: 'lib_footprint_mismatch', severity: 'warning', describe: (r) => `Footprint of ${refs(r, ['U', 'J'])} differs from library` },
  { rule: 'starved_thermal', severity: 'warning', describe: (r) => `Thermal relief on ${refs(r, ['U', 'Q'])} has fewer than 2 spokes` },
];

/**
 * Stand-in for KiCad ERC/DRC. Produces stable, plausible results for a given design revision.
 * Results are marked engine='simulated' and must not be presented as real KiCad output.
 */
export function simulateRuleCheck(type: 'erc' | 'drc', seed: string, fileName: string): ValidationOutcome {
  const rng = seededRandom(`${type}:${seed}`);
  const catalogue = type === 'erc' ? ERC_RULES : DRC_RULES;
  const totalChecks = type === 'erc' ? 14 : 17;
  const roll = rng();
  // ~35% clean, ~35% warnings only, ~30% with errors
  const errorBudget = roll < 0.7 ? 0 : randInt(rng, 1, 3);
  const warningBudget = roll < 0.35 ? 0 : randInt(rng, 1, 4);
  const issues: Issue[] = [];
  const failingRules = new Set<string>();
  for (const def of shuffle(rng, catalogue)) {
    const wantErr = def.severity === 'error' && issues.filter((i) => i.severity === 'error').length < errorBudget;
    const wantWarn = def.severity === 'warning' && issues.filter((i) => i.severity === 'warning').length < warningBudget;
    if (!wantErr && !wantWarn) continue;
    failingRules.add(def.rule);
    issues.push({
      severity: def.severity,
      rule: def.rule,
      description: def.describe(rng),
      file: fileName,
      location: type === 'erc' ? `Sheet /${pick(rng, ['', 'Power/', 'MCU/', 'Sensors/'])} @ (${randInt(rng, 20, 280)}.${randInt(rng, 0, 9)}, ${randInt(rng, 20, 190)}.${randInt(rng, 0, 9)}) mm` : `${pick(rng, ['F.Cu', 'B.Cu', 'F.SilkS', 'Edge.Cuts'])} @ (${randInt(rng, 5, 95)}.${randInt(rng, 10, 99)}, ${randInt(rng, 5, 70)}.${randInt(rng, 10, 99)}) mm`,
      status: 'open',
    });
  }
  return finalize('simulated', SIMULATOR_VERSION, issues, totalChecks, failingRules.size, randInt(rng, 900, 4200));
}

function finalize(engine: 'simulated' | 'local', toolVersion: string, issues: Issue[], totalChecks: number, failedChecks: number, durationMs: number): ValidationOutcome {
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    engine,
    toolVersion,
    status: errorCount > 0 ? 'failed' : warningCount > 0 ? 'warnings' : 'passed',
    errorCount,
    warningCount,
    failedChecks,
    passedChecks: totalChecks - failedChecks,
    totalChecks,
    durationMs,
    issues,
  };
}

/** Builds an outcome with an explicit issue list (used by demo data). */
export function outcomeFromIssues(engine: 'simulated' | 'local', issues: Issue[], totalChecks: number, durationMs: number): ValidationOutcome {
  const failed = new Set(issues.filter((i) => i.severity !== 'info').map((i) => i.rule)).size;
  return finalize(engine, engine === 'simulated' ? SIMULATOR_VERSION : INTEGRITY_VERSION, issues, totalChecks, failed, durationMs);
}

function balancedParens(text: string): { ok: boolean; line: number } {
  let depth = 0;
  let inString = false;
  let line = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') line++;
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth < 0) return { ok: false, line };
    }
  }
  return { ok: depth === 0, line };
}

/**
 * Real, local file integrity check. Verifies the stored file exists, matches its checksum,
 * has the right extension and a structurally valid format for its type.
 */
export async function runIntegrityCheck(input: {
  fileType: keyof typeof DESIGN_EXTENSIONS;
  fileName: string;
  storedName: string | null | undefined;
  checksum: string;
}): Promise<ValidationOutcome> {
  const started = Date.now();
  const issues: Issue[] = [];
  const checks: { rule: string; ok: boolean; severity: 'error' | 'warning'; description: string; location?: string }[] = [];
  const add = (rule: string, ok: boolean, description: string, severity: 'error' | 'warning' = 'error', location = '') =>
    checks.push({ rule, ok, severity, description, location });

  const ext = path.extname(input.fileName).toLowerCase();
  add('extension_matches_type', DESIGN_EXTENSIONS[input.fileType].includes(ext), `File extension '${ext || '(none)'}' does not match declared type ${input.fileType}`);

  if (!input.storedName) {
    add('file_present', false, 'No file is stored for this revision (demo record without an uploaded file)');
  } else {
    const filePath = path.resolve(env.UPLOAD_DIR, input.storedName);
    let buf: Buffer | null = null;
    try {
      const st = await stat(filePath);
      add('file_present', true, '');
      add('file_not_empty', st.size > 0, 'File is empty');
      buf = await readFile(filePath);
    } catch {
      add('file_present', false, 'Stored file could not be found on the server');
    }
    if (buf) {
      const sum = createHash('sha256').update(buf).digest('hex');
      add('checksum_match', !input.checksum || sum === input.checksum, 'SHA-256 checksum differs from the value recorded at upload');
      const head = buf.subarray(0, 64).toString('utf8');
      const text = () => buf!.toString('utf8');
      switch (input.fileType) {
        case 'kicad_sch':
        case 'kicad_pcb': {
          const token = input.fileType === 'kicad_sch' ? '(kicad_sch' : '(kicad_pcb';
          const t = text();
          add('kicad_header', t.trimStart().startsWith(token), `File does not start with the ${token} S-expression header`, 'error', 'line 1');
          add('kicad_version', /\(version\s+\d+\)/.test(t), 'Missing (version N) token', 'error', 'header');
          add('kicad_generator', /\(generator\s+"?[\w.-]+"?\)/.test(t), 'Missing (generator ...) token', 'warning', 'header');
          const bal = balancedParens(t);
          add('sexpr_balanced', bal.ok, 'Unbalanced parentheses in S-expression', 'error', `near line ${bal.line}`);
          break;
        }
        case 'kicad_pro': {
          let parsed: unknown = null;
          try {
            parsed = JSON.parse(text());
          } catch {
            /* handled below */
          }
          add('json_valid', parsed !== null && typeof parsed === 'object', 'Project file is not valid JSON');
          add('project_meta', !!parsed && typeof parsed === 'object' && 'meta' in parsed, "Project file has no 'meta' section", 'warning');
          break;
        }
        case 'pdf':
          add('pdf_signature', head.startsWith('%PDF-'), 'Missing %PDF- signature', 'error', 'byte 0');
          add('pdf_eof', buf.subarray(-1024).toString('latin1').includes('%%EOF'), 'Missing %%EOF trailer (file may be truncated)', 'warning', 'end of file');
          break;
        case 'image': {
          const isPng = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
          const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
          const isWebp = head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP';
          const isSvg = /<svg[\s>]/i.test(buf.subarray(0, 2048).toString('utf8'));
          add('image_signature', isPng || isJpg || isWebp || isSvg, 'File content is not a recognised PNG, JPEG, WebP or SVG image', 'error', 'byte 0');
          break;
        }
        case 'bom_csv': {
          const lines = text().split(/\r?\n/).filter((l) => l.trim() !== '');
          add('csv_has_rows', lines.length >= 2, 'CSV must have a header row and at least one data row');
          const header = (lines[0] ?? '').toLowerCase();
          add('csv_bom_columns', /(ref|designator)/.test(header) && /(qty|quantity)/.test(header), 'Header should include reference and quantity columns', 'warning', 'line 1');
          const cols = (lines[0] ?? '').split(',').length;
          const bad = lines.findIndex((l, i) => i > 0 && l.split(',').length < cols);
          add('csv_consistent_columns', bad === -1, 'Row has fewer columns than the header', 'warning', bad === -1 ? '' : `line ${bad + 1}`);
          break;
        }
      }
    }
  }

  for (const c of checks) {
    issues.push({
      severity: c.ok ? 'info' : c.severity,
      rule: c.rule,
      description: c.ok ? 'Check passed' : c.description,
      file: input.fileName,
      location: c.location ?? '',
      status: c.ok ? 'passed' : 'open',
    });
  }
  const failed = checks.filter((c) => !c.ok).length;
  return finalize('local', INTEGRITY_VERSION, issues, checks.length, failed, Math.max(Date.now() - started, 40));
}
