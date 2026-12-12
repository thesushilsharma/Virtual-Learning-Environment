-- Tron Virtual Learning Environment — PostgreSQL Schema (Neon)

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
