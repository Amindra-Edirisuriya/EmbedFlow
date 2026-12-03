/**
 * Seeds the database with a demo user and a demonstration workspace.
 *
 *   npm run seed            create/refresh the demo user's workspace
 *   npm run seed -- --reset drop ALL EmbedFlow collections first (destructive)
 *
 * Demo credentials can be overridden with SEED_EMAIL / SEED_PASSWORD.
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/index.js';
import { clearDemoWorkspace, seedDemoWorkspace } from './demoWorkspace.js';

const email = process.env.SEED_EMAIL ?? 'demo@embedflow.dev';
const password = process.env.SEED_PASSWORD ?? 'Demo@12345';

async function main() {
  await connectDatabase();
  if (process.argv.includes('--reset')) {
    console.info('[seed] --reset: dropping all collections');
    await mongoose.connection.dropDatabase();
  }
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({ name: 'Demo Engineer', email, passwordHash: await bcrypt.hash(password, 12), title: 'Embedded Systems Engineer', organization: 'EmbedFlow Demo Lab' });
    console.info(`[seed] Created demo user ${email}`);
  } else {
    await clearDemoWorkspace(user._id);
    console.info(`[seed] Refreshing demo workspace for ${email}`);
  }
  await seedDemoWorkspace(user._id, user.name);
  console.info('[seed] Demo workspace ready');
  console.info(`[seed] Sign in with ${email} / ${password}`);
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error('[seed] Failed:', err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
