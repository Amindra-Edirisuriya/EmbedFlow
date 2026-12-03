import { Router } from 'express';
import { z } from 'zod';
import { COMPONENT_CATEGORIES } from '../config/constants.js';
import { Types } from 'mongoose';
import { BomItem, Component } from '../models/index.js';
import { validateBody } from '../middleware/validate.js';
import { assertObjectId, escapeRegex, notFound, qStr, uid } from '../utils/http.js';
import { recordActivity } from '../services/events.js';

const router = Router();

const ComponentSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(140),
  category: z.enum(COMPONENT_CATEGORIES),
  manufacturer: z.string().trim().min(1, 'Manufacturer is required').max(80),
  partNumber: z.string().trim().min(1, 'Part number is required').max(80),
  package: z.string().trim().max(40).default(''),
  value: z.string().trim().max(40).default(''),
  description: z.string().trim().max(1000).default(''),
  voltageRating: z.string().trim().max(30).default(''),
  currentRating: z.string().trim().max(30).default(''),
  powerRating: z.string().trim().max(30).default(''),
  datasheetUrl: z.union([z.literal(''), z.url('Enter a valid URL')]).default(''),
  unitPrice: z.number().min(0).max(100000).default(0),
  stock: z.number().int().min(0).max(10_000_000).default(0),
});

router.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { owner: uid(req) };
  const search = qStr(req.query.search);
  const category = qStr(req.query.category);
  if (category) filter.category = category;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { partNumber: rx }, { manufacturer: rx }, { description: rx }, { value: rx }];
  }
  res.json(await Component.find(filter).sort({ category: 1, name: 1 }).lean());
});

router.get('/categories', async (req, res) => {
  const counts = await Component.aggregate<{ _id: string; count: number }>([
    { $match: { owner: new Types.ObjectId(uid(req)) } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  res.json(COMPONENT_CATEGORIES.map((c) => ({ category: c, count: counts.find((x) => x._id === c)?.count ?? 0 })));
});

router.get('/:id', async (req, res) => {
  const owner = uid(req);
  const component = await Component.findOne({ _id: assertObjectId(req.params.id, 'Component'), owner }).lean();
  if (!component) throw notFound('Component');
  const usedIn = await BomItem.find({ owner, $or: [{ component: component._id }, { partNumber: component.partNumber }] })
    .populate('project', 'name key')
    .select('project reference quantity')
    .lean();
  res.json({ ...component, usedIn });
});

router.post('/', validateBody(ComponentSchema), async (req, res) => {
  const owner = uid(req);
  const component = await Component.create({ ...req.body, owner });
  await recordActivity({ owner, type: 'component', action: 'created', message: `Added ${component.partNumber} (${component.name}) to the component library`, link: `/components/${component._id}` });
  res.status(201).json(component);
});

router.patch('/:id', validateBody(ComponentSchema.partial()), async (req, res) => {
  const component = await Component.findOneAndUpdate({ _id: assertObjectId(req.params.id, 'Component'), owner: uid(req) }, { $set: req.body }, { new: true, runValidators: true });
  if (!component) throw notFound('Component');
  res.json(component);
});

router.delete('/:id', async (req, res) => {
  const owner = uid(req);
  const component = await Component.findOneAndDelete({ _id: assertObjectId(req.params.id, 'Component'), owner });
  if (!component) throw notFound('Component');
  await BomItem.updateMany({ component: component._id }, { component: null });
  res.status(204).end();
});

export default router;
