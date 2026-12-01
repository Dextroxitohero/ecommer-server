import { Client, type ClientConfig } from 'pg';
import { env } from '../config/env';
import { logger } from '../shared/logger';

/**
 * Baseline connection lifecycle: every independent DB operation opens a brand-new
 * pg.Client and closes it when done. There is intentionally no pool, no singleton
 * client and no persistent connection. This is a local-development simplification,
 * not a production recommendation.
 */
function clientConfig(): ClientConfig {
  return {
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: env.DB_CONNECT_TIMEOUT_MS,
    statement_timeout: env.DB_STATEMENT_TIMEOUT_MS,
    query_timeout: env.DB_STATEMENT_TIMEOUT_MS + 1000,
    application_name: 'ecommerce-backend',
  };
}

let openClients = 0;

/** Number of clients currently connected by this process (diagnostics only). */
export function getOpenClientCount(): number {
  return openClients;
}

export async function openClient(): Promise<Client> {
  const client = new Client(clientConfig());
  // An idle client can emit 'error' if the server terminates the connection.
  // Without a listener Node would crash the process.
  client.on('error', (err) => {
    logger.error('db.client_error', { code: (err as { code?: string }).code ?? 'UNKNOWN' });
  });

  try {
    await client.connect();
  } catch (err) {
    // connect() failed: make sure the socket is released before propagating.
    await client.end().catch(() => undefined);
    throw err;
  }

  openClients += 1;
  return client;
}

export async function closeClient(client: Client): Promise<void> {
  try {
    await client.end();
  } catch (err) {
    // Log without secrets; never mask the caller's original error.
    logger.warn('db.close_failed', { code: (err as { code?: string }).code ?? 'UNKNOWN' });
  } finally {
    openClients -= 1;
  }
}
