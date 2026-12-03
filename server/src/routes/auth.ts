import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { badRequest, conflict, notFound, uid, unauthorized } from '../utils/http.js';
import { seedDemoWorkspace } from '../seed/demoWorkspace.js';

const router = Router();

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

const RegisterSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.email('Enter a valid email address').transform((e) => e.toLowerCase()),
  password,
  includeDemoData: z.boolean().default(true),
});
const LoginSchema = z.object({ email: z.email().transform((e) => e.toLowerCase()), password: z.string().min(1) });

router.post('/register', validateBody(RegisterSchema), async (req, res) => {
  const body = req.body as z.infer<typeof RegisterSchema>;
  if (await User.exists({ email: body.email })) throw conflict('An account with this email already exists');
  const user = await User.create({ name: body.name, email: body.email, passwordHash: await bcrypt.hash(body.password, 12), lastLoginAt: new Date() });
  if (body.includeDemoData) await seedDemoWorkspace(user._id, user.name);
  res.status(201).json({ token: signToken(user.id), user });
});

router.post('/login', validateBody(LoginSchema), async (req, res) => {
  const body = req.body as z.infer<typeof LoginSchema>;
  const user = await User.findOne({ email: body.email }).select('+passwordHash');
  // Same error for unknown email and wrong password to avoid account enumeration
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) throw unauthorized('Invalid email or password');
  user.lastLoginAt = new Date();
  await user.save();
  res.json({ token: signToken(user.id), user });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(uid(req));
  if (!user) throw notFound('User');
  res.json(user);
});

const ProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().max(80).optional(),
  organization: z.string().trim().max(120).optional(),
  timezone: z.string().trim().max(60).optional(),
});
router.patch('/me', requireAuth, validateBody(ProfileSchema), async (req, res) => {
  const user = await User.findByIdAndUpdate(uid(req), { $set: req.body }, { new: true, runValidators: true });
  if (!user) throw notFound('User');
  res.json(user);
});

const PasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: password });
router.patch('/me/password', requireAuth, validateBody(PasswordSchema), async (req, res) => {
  const body = req.body as z.infer<typeof PasswordSchema>;
  const user = await User.findById(uid(req)).select('+passwordHash');
  if (!user) throw notFound('User');
  if (!(await bcrypt.compare(body.currentPassword, user.passwordHash))) throw badRequest('Current password is incorrect');
  user.passwordHash = await bcrypt.hash(body.newPassword, 12);
  await user.save();
  res.json({ message: 'Password updated' });
});

const PreferencesSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']).optional(),
  sidebarCollapsed: z.boolean().optional(),
  defaultProjectView: z.enum(['grid', 'table']).optional(),
  notifyBuilds: z.boolean().optional(),
  notifyValidations: z.boolean().optional(),
  notifyPipelines: z.boolean().optional(),
  notifyProjects: z.boolean().optional(),
  dateFormat: z.enum(['relative', 'absolute']).optional(),
});
router.patch('/me/preferences', requireAuth, validateBody(PreferencesSchema), async (req, res) => {
  const set = Object.fromEntries(Object.entries(req.body as Record<string, unknown>).map(([k, v]) => [`preferences.${k}`, v]));
  const user = await User.findByIdAndUpdate(uid(req), { $set: set }, { new: true, runValidators: true });
  if (!user) throw notFound('User');
  res.json(user);
});

const optionalUrl = z.union([z.literal(''), z.url('Enter a valid URL')]);
const IntegrationsSchema = z.object({
  github: z.object({ username: z.string().trim().max(39), defaultOrg: z.string().trim().max(39) }).optional(),
  jenkins: z.object({ url: optionalUrl, username: z.string().trim().max(80) }).optional(),
});
/**
 * Stores integration *settings* only. Secrets (tokens, API keys) are intentionally not accepted
 * here; they belong in a secrets manager / server-side env once real integrations exist.
 */
router.patch('/me/integrations', requireAuth, validateBody(IntegrationsSchema), async (req, res) => {
  const body = req.body as z.infer<typeof IntegrationsSchema>;
  const set: Record<string, unknown> = {};
  if (body.github) {
    set['integrations.github.username'] = body.github.username;
    set['integrations.github.defaultOrg'] = body.github.defaultOrg;
    set['integrations.github.status'] = body.github.username ? 'configured' : 'not_configured';
  }
  if (body.jenkins) {
    set['integrations.jenkins.url'] = body.jenkins.url;
    set['integrations.jenkins.username'] = body.jenkins.username;
    set['integrations.jenkins.status'] = body.jenkins.url ? 'configured' : 'not_configured';
  }
  const user = await User.findByIdAndUpdate(uid(req), { $set: set }, { new: true });
  if (!user) throw notFound('User');
  res.json(user);
});

export default router;
