import { Router } from 'express';
import { Notification } from '../models/index.js';
import { assertObjectId, notFound, qInt, qStr, uid } from '../utils/http.js';

const router = Router();

router.get('/', async (req, res) => {
  const owner = uid(req);
  const filter: Record<string, unknown> = { owner };
  const type = qStr(req.query.type);
  const read = qStr(req.query.read);
  if (type) filter.type = type;
  if (read === 'true' || read === 'false') filter.read = read === 'true';
  const [items, unread] = await Promise.all([Notification.find(filter).sort({ createdAt: -1 }).limit(qInt(req.query.limit, 100)).lean(), Notification.countDocuments({ owner, read: false })]);
  res.json({ items, unread });
});

router.get('/unread-count', async (req, res) => {
  res.json({ unread: await Notification.countDocuments({ owner: uid(req), read: false }) });
});

router.patch('/read-all', async (req, res) => {
  const r = await Notification.updateMany({ owner: uid(req), read: false }, { read: true });
  res.json({ updated: r.modifiedCount });
});

router.patch('/:id', async (req, res) => {
  const read = typeof req.body?.read === 'boolean' ? req.body.read : true;
  const n = await Notification.findOneAndUpdate({ _id: assertObjectId(req.params.id, 'Notification'), owner: uid(req) }, { read }, { new: true });
  if (!n) throw notFound('Notification');
  res.json(n);
});

router.delete('/:id', async (req, res) => {
  const n = await Notification.findOneAndDelete({ _id: assertObjectId(req.params.id, 'Notification'), owner: uid(req) });
  if (!n) throw notFound('Notification');
  res.status(204).end();
});

export default router;
