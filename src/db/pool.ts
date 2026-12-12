import net from 'node:net';
import pg from 'pg';
import { env } from '../config/env.js';

// Node.js 20+ Happy Eyeballs defaults to a 250ms per-address timeout, which
// prematurely aborts TCP connections when RTT to Neon (ap-southeast-2) exceeds 250ms.
if (
  typeof net.getDefaultAutoSelectFamilyAttemptTimeout === 'function' &&
  typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function' &&
  net.getDefaultAutoSelectFamilyAttemptTimeout() < 5000
) {
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

const { Pool } = pg;

let poolInstance: pg.Pool | null = null;

export function isDbConfigured(): boolean {
  return Boolean(env.DATABASE_URL);
}

function normalizeRemoteConnectionString(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const sslMode = parsed.searchParams.get('sslmode');
    const libpqCompat = parsed.searchParams.get('uselibpqcompat') === 'true';
    if (!libpqCompat && (!sslMode || sslMode === 'prefer' || sslMode === 'require' || sslMode === 'verify-ca')) {
      parsed.searchParams.set('sslmode', 'verify-full');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function getPool(): pg.Pool {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not configured. Run `neon deploy` or set DATABASE_URL in .env.');
  }
  if (!poolInstance) {
    const isLocal = env.DATABASE_URL.includes('localhost') || env.DATABASE_URL.includes('127.0.0.1');
    const connectionString = isLocal ? env.DATABASE_URL : normalizeRemoteConnectionString(env.DATABASE_URL);
    poolInstance = new Pool({
      connectionString,
      ...(isLocal ? { ssl: false } : {}),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    });
  }
  return poolInstance;
}

export async function ensureSchema(): Promise<void> {
  if (!isDbConfigured()) return;
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      neon_auth_user_id UUID UNIQUE,
      username VARCHAR(64) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      full_name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      university_code VARCHAR(32),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS neon_auth_user_id UUID UNIQUE;

    CREATE TABLE IF NOT EXISTS quest_progress (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      quest_num SMALLINT NOT NULL CHECK (quest_num BETWEEN 1 AND 8),
      status VARCHAR(24) NOT NULL DEFAULT 'in_progress',
      best_score INTEGER NOT NULL DEFAULT 0,
      completed_in_window BOOLEAN NOT NULL DEFAULT FALSE,
      submitted_answer VARCHAR(255),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      completed_at TIMESTAMPTZ,
      UNIQUE (user_id, quest_num)
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      sid VARCHAR NOT NULL PRIMARY KEY,
      sess JSON NOT NULL,
      expire TIMESTAMP(6) NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_user_sessions_expire ON user_sessions (expire);
  `);
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
