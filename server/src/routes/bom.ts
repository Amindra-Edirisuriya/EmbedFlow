import { Router } from 'express';
import { z } from 'zod';
import { BomItem, Component, Project } from '../models/index.js';
import { validateBody } from '../middleware/validate.js';
import { assertObjectId, badRequest, escapeRegex, notFound, qStr, toCsv, uid } from '../utils/http.js';
import { recordActivity } from '../services/events.js';

const router = Router();

const ItemSchema = z.object({
  projectId: z.string().min(1, 'Project is required'),
  componentId: z.string().optional(),
  reference: z.string().trim().min(1, 'Reference designator is required').max(200),
  name: z.string().trim().max(140).optional(),
  manufacturer: z.string().trim().max(80).optional(),
  partNumber: z.string().trim().max(80).optional(),
  package: z.string().trim().max(40).optional(),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(100000),
  unitPrice: z.number().min(0).optional(),
  notes: z.string().trim().max(300).default(''),
});
const UpdateSchema = z.object({
  reference: z.string().trim().min(1).max(200).optional(),
  quantity: z.number().int().min(1).max(100000).optional(),
  unitPrice: z.number().min(0).optional(),
  notes: z.string().trim().max(300).optional(),
});

async function ownedProject(owner: string, id: string | undefined) {
  if (!id) throw badRequest('Project is required');
  const project = await Project.findOne({ _id: assertObjectId(id, 'Project'), owner }).lean();
  if (!project) throw notFound('Project');
  return project;
}

router.get('/', async (req, res) => {
  const owner = uid(req);
  const project = await ownedProject(owner, qStr(req.query.project));
  const filter: Record<string, unknown> = { owner, project: project._id };
  const search = qStr(req.query.search);
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ reference: rx }, { name: rx }, { partNumber: rx }, { manufacturer: rx }];
  }
  const items = await BomItem.find(filter).sort({ reference: 1 }).lean();
  const all = search ? await BomItem.find({ owner, project: project._id }).lean() : items;
  const summary = {
    lineItems: all.length,
    totalQuantity: all.reduce((s, i) => s + i.quantity, 0),
    uniqueManufacturers: new Set(all.map((i) => i.manufacturer).filter(Boolean)).size,
    estimatedCost: Math.round(all.reduce((s, i) => s + i.quantity * (i.unitPrice ?? 0), 0) * 100) / 100,
    linkedToLibrary: all.filter((i) => i.component).length,
  };
  res.json({ project: { _id: project._id, name: project.name, key: project.key }, items, summary });
});

router.post('/', validateBody(ItemSchema), async (req, res) => {
  const owner = uid(req);
  const body = req.body as z.infer<typeof ItemSchema>;
  const project = await ownedProject(owner, body.projectId);
  let fromLibrary: Record<string, unknown> = {};
  if (body.componentId) {
    const c = await Component.findOne({ _id: assertObjectId(body.componentId, 'Component'), owner }).lean();
    if (!c) throw notFound('Component');
    fromLibrary = { component: c._id, name: c.name, manufacturer: c.manufacturer, partNumber: c.partNumber, package: c.package, unitPrice: c.unitPrice };
  } else if (!body.name) {
    throw badRequest('Component name is required when not selecting from the library');
  }
  const item = await BomItem.create({
    owner,
    project: project._id,
    reference: body.reference,
    quantity: body.quantity,
    notes: body.notes,
    name: body.name,
    manufacturer: body.manufacturer ?? '',
    partNumber: body.partNumber ?? '',
    package: body.package ?? '',
    unitPrice: body.unitPrice ?? 0,
    ...fromLibrary,
  });
  await recordActivity({ owner, project: project._id, type: 'bom', action: 'added', message: `Added ${item.reference} (${item.partNumber || item.name}) x${item.quantity} to the BOM`, link: `/bom?project=${project._id}` });
  res.status(201).json(item);
});

router.patch('/:id', validateBody(UpdateSchema), async (req, res) => {
  const item = await BomItem.findOneAndUpdate({ _id: assertObjectId(req.params.id, 'BOM item'), owner: uid(req) }, { $set: req.body }, { new: true, runValidators: true });
  if (!item) throw notFound('BOM item');
  res.json(item);
});

router.delete('/:id', async (req, res) => {
  const owner = uid(req);
  const item = await BomItem.findOneAndDelete({ _id: assertObjectId(req.params.id, 'BOM item'), owner });
  if (!item) throw notFound('BOM item');
  await recordActivity({ owner, project: item.project, type: 'bom', action: 'removed', message: `Removed ${item.reference} from the BOM` });
  res.status(204).end();
});

router.get('/export', async (req, res) => {
  const owner = uid(req);
  const project = await ownedProject(owner, qStr(req.query.project));
  const items = await BomItem.find({ owner, project: project._id }).sort({ reference: 1 }).lean();
  const csv = toCsv(
    ['Reference', 'Name', 'Manufacturer', 'Part Number', 'Package', 'Quantity', 'Unit Price', 'Extended Price', 'Notes'],
    items.map((i) => [i.reference, i.name, i.manufacturer, i.partNumber, i.package, i.quantity, (i.unitPrice ?? 0).toFixed(4), (i.quantity * (i.unitPrice ?? 0)).toFixed(2), i.notes]),
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${project.key.toLowerCase()}-bom.csv"`);
  res.send(csv);
});

export default router;
