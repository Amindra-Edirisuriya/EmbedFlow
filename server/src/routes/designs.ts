import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { DESIGN_EXTENSIONS, DESIGN_FILE_TYPES } from '../config/constants.js';
import { env } from '../config/env.js';
import { HardwareDesign, Project, ValidationRun } from '../models/index.js';
import { validateBody } from '../middleware/validate.js';
import { assertObjectId, badRequest, escapeRegex, HttpError, notFound, qStr, uid } from '../utils/http.js';
import { recordActivity, userName } from '../services/events.js';

const router = Router();
type FileType = (typeof DESIGN_FILE_TYPES)[number];

mkdirSync(path.resolve(env.UPLOAD_DIR), { recursive: true });
const ALL_EXTS = Object.values(DESIGN_EXTENSIONS).flat();

export function fileTypeFor(fileName: string): FileType | undefined {
  const ext = path.extname(fileName).toLowerCase();
  return (Object.keys(DESIGN_EXTENSIONS) as FileType[]).find((t) => DESIGN_EXTENSIONS[t].includes(ext));
}

const upload = multer({
  storage: multer.diskStorage({
    destination: path.resolve(env.UPLOAD_DIR),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${randomBytes(8).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALL_EXTS.includes(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new HttpError(400, `Unsupported file type. Allowed: ${ALL_EXTS.join(', ')}`));
  },
});

function nextRevision(current: string): string {
  if (/^[A-Y]$/.test(current)) return String.fromCharCode(current.charCodeAt(0) + 1);
  const n = /^(\d+)$/.exec(current);
  return n ? String(Number(n[1]) + 1) : `${current}.1`;
}

async function sha256File(file: string) {
  return createHash('sha256').update(await readFile(file)).digest('hex');
}

const UploadFields = z.object({
  projectId: z.string().min(1, 'Project is required'),
  name: z.string().trim().max(140).optional(),
  description: z.string().trim().max(2000).optional().default(''),
  revision: z.string().trim().max(12).regex(/^[A-Za-z0-9.-]*$/, 'Revision may contain letters, digits, dots and dashes').optional(),
  notes: z.string().trim().max(500).optional().default(''),
});

router.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const project = qStr(req.query.project);
  const fileType = qStr(req.query.fileType);
  const status = qStr(req.query.status);
  const search = qStr(req.query.search);
  if (project) filter.project = assertObjectId(project, 'Project');
  if (fileType) filter.fileType = fileType;
  if (status) filter.validationStatus = status;
  if (search) filter.name = new RegExp(escapeRegex(search), 'i');
  res.json(await HardwareDesign.find(filter).populate('project', 'name key').sort({ updatedAt: -1 }).lean());
});

router.post('/', upload.single('file'), async (req, res) => {
  const owner = uid(req);
  const file = req.file;
  try {
    if (!file) throw badRequest('A design file is required');
    const fields = UploadFields.parse(req.body);
    const project = await Project.findOne({ _id: assertObjectId(fields.projectId, 'Project'), owner });
    if (!project) throw notFound('Project');
    const fileType = fileTypeFor(file.originalname);
    if (!fileType) throw badRequest('Unsupported file type');
    const revision = fields.revision || 'A';
    const design = await HardwareDesign.create({
      owner,
      project: project._id,
      name: fields.name || file.originalname,
      description: fields.description,
      fileType,
      currentRevision: revision,
      revisions: [
        { revision, fileName: file.originalname, storedName: file.filename, size: file.size, mimeType: file.mimetype, checksum: await sha256File(file.path), notes: fields.notes || 'Initial upload', uploadedBy: await userName(owner) },
      ],
    });
    await recordActivity({ owner, project: project._id, type: 'design', action: 'uploaded', message: `Uploaded ${design.name} (rev ${revision})`, link: `/hardware/${design._id}` });
    res.status(201).json(design);
  } catch (err) {
    if (file) await unlink(file.path).catch(() => undefined);
    throw err;
  }
});

router.get('/:id', async (req, res) => {
  const design = await HardwareDesign.findOne({ _id: assertObjectId(req.params.id, 'Design'), owner: uid(req) }).populate('project', 'name key').lean();
  if (!design) throw notFound('Design');
  const validations = await ValidationRun.find({ design: design._id }).select('-issues').sort({ createdAt: -1 }).limit(20).lean();
  res.json({ ...design, validations });
});

router.post('/:id/revisions', upload.single('file'), async (req, res) => {
  const owner = uid(req);
  const file = req.file;
  try {
    if (!file) throw badRequest('A design file is required');
    const design = await HardwareDesign.findOne({ _id: assertObjectId(req.params.id, 'Design'), owner });
    if (!design) throw notFound('Design');
    if (fileTypeFor(file.originalname) !== design.fileType) throw badRequest(`New revision must be the same file type (${design.fileType})`);
    const fields = UploadFields.omit({ projectId: true }).parse(req.body);
    const revision = fields.revision || nextRevision(design.currentRevision);
    if (design.revisions.some((r) => r.revision === revision)) throw badRequest(`Revision ${revision} already exists`);
    design.revisions.push({ revision, fileName: file.originalname, storedName: file.filename, size: file.size, mimeType: file.mimetype, checksum: await sha256File(file.path), notes: fields.notes, uploadedBy: await userName(owner), uploadedAt: new Date() });
    design.currentRevision = revision;
    design.validationStatus = 'not_run';
    await design.save();
    await recordActivity({ owner, project: design.project, type: 'design', action: 'revised', message: `Uploaded revision ${revision} of ${design.name}`, link: `/hardware/${design._id}` });
    res.status(201).json(design);
  } catch (err) {
    if (file) await unlink(file.path).catch(() => undefined);
    throw err;
  }
});

const UpdateSchema = z.object({ name: z.string().trim().min(1).max(140).optional(), description: z.string().trim().max(2000).optional() });
router.patch('/:id', validateBody(UpdateSchema), async (req, res) => {
  const design = await HardwareDesign.findOneAndUpdate({ _id: assertObjectId(req.params.id, 'Design'), owner: uid(req) }, { $set: req.body }, { new: true });
  if (!design) throw notFound('Design');
  res.json(design);
});

router.get('/:id/revisions/:revision/download', async (req, res) => {
  const design = await HardwareDesign.findOne({ _id: assertObjectId(req.params.id, 'Design'), owner: uid(req) }).lean();
  if (!design) throw notFound('Design');
  const rev = design.revisions.find((r) => r.revision === req.params.revision);
  if (!rev) throw notFound('Revision');
  if (!rev.storedName) throw new HttpError(404, 'This is a demo record: no file is stored for this revision. Upload a real file to enable downloads.');
  res.download(path.resolve(env.UPLOAD_DIR, rev.storedName), rev.fileName);
});

router.delete('/:id', async (req, res) => {
  const owner = uid(req);
  const design = await HardwareDesign.findOneAndDelete({ _id: assertObjectId(req.params.id, 'Design'), owner });
  if (!design) throw notFound('Design');
  await Promise.all(design.revisions.filter((r) => r.storedName).map((r) => unlink(path.resolve(env.UPLOAD_DIR, r.storedName!)).catch(() => undefined)));
  await ValidationRun.deleteMany({ design: design._id });
  await recordActivity({ owner, project: design.project, type: 'design', action: 'deleted', message: `Deleted design ${design.name}` });
  res.status(204).end();
});

export default router;
