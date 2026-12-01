import type { Client, QueryResult, QueryResultRow } from 'pg';
import { closeClient, openClient } from './client';
import { logger } from '../shared/logger';

export type IsolationLevel = 'READ COMMITTED' | 'REPEATABLE READ' | 'SERIALIZABLE';

export interface TransactionOptions {
  isolation?: IsolationLevel;
  readOnly?: boolean;
}

const ISOLATION_SQL: Record<IsolationLevel, string> = {
  'READ COMMITTED': 'ISOLATION LEVEL READ COMMITTED',
  'REPEATABLE READ': 'ISOLATION LEVEL REPEATABLE READ',
  SERIALIZABLE: 'ISOLATION LEVEL SERIALIZABLE',
};

/**
 * Runs a single independent, parameterized statement on its own short-lived client.
 * The client is always closed, even when the query fails.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<QueryResult<T>> {
  const client = await openClient();
  try {
    return await client.query<T>(sql, params);
  } finally {
    await closeClient(client);
  }
}

/**
 * Runs several statements atomically on ONE client: BEGIN, work, COMMIT or ROLLBACK,
 * then close. The callback must use the provided client and must not open new ones.
 */
export async function transaction<T>(
  work: (client: Client) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  const client = await openClient();
  try {
    const modes: string[] = [];
    if (options.isolation) modes.push(ISOLATION_SQL[options.isolation]);
    if (options.readOnly) modes.push('READ ONLY');
    await client.query(modes.length > 0 ? `BEGIN ${modes.join(', ')}` : 'BEGIN');

    try {
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        // Preserve the original cause; the rollback failure is only logged.
        logger.warn('db.rollback_failed', {
          code: (rollbackErr as { code?: string }).code ?? 'UNKNOWN',
        });
      }
      throw err;
    }
  } finally {
    await closeClient(client);
  }
}
