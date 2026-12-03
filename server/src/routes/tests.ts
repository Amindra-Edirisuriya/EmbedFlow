import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { TEST_CATEGORIES } from '../config/constants.js';
import { Project, TestRun, TestSuite } from '../models/index.js';
import { validateBody } from '../middleware/validate.js';
import { assertObjectId, badRequest, notFound, qInt, qStr, uid } from '../utils/http.js';
import { recordActivity, userName } from '../services/events.js';
import { runSimulatedSuite, summarize } from '../services/testEngine.js';

const router = Router();

const CaseSchema = z.object({ name: z.string().trim().min(1).max(200), kind: z.enum(['automated', 'manual']).default('automated'), description: z.string().trim().max(500).default('') });
const SuiteSchema = z.object({
  projectId: z.string().min(1, 'Project is required'),
  name: z.string().trim().min(2, 'Name is required').max(140),
  description: z.string().trim().max(1000).default(''),
  category: z.enum(TEST_CATEGORIES),
  cases: z.array(CaseSchema).min(1, 'Add at least one test case').max(200),
});

router.get('/stats', async (req, res) => {
  const owner = new Types.ObjectId(uid(req));
  const project = qStr(req.query.project);
  const match: Record<string, unknown> = { owner };
  if (project) match.project = new Types.ObjectId(assertObjectId(project, 'Project'));
  // Stats reflect the latest run of each suite
  const latest = await TestRun.aggregate<{ _id: Types.ObjectId; category: string; passed: number; failed: number; pending: number; skipped: number }>([
    { $match: match },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$suite', category: { $first: '$category' }, passed: { $first: '$passed' }, failed: { $first: '$failed' }, pending: { $first: '$pending' }, skipped: { $first: '$skipped' } } },
  ]);
  const suiteCount = await TestSuite.countDocuments(match);
  const sum = (k: 'passed' | 'failed' | 'pending' | 'skipped') => latest.reduce((s, r) => s + r[k], 0);
  const byCategory = TEST_CATEGORIES.map((c) => {
    const rows = latest.filter((r) => r.category === c);
    return { category: c, passed: rows.reduce((s, r) => s + r.passed, 0), failed: rows.reduce((s, r) => s + r.failed, 0), pending: rows.reduce((s, r) => s + r.pending, 0) };
  });
  const passed = sum('passed');
  const failed = sum('failed');
  const pending = sum('pending');
  const skipped = sum('skipped');
  res.json({ suites: suiteCount, total: passed + failed + pending + skipped, passed, failed, pending, skipped, byCategory });
});

router.get('/suites', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const project = qStr(req.query.project);
  const category = qStr(req.query.category);
  if (project) filter.project = assertObjectId(project, 'Project');
  if (category) filter.category = category;
  res.json(await TestSuite.find(filter).populate('project', 'name key').sort({ updatedAt: -1 }).lean());
});

router.post('/suites', validateBody(SuiteSchema), async (req, res) => {
  const owner = uid(req);
  const body = req.body as z.infer<typeof SuiteSchema>;
  const project = await Project.findOne({ _id: assertObjectId(body.projectId, 'Project'), owner });
  if (!project) throw notFound('Project');
  const suite = await TestSuite.create({ ...body, owner, project: project._id });
  await recordActivity({ owner, project: project._id, type: 'test', action: 'suite_created', message: `Created test suite "${suite.name}" with ${suite.cases.length} cases`, link: `/testing/suites/${suite._id}` });
  res.status(201).json(suite);
});

router.get('/suites/:id', async (req, res) => {
  const owner = uid(req);
  const suite = await TestSuite.findOne({ _id: assertObjectId(req.params.id, 'Test suite'), owner }).populate('project', 'name key').lean();
  if (!suite) throw notFound('Test suite');
  const runs = await TestRun.find({ suite: suite._id }).select('-results').sort({ createdAt: -1 }).limit(30).lean();
  res.json({ ...suite, runs });
});

router.delete('/suites/:id', async (req, res) => {
  const suite = await TestSuite.findOneAndDelete({ _id: assertObjectId(req.params.id, 'Test suite'), owner: uid(req) });
  if (!suite) throw notFound('Test suite');
  await TestRun.deleteMany({ suite: suite._id });
  res.status(204).end();
});

router.post('/suites/:id/run', async (req, res) => {
  const owner = uid(req);
  const suite = await TestSuite.findOne({ _id: assertObjectId(req.params.id, 'Test suite'), owner });
  if (!suite) throw notFound('Test suite');
  if (await TestRun.exists({ suite: suite._id, status: 'running' })) throw badRequest('This suite is already running');
  const last = await TestRun.findOne({ suite: suite._id }).sort({ number: -1 }).select('number').lean();
  const run = await TestRun.create({ owner, suite: suite._id, project: suite.project, suiteName: suite.name, category: suite.category, number: (last?.number ?? 0) + 1, status: 'running', triggeredBy: await userName(owner) });
  suite.lastStatus = 'running';
  await suite.save();
  void runSimulatedSuite(run._id.toString());
  res.status(202).json(run);
});

router.get('/runs', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const suite = qStr(req.query.suite);
  const project = qStr(req.query.project);
  const status = qStr(req.query.status);
  const category = qStr(req.query.category);
  if (suite) filter.suite = assertObjectId(suite, 'Test suite');
  if (project) filter.project = assertObjectId(project, 'Project');
  if (status) filter.status = status;
  if (category) filter.category = category;
  res.json(await TestRun.find(filter).select('-results').populate('project', 'name key').sort({ createdAt: -1 }).limit(qInt(req.query.limit, 50)).lean());
});

router.get('/runs/:id', async (req, res) => {
  const run = await TestRun.findOne({ _id: assertObjectId(req.params.id, 'Test run'), owner: uid(req) }).populate('project', 'name key').lean();
  if (!run) throw notFound('Test run');
  res.json(run);
});

/** Record the outcome of a manual verification step. */
const ManualSchema = z.object({ status: z.enum(['passed', 'failed', 'skipped']), message: z.string().trim().max(500).default('') });
router.patch('/runs/:id/cases/:index', validateBody(ManualSchema), async (req, res) => {
  const owner = uid(req);
  const run = await TestRun.findOne({ _id: assertObjectId(req.params.id, 'Test run'), owner });
  if (!run) throw notFound('Test run');
  if (run.status === 'running') throw badRequest('Wait for the run to finish');
  const idx = Number(req.params.index);
  const result = Number.isInteger(idx) ? run.results[idx] : undefined;
  if (!result) throw notFound('Test case');
  if (result.kind !== 'manual') throw badRequest('Only manual verification steps can be updated');
  const body = req.body as z.infer<typeof ManualSchema>;
  result.status = body.status;
  result.message = body.message || `Verified manually by ${await userName(owner)}`;
  const s = summarize(run.results.map((r) => ({ name: r.name, kind: r.kind as 'automated' | 'manual', status: r.status as 'passed', durationMs: r.durationMs, message: r.message })));
  Object.assign(run, { passed: s.passed, failed: s.failed, pending: s.pending, skipped: s.skipped, status: s.status });
  await run.save();
  await TestSuite.updateOne({ _id: run.suite }, { lastStatus: s.status });
  res.json(run);
});

export default router;
