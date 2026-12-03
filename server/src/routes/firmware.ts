import { Router } from 'express';
import { z } from 'zod';
import { FIRMWARE_BOARDS, FIRMWARE_FRAMEWORKS } from '../config/constants.js';
import { Firmware, FirmwareBuild, Project } from '../models/index.js';
import { validateBody } from '../middleware/validate.js';
import { assertObjectId, badRequest, HttpError, notFound, qInt, qStr, uid } from '../utils/http.js';
import { recordActivity, userName } from '../services/events.js';
import { boardInfo, runSimulatedBuild } from '../services/firmwareEngine.js';
import { shortSha } from '../utils/random.js';

const router = Router();

const semver = z.string().trim().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, 'Use semantic versioning, e.g. 1.2.0');
const FirmwareSchema = z
  .object({
    projectId: z.string().min(1, 'Project is required'),
    name: z.string().trim().min(2, 'Name is required').max(120),
    description: z.string().trim().max(1000).default(''),
    repositoryUrl: z.union([z.literal(''), z.url('Enter a valid repository URL')]).default(''),
    branch: z.string().trim().min(1).max(120).regex(/^[\w./-]+$/, 'Invalid branch name').default('main'),
    board: z.enum(FIRMWARE_BOARDS.map((b) => b.id) as [string, ...string[]]),
    framework: z.enum(FIRMWARE_FRAMEWORKS),
    currentVersion: semver.default('0.1.0'),
    buildFlags: z.array(z.string().trim().max(80)).max(20).default([]),
  })
  .refine((f) => (boardInfo(f.board)?.frameworks as readonly string[] | undefined)?.includes(f.framework), { message: 'Framework is not supported on this board', path: ['framework'] });

router.get('/boards', (_req, res) => {
  res.json(FIRMWARE_BOARDS);
});

router.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const project = qStr(req.query.project);
  if (project) filter.project = assertObjectId(project, 'Project');
  res.json(await Firmware.find(filter).populate('project', 'name key').sort({ updatedAt: -1 }).lean());
});

router.post('/', validateBody(FirmwareSchema), async (req, res) => {
  const owner = uid(req);
  const body = req.body as z.infer<typeof FirmwareSchema>;
  const project = await Project.findOne({ _id: assertObjectId(body.projectId, 'Project'), owner });
  if (!project) throw notFound('Project');
  const board = boardInfo(body.board)!;
  const fw = await Firmware.create({ ...body, owner, project: project._id, platform: board.platform, targetMcu: board.mcu });
  await recordActivity({ owner, project: project._id, type: 'firmware', action: 'created', message: `Added firmware project ${fw.name} (${board.name})`, link: `/firmware/${fw._id}` });
  res.status(201).json(fw);
});

// Builds (declared before /:id so "builds" isn't parsed as an id)
router.get('/builds', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const firmware = qStr(req.query.firmware);
  const project = qStr(req.query.project);
  const status = qStr(req.query.status);
  if (firmware) filter.firmware = assertObjectId(firmware, 'Firmware');
  if (project) filter.project = assertObjectId(project, 'Project');
  if (status) filter.status = status;
  res.json(await FirmwareBuild.find(filter).select('-logs').populate('firmware', 'name').sort({ createdAt: -1 }).limit(qInt(req.query.limit, 50)).lean());
});

router.get('/builds/:buildId', async (req, res) => {
  const build = await FirmwareBuild.findOne({ _id: assertObjectId(req.params.buildId, 'Build'), owner: uid(req) }).populate('firmware', 'name repositoryUrl framework platform').populate('project', 'name key').lean();
  if (!build) throw notFound('Build');
  res.json(build);
});

/**
 * Returns a JSON manifest describing the build artifact. Binary artifacts will be served from
 * object storage once PlatformIO workers are connected; the simulator does not produce binaries.
 */
