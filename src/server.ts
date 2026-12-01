import type { Server } from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { getOpenClientCount } from './db/client';
import { query } from './db/executor';
import { logger } from './shared/logger';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function checkDatabase(): Promise<void> {
  // Temporary connection: opened, used once and closed by the executor.
  await query('SELECT 1');
}

function listen(): Promise<Server> {
  const app = createApp();
  return new Promise((resolve, reject) => {
    const server = app.listen(env.PORT, env.HOST, (err?: Error) => {
      if (err) reject(err);
      else resolve(server);
    });
  });
}

function registerShutdown(server: Server): void {
  let shuttingDown = false;

  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('server.shutdown_started', { signal });

    // Stop accepting new connections; in-flight requests may finish.
    server.close((err) => {
      if (err) logger.error('server.close_failed', { errorName: err.name });
      logger.info('server.shutdown_complete', { openDbClients: getOpenClientCount() });
      process.exit(err ? 1 : 0);
    });
    server.closeIdleConnections();

    // Bounded wait: force-close lingering sockets after the deadline.
    setTimeout(() => {
      logger.warn('server.shutdown_forced', { openDbClients: getOpenClientCount() });
      server.closeAllConnections();
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

async function main(): Promise<void> {
  try {
    await checkDatabase();
  } catch (err) {
    logger.error('server.db_unreachable', {
      errorCode: (err as { code?: string }).code ?? 'UNKNOWN',
      errorMessage: (err as { message?: string }).message,
    });
    process.exit(1);
  }

  const server = await listen();
  registerShutdown(server);
  logger.info('server.started', {
    host: env.HOST,
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    adminEnabled: env.adminEnabled,
  });
}

main().catch((err: unknown) => {
  logger.error('server.start_failed', { errorMessage: (err as Error).message });
  process.exit(1);
});
