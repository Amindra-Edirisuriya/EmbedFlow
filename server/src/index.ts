import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { recoverInterruptedJobs } from './services/recovery.js';

async function main() {
  await connectDatabase();
  await recoverInterruptedJobs();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.info(`[api] EmbedFlow API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string) => {
    console.info(`[api] ${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[api] Failed to start:', err);
  process.exit(1);
});
