import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { VALIDATION_TYPES } from '../config/constants.js';
import { HardwareDesign, ValidationRun } from '../models/index.js';
import { validateBody } from '../middleware/validate.js';
import { assertObjectId, badRequest, notFound, qInt, qStr, uid } from '../utils/http.js';
import { notify, recordActivity } from '../services/events.js';
import { INTEGRITY_VERSION, runIntegrityCheck, simulateRuleCheck, SIMULATOR_VERSION } from '../services/validationEngine.js';
import { sleep } from '../utils/random.js';

const router = Router();

const TYPE_LABEL = { erc: 'ERC', drc: 'DRC', integrity: 'File integrity check' } as const;

router.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const project = qStr(req.query.project);
  const design = qStr(req.query.design);
  const type = qStr(req.query.type);
  const status = qStr(req.query.status);
  if (project) filter.project = assertObjectId(project, 'Project');
  if (design) filter.design = assertObjectId(design, 'Design');
  if (type) filter.type = type;
  if (status) filter.status = status;
  res.json(await ValidationRun.find(filter).select('-issues').populate('project', 'name key').sort({ createdAt: -1 }).limit(qInt(req.query.limit, 50)).lean());
});

router.get('/stats', async (req, res) => {
  const owner = new Types.ObjectId(uid(req));
  const project = qStr(req.query.project);
  const match: Record<string, unknown> = { owner };
  if (project) match.project = new Types.ObjectId(assertObjectId(project, 'Project'));
  const [byStatus, byType] = await Promise.all([
    ValidationRun.aggregate<{ _id: string; count: number }>([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ValidationRun.aggregate<{ _id: { type: string; status: string }; count: number }>([{ $match: match }, { $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } }]),
  ]);
  const get = (s: string) => byStatus.find((b) => b._id === s)?.count ?? 0;
  const types = VALIDATION_TYPES.map((t) => {
    const g = (s: string) => byType.find((b) => b._id.type === t && b._id.status === s)?.count ?? 0;
    return { type: t, passed: g('passed'), warnings: g('warnings'), failed: g('failed') };
  });
  res.json({
    total: byStatus.reduce((s, b) => s + b.count, 0),
    passed: get('passed'),
    warnings: get('warnings'),
    failed: get('failed'),
    running: get('running'),
    byType: types,
  });
});

router.get('/:id', async (req, res) => {
  const run = await ValidationRun.findOne({ _id: assertObjectId(req.params.id, 'Validation'), owner: uid(req) }).populate('project', 'name key').lean();
  if (!run) throw notFound('Validation');
  res.json(run);
});

const RunSchema = z.object({ designId: z.string().min(1, 'Select a design'), type: z.enum(VALIDATION_TYPES) });

router.post('/', validateBody(RunSchema), async (req, res) => {
  const owner = uid(req);
  const { designId, type } = req.body as z.infer<typeof RunSchema>;
  const design = await HardwareDesign.findOne({ _id: assertObjectId(designId, 'Design'), owner });
  if (!design) throw notFound('Design');
  if (type === 'erc' && design.fileType !== 'kicad_sch') throw badRequest('ERC requires a KiCad schematic (.kicad_sch)');
  if (type === 'drc' && design.fileType !== 'kicad_pcb') throw badRequest('DRC requires a KiCad PCB layout (.kicad_pcb)');
  const rev = design.revisions.find((r) => r.revision === design.currentRevision);
  if (!rev) throw badRequest('Design has no current revision');

  const run = await ValidationRun.create({
    owner,
    project: design.project,
    design: design._id,
    designName: design.name,
    revision: rev.revision,
    type,
    status: 'running',
    engine: type === 'integrity' ? 'local' : 'simulated',
    toolVersion: type === 'integrity' ? INTEGRITY_VERSION : SIMULATOR_VERSION,
  });
  design.validationStatus = 'running';
  await design.save();
  res.status(202).json(run);

  // Execute asynchronously; the client polls GET /validations/:id
  void (async () => {
    try {
      const outcome =
        type === 'integrity'
          ? await runIntegrityCheck({ fileType: design.fileType, fileName: rev.fileName, storedName: rev.storedName, checksum: rev.checksum })
          : simulateRuleCheck(type, `${design._id.toString()}:${rev.revision}:${rev.checksum}`, rev.fileName);
      await sleep(type === 'integrity' ? 900 : 1800 + Math.random() * 1500);
      await ValidationRun.updateOne({ _id: run._id }, { ...outcome, completedAt: new Date() });
      await HardwareDesign.updateOne({ _id: design._id }, { validationStatus: outcome.status, lastValidatedAt: new Date() });
      const label = `${TYPE_LABEL[type]}${outcome.engine === 'simulated' ? ' (simulated)' : ''}`;
      const summary = `${outcome.errorCount} errors, ${outcome.warningCount} warnings, ${outcome.passedChecks}/${outcome.totalChecks} checks passed`;
      await recordActivity({ owner, project: design.project, type: 'validation', action: outcome.status, message: `${label} on ${design.name} rev ${rev.revision}: ${summary}`, link: `/validation/${run._id}`, status: outcome.status });
      await notify({ owner, type: 'validation_complete', title: `${label} ${outcome.status === 'failed' ? 'failed' : 'completed'}: ${design.name}`, message: summary, link: `/validation/${run._id}` });
    } catch (err) {
      console.error('[validation] failed', err);
      await ValidationRun.updateOne({ _id: run._id }, { status: 'failed', completedAt: new Date() });
      await HardwareDesign.updateOne({ _id: design._id }, { validationStatus: 'not_run' });
    }
  })();
});

export default router;
