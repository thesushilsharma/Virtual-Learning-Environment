import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  SESSION_SECRET: z.string().min(16).default('tron-vle-dev-session-secret-change-in-prod'),
  DATABASE_URL: z.string().url().optional(),
  DATABASE_URL_UNPOOLED: z.string().url().optional(),
  NEON_BRANCH: z.string().optional(),
  NEON_AUTH_BASE_URL: z.string().url().optional(),
  NEON_AUTH_JWKS_URL: z.string().url().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export const env: AppEnv = EnvSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT,
  SESSION_SECRET: process.env.SESSION_SECRET,
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED || undefined,
  NEON_BRANCH: process.env.NEON_BRANCH || undefined,
  NEON_AUTH_BASE_URL: process.env.NEON_AUTH_BASE_URL || undefined,
  NEON_AUTH_JWKS_URL: process.env.NEON_AUTH_JWKS_URL || undefined,
});
