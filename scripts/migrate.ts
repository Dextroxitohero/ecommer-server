/**
 * Applies pending SQL migrations from /migrations in lexical order.
 * Each file runs in its own transaction (one client per transaction, always closed).
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { query, transaction } from '../src/db/executor';

const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'migrations');

async function main(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version     text        PRIMARY KEY,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )
  `);

  const applied = new Set(
    (await query<{ version: string }>('SELECT version FROM schema_migrations')).rows.map(
      (row) => row.version,
    ),
  );

  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  const pending = files.filter((file) => !applied.has(file));

  if (pending.length === 0) {
    console.log('No pending migrations.');
    return;
  }

  for (const file of pending) {
    const sql = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
    await transaction(async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
    });
    console.log(`Applied ${file}`);
  }
}

main().catch((err: unknown) => {
  const { code, message } = err as { code?: string; message?: string };
  console.error(`Migration failed${code ? ` [${code}]` : ''}: ${message ?? 'unknown error'}`);
  process.exitCode = 1;
});
