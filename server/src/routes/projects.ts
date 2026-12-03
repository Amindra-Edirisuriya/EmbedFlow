import { Router } from 'express';
import { z } from 'zod';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { HARDWARE_PLATFORMS, PROJECT_CATEGORIES, PROJECT_STATUSES } from '../config/constants.js';
import { env } from '../config/env.js';
import { Activity, BomItem, Firmware, FirmwareBuild, HardwareDesign, Pipeline, Project, TestRun, TestSuite, ValidationRun } from '../models/index.js';
import { validateBody } from '../middleware/validate.js';
import { assertObjectId, escapeRegex, notFound, qStr, uid } from '../utils/http.js';
import { notify, recordActivity } from '../services/events.js';

const router = Router();

const dateish = z.union([z.literal(''), z.iso.date(), z.iso.datetime()]).optional().transform((v) => (v ? new Date(v) : undefined));
const ProjectBase = z.object({
  name: z.string().trim().min(3, 'Project name must be at least 3 characters').max(120),
  description: z.string().trim().max(2000).default(''),
  category: z.enum(PROJECT_CATEGORIES),
  hardwarePlatform: z.enum(HARDWARE_PLATFORMS),
  microcontroller: z.string().trim().min(2).max(60),
  status: z.enum(PROJECT_STATUSES).default('planning'),
  progress: z.number().int().min(0).max(100).default(0),
  startDate: dateish,
  targetDate: dateish,
  tags: z.array(z.string().trim().max(30)).max(10).default([]),
  repositoryUrl: z.union([z.literal(''), z.url()]).default(''),
});
const CreateSchema = ProjectBase.refine((p) => !p.startDate || !p.targetDate || p.targetDate >= p.startDate, {
  message: 'Target date must be on or after the start date',
  path: ['targetDate'],
});
const UpdateSchema = ProjectBase.partial();

function makeKey(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  const key = words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] ?? 'PRJ').slice(0, 4);
  return key.toUpperCase().slice(0, 6);
}

router.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const search = qStr(req.query.search);
  const category = qStr(req.query.category);
  const status = qStr(req.query.status);
  if (search) filter.$or = [{ name: new RegExp(escapeRegex(search), 'i') }, { description: new RegExp(escapeRegex(search), 'i') }, { microcontroller: new RegExp(escapeRegex(search), 'i') }];
  if (category) filter.category = category;
  if (status) filter.status = status;
  const sortKey = qStr(req.query.sort) ?? 'updated';
  const sort: Record<string, 1 | -1> = sortKey === 'name' ? { name: 1 } : sortKey === 'progress' ? { progress: -1 } : sortKey === 'target' ? { targetDate: 1 } : sortKey === 'created' ? { createdAt: -1 } : { updatedAt: -1 };
  res.json(await Project.find(filter).sort(sort).lean());
});

router.post('/', validateBody(CreateSchema), async (req, res) => {
  const owner = uid(req);
  const project = await Project.create({ ...req.body, owner, key: makeKey(req.body.name) });
  await recordActivity({ owner, project: project._id, type: 'project', action: 'created', message: `Created project ${project.name}`, link: `/projects/${project._id}` });
  await notify({ owner, type: 'project_update', title: 'Project created', message: `${project.name} is ready. Add hardware designs and firmware to get started.`, link: `/projects/${project._id}` });
  res.status(201).json(project);
});

router.get('/:id', async (req, res) => {
  const id = assertObjectId(req.params.id, 'Project');
  const owner = uid(req);
  const project = await Project.findOne({ _id: id, owner }).lean();
  if (!project) throw notFound('Project');
  const [designs, firmware, builds, suites, bomItems, validations, pipelines] = await Promise.all([
    HardwareDesign.countDocuments({ project: id }),
    Firmware.countDocuments({ project: id }),
    FirmwareBuild.countDocuments({ project: id }),
    TestSuite.countDocuments({ project: id }),
    BomItem.countDocuments({ project: id }),
    ValidationRun.countDocuments({ project: id }),
    Pipeline.countDocuments({ project: id }),
  ]);
  res.json({ ...project, counts: { designs, firmware, builds, suites, bomItems, validations, pipelines } });
});

router.patch('/:id', validateBody(UpdateSchema), async (req, res) => {
  const owner = uid(req);
  const before = await Project.findOne({ _id: assertObjectId(req.params.id, 'Project'), owner });
  if (!before) throw notFound('Project');
  const prevStatus = before.status;
  if (req.body.name && req.body.name !== before.name) before.key = makeKey(req.body.name);
  before.set(req.body);
  await before.save();
  const statusChanged = req.body.status && req.body.status !== prevStatus;
  await recordActivity({
    owner,
    project: before._id,
    type: 'project',
    action: statusChanged ? 'status_changed' : 'updated',
    message: statusChanged ? `Changed status of ${before.name} to ${before.status.replace('_', ' ')}` : `Updated project ${before.name}`,
    link: `/projects/${before._id}`,
  });
  if (statusChanged) await notify({ owner, type: 'project_update', title: `${before.name}: status changed`, message: `Status is now ${before.status.replace('_', ' ')}.`, link: `/projects/${before._id}` });
  res.json(before);
});

router.delete('/:id', async (req, res) => {
  const owner = uid(req);
  const id = assertObjectId(req.params.id, 'Project');
  const project = await Project.findOneAndDelete({ _id: id, owner });
  if (!project) throw notFound('Project');
  const designs = await HardwareDesign.find({ project: id }).lean();
  const files = designs.flatMap((d) => d.revisions.map((r) => r.storedName).filter((n): n is string => !!n));
  await Promise.all(files.map((f) => unlink(path.resolve(env.UPLOAD_DIR, f)).catch(() => undefined)));
  const fwIds = (await Firmware.find({ project: id }).select('_id').lean()).map((f) => f._id);
  await Promise.all([
    HardwareDesign.deleteMany({ project: id }),
    ValidationRun.deleteMany({ project: id }),
    BomItem.deleteMany({ project: id }),
    Firmware.deleteMany({ project: id }),
    FirmwareBuild.deleteMany({ firmware: { $in: fwIds } }),
    TestSuite.deleteMany({ project: id }),
    TestRun.deleteMany({ project: id }),
    Activity.deleteMany({ project: id }),
    Pipeline.updateMany({ project: id }, { project: null }),
  ]);
  await recordActivity({ owner, type: 'project', action: 'deleted', message: `Deleted project ${project.name}` });
  res.status(204).end();
});

router.get('/:id/activity', async (req, res) => {
  const owner = uid(req);
  const id = assertObjectId(req.params.id, 'Project');
  if (!(await Project.exists({ _id: id, owner }))) throw notFound('Project');
  res.json(await Activity.find({ owner, project: id }).sort({ createdAt: -1 }).limit(100).lean());
});

export default router;
