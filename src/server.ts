import http from 'node:http';
import { env } from './config/env.js';
import { closePool, ensureSchema } from './db/pool.js';
import { createApp } from './app.js';
import { attachPtyBridge } from './terminal/ptyBridge.js';

async function main(): Promise<void> {
  await ensureSchema();

  const { app, sessionMiddleware } = createApp();
  const server = http.createServer(app);
  attachPtyBridge(server, sessionMiddleware);

  server.listen(env.PORT, () => {
    console.log(`Tron VLE (Express 5 + TypeScript) listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (): Promise<void> => {
    server.close();
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('Failed to start Tron VLE:', err);
  process.exit(1);
});