router.get('/builds/:buildId/artifact', async (req, res) => {
  const build = await FirmwareBuild.findOne({ _id: assertObjectId(req.params.buildId, 'Build'), owner: uid(req) }).populate('firmware', 'name').lean();
  if (!build) throw notFound('Build');
  if (build.status !== 'success' || !build.artifact?.fileName) throw new HttpError(404, 'This build has no artifact');
  const manifest = {
    notice: 'SIMULATED BUILD: no firmware binary was produced. This manifest describes the artifact a PlatformIO build would publish.',
    firmware: (build.firmware as unknown as { name: string }).name,
    build: build.number,
    version: build.version,
    board: build.board,
    branch: build.branch,
    commit: build.commit,
    artifact: build.artifact,
    memory: { flashUsedKb: build.flashUsedKb, flashTotalKb: build.flashTotalKb, ramUsedKb: build.ramUsedKb, ramTotalKb: build.ramTotalKb },
    finishedAt: build.finishedAt,
  };
  res.setHeader('Content-Disposition', `attachment; filename="${build.artifact.fileName}.manifest.json"`);
  res.json(manifest);
});

router.get('/:id', async (req, res) => {
  const fw = await Firmware.findOne({ _id: assertObjectId(req.params.id, 'Firmware'), owner: uid(req) }).populate('project', 'name key').lean();
  if (!fw) throw notFound('Firmware');
  res.json(fw);
});

const UpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  repositoryUrl: z.union([z.literal(''), z.url('Enter a valid repository URL')]).optional(),
  branch: z.string().trim().min(1).max(120).regex(/^[\w./-]+$/, 'Invalid branch name').optional(),
  board: z.enum(FIRMWARE_BOARDS.map((b) => b.id) as [string, ...string[]]).optional(),
  framework: z.enum(FIRMWARE_FRAMEWORKS).optional(),
  currentVersion: semver.optional(),
  buildFlags: z.array(z.string().trim().max(80)).max(20).optional(),
});
router.patch('/:id', validateBody(UpdateSchema), async (req, res) => {
  const fw = await Firmware.findOne({ _id: assertObjectId(req.params.id, 'Firmware'), owner: uid(req) });
  if (!fw) throw notFound('Firmware');
  fw.set(req.body);
  const board = boardInfo(fw.board);
  if (!board) throw badRequest('Unknown board');
  if (!(board.frameworks as readonly string[]).includes(fw.framework)) throw badRequest('Framework is not supported on this board');
  fw.platform = board.platform;
  fw.targetMcu = board.mcu;
  await fw.save();
  res.json(fw);
});

router.delete('/:id', async (req, res) => {
  const fw = await Firmware.findOneAndDelete({ _id: assertObjectId(req.params.id, 'Firmware'), owner: uid(req) });
  if (!fw) throw notFound('Firmware');
  await FirmwareBuild.deleteMany({ firmware: fw._id });
  res.status(204).end();
});

const BuildSchema = z.object({ version: semver.optional(), branch: z.string().trim().regex(/^[\w./-]+$/).optional() });
router.post('/:id/builds', validateBody(BuildSchema), async (req, res) => {
  const owner = uid(req);
  const body = req.body as z.infer<typeof BuildSchema>;
  const fw = await Firmware.findOne({ _id: assertObjectId(req.params.id, 'Firmware'), owner });
  if (!fw) throw notFound('Firmware');
  if (await FirmwareBuild.exists({ firmware: fw._id, status: { $in: ['queued', 'running'] } })) throw badRequest('A build is already in progress for this firmware');
  const number = fw.nextBuildNumber;
  fw.nextBuildNumber += 1;
  fw.lastBuildStatus = 'queued';
  await fw.save();
  const build = await FirmwareBuild.create({
    owner,
    firmware: fw._id,
    project: fw.project,
    number,
    status: 'queued',
    version: body.version ?? fw.currentVersion,
    branch: body.branch ?? fw.branch,
    commit: shortSha(),
    board: fw.board,
    environment: fw.board,
    triggeredBy: await userName(owner),
  });
  void runSimulatedBuild(build._id.toString());
  res.status(202).json(build);
});

export default router;
