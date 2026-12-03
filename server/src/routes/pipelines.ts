import { Router } from 'express';
import { Pipeline, PipelineRun, User } from '../models/index.js';
import { assertObjectId, badRequest, notFound, qInt, qStr, uid } from '../utils/http.js';
import { userName } from '../services/events.js';
import { runSimulatedPipeline } from '../services/pipelineEngine.js';
import { shortSha } from '../utils/random.js';

const router = Router();

/**
 * Integration status is reported honestly: EmbedFlow does not call Jenkins yet, so even with
 * a configured URL the mode stays "demo" and every run is simulated.
 */
router.get('/integration', async (req, res) => {
  const user = await User.findById(uid(req)).select('integrations').lean();
  const jenkins = user?.integrations?.jenkins;
  res.json({
    jenkins: { configured: jenkins?.status === 'configured', url: jenkins?.url ?? '', connected: false, mode: 'demo' },
    message: jenkins?.status === 'configured' ? 'Jenkins URL saved. Live API integration is not implemented yet; runs are simulated.' : 'Jenkins is not connected. Pipelines run in demo mode with simulated output.',
  });
});

router.get('/', async (req, res) => {
  const owner = uid(req);
  const pipelines = await Pipeline.find({ owner }).populate('project', 'name key').sort({ createdAt: 1 }).lean();
  const ids = pipelines.map((p) => p._id);
  const runs = await PipelineRun.find({ pipeline: { $in: ids } }).select('-stages.logs').sort({ createdAt: -1 }).lean();
  res.json(
    pipelines.map((p) => {
      const mine = runs.filter((r) => r.pipeline.toString() === p._id.toString());
      return {
        ...p,
        latestRun: mine[0] ?? null,
        stats: { total: mine.length, success: mine.filter((r) => r.status === 'success').length, failed: mine.filter((r) => r.status === 'failed').length },
      };
    }),
  );
});

router.get('/runs', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const pipeline = qStr(req.query.pipeline);
  const kind = qStr(req.query.kind);
  const status = qStr(req.query.status);
  if (pipeline) filter.pipeline = assertObjectId(pipeline, 'Pipeline');
  if (kind) filter.kind = kind;
  if (status) filter.status = status;
  res.json(await PipelineRun.find(filter).select('-stages.logs').sort({ createdAt: -1 }).limit(qInt(req.query.limit, 50)).lean());
});

router.get('/runs/:id', async (req, res) => {
  const run = await PipelineRun.findOne({ _id: assertObjectId(req.params.id, 'Pipeline run'), owner: uid(req) }).lean();
  if (!run) throw notFound('Pipeline run');
  res.json(run);
});

router.get('/:id', async (req, res) => {
  const owner = uid(req);
  const pipeline = await Pipeline.findOne({ _id: assertObjectId(req.params.id, 'Pipeline'), owner }).populate('project', 'name key').lean();
  if (!pipeline) throw notFound('Pipeline');
  const runs = await PipelineRun.find({ pipeline: pipeline._id }).select('-stages.logs').sort({ createdAt: -1 }).limit(30).lean();
  res.json({ ...pipeline, runs });
});

router.post('/:id/trigger', async (req, res) => {
  const owner = uid(req);
  const pipeline = await Pipeline.findOne({ _id: assertObjectId(req.params.id, 'Pipeline'), owner });
  if (!pipeline) throw notFound('Pipeline');
  if (await PipelineRun.exists({ pipeline: pipeline._id, status: 'running' })) throw badRequest('This pipeline is already running');
  const number = pipeline.nextRunNumber;
  pipeline.nextRunNumber += 1;
  pipeline.lastStatus = 'running';
  pipeline.lastRunAt = new Date();
  await pipeline.save();
  const run = await PipelineRun.create({
    owner,
    pipeline: pipeline._id,
    pipelineName: pipeline.name,
    kind: pipeline.kind,
    number,
    status: 'running',
    trigger: 'manual',
    triggeredBy: await userName(owner),
    branch: pipeline.branch,
    commit: shortSha(),
    environment: pipeline.environment,
    stages: pipeline.stages.map((name) => ({ name, status: 'pending', durationMs: 0, logs: [] })),
  });
  void runSimulatedPipeline(run._id.toString());
  res.status(202).json(run);
});

export default router;
