import { FirmwareBuild, HardwareDesign, PipelineRun, TestRun, ValidationRun } from '../models/index.js';

/**
 * Background jobs run in-process, so anything still "running" after a restart was interrupted.
 * In production these would live in a durable job queue processed by worker containers.
 */
export async function recoverInterruptedJobs(): Promise<void> {
  const now = new Date();
  const [b, p, t, v] = await Promise.all([
    FirmwareBuild.updateMany({ status: { $in: ['queued', 'running'] } }, { status: 'cancelled', errorSummary: 'Interrupted by server restart', finishedAt: now }),
    PipelineRun.updateMany({ status: 'running' }, { status: 'failed', finishedAt: now }),
    TestRun.updateMany({ status: 'running' }, { status: 'failed', finishedAt: now }),
    ValidationRun.updateMany({ status: 'running' }, { status: 'failed', completedAt: now }),
  ]);
  await HardwareDesign.updateMany({ validationStatus: 'running' }, { validationStatus: 'not_run' });
  const total = b.modifiedCount + p.modifiedCount + t.modifiedCount + v.modifiedCount;
  if (total > 0) console.warn(`[jobs] Marked ${total} interrupted job(s) as stopped`);
}
