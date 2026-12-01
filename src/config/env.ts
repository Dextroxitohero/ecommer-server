import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv({ quiet: true });

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);

export function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOSTS.has(host) || /^127(\.\d{1,3}){3}$/.test(host);
}

const booleanFlag = z
  .enum(['true', 'false'], { message: 'must be "true" or "false"' })
  .transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: z
    .string()
    .trim()
    .regex(/^postgres(ql)?:\/\/.+/, 'must be a postgresql:// connection string'),
  CORS_ORIGIN: z
    .string()
    .trim()
    .regex(/^https?:\/\/[^/\s]+$/, 'must be an exact origin such as http://localhost:3001'),
  ENABLE_DEMO_ADMIN: booleanFlag.default(false),
  DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(100).max(60000).default(3000),
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(100).max(120000).default(5000),
});

export type Env = z.infer<typeof envSchema> & { adminEnabled: boolean };

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    // Only report variable names and rule messages; never echo values (they may hold credentials).
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }

  const values = parsed.data;
  const adminEnabled = values.NODE_ENV === 'development' && values.ENABLE_DEMO_ADMIN;

  if (adminEnabled && !isLoopbackHost(values.HOST)) {
    throw new Error(
      'Invalid environment configuration: the demo admin can only be enabled when HOST is a loopback address.',
    );
  }

  return Object.freeze({ ...values, adminEnabled });
}

export const env: Env = loadEnv();
