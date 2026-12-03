import { TestRun, TestSuite } from '../models/index.js';
import { recordActivity } from './events.js';
import { randInt, seededRandom, sleep } from '../utils/random.js';

type CaseResult = { name: string; kind: 'automated' | 'manual'; status: 'passed' | 'failed' | 'pending' | 'skipped'; durationMs: number; message: string };

const FAIL_MESSAGES = [
  'AssertionError: expected 3.30 V ± 0.05, measured 3.21 V',
  'Timeout: no response from I2C device at 0x76 after 100 ms',
  'Expected status 200 but received 503 from MQTT bridge',
  'Checksum mismatch in received telemetry frame',
  'Expected value 1024, got 1019 (tolerance 2)',
];

export function generateResults(cases: { name: string; kind: 'automated' | 'manual' }[], seed: string): CaseResult[] {
  const rng = seededRandom(seed);
  return cases.map((c) => {
    if (c.kind === 'manual') return { name: c.name, kind: c.kind, status: 'pending', durationMs: 0, message: 'Awaiting manual verification' };
    const r = rng();
    const status = r < 0.1 ? 'failed' : r < 0.14 ? 'skipped' : 'passed';
    return {
      name: c.name,
      kind: c.kind,
      status,
      durationMs: status === 'skipped' ? 0 : randInt(rng, 3, 1800),
      message: status === 'failed' ? (FAIL_MESSAGES[randInt(rng, 0, FAIL_MESSAGES.length - 1)] as string) : status === 'skipped' ? 'Skipped: hardware-in-the-loop rig unavailable' : '',
    };
  });
}

export function summarize(results: CaseResult[]) {
  const passed = results.filter((r) => r.status === 'passed').length;
  const failed = results.filter((r) => r.status === 'failed').length;
  const pending = results.filter((r) => r.status === 'pending').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;
  const status: 'passed' | 'failed' | 'partial' = failed > 0 ? 'failed' : pending > 0 ? 'partial' : 'passed';
  return { passed, failed, pending, skipped, status, durationMs: results.reduce((s, r) => s + r.durationMs, 0) };
}

export async function runSimulatedSuite(runId: string): Promise<void> {
  const run = await TestRun.findById(runId);
  if (!run) return;
  const suite = await TestSuite.findById(run.suite);
  if (!suite) return;
  await sleep(1500 + Math.random() * 2000);
  const results = generateResults(
    suite.cases.map((c) => ({ name: c.name, kind: c.kind as 'automated' | 'manual' })),
    `${run._id.toString()}`,
  );
  const s = summarize(results);
  Object.assign(run, { results, passed: s.passed, failed: s.failed, pending: s.pending, skipped: s.skipped, status: s.status, durationMs: s.durationMs, finishedAt: new Date() });
  await run.save();
  suite.lastStatus = s.status;
  suite.lastRunAt = new Date();
  await suite.save();
  await recordActivity({
    owner: run.owner,
    project: run.project,
    type: 'test',
    action: 'suite_run',
    message: `Test run #${run.number} of "${suite.name}": ${s.passed} passed, ${s.failed} failed, ${s.pending} pending (simulated)`,
    link: `/testing/runs/${run._id}`,
    status: s.status,
  });
}
