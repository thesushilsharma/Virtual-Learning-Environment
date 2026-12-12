import { getPool } from '../pool.js';

export interface UserRecord {
  id: number;
  neon_auth_user_id: string | null;
  username: string;
  password_hash: string;
  full_name: string;
  email: string;
  university_code: string | null;
  created_at: Date;
}

export interface CreateUserInput {
  neonAuthUserId?: string | null;
  username: string;
  passwordHash: string;
  fullName: string;
  email: string;
  universityCode?: string | null;
}

const USER_COLUMNS =
  'id, neon_auth_user_id, username, password_hash, full_name, email, university_code, created_at';

export async function findUserByUsername(username: string): Promise<UserRecord | null> {
  const { rows } = await getPool().query<UserRecord>(
    `SELECT ${USER_COLUMNS} FROM users WHERE username = $1 LIMIT 1`,
    [username],
  );
  return rows[0] ?? null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const { rows } = await getPool().query<UserRecord>(
    `SELECT ${USER_COLUMNS} FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function findUserByIdentifier(identifier: string): Promise<UserRecord | null> {
  const { rows } = await getPool().query<UserRecord>(
    `SELECT ${USER_COLUMNS} FROM users WHERE username = $1 OR LOWER(email) = LOWER($1) LIMIT 1`,
    [identifier.trim()],
  );
  return rows[0] ?? null;
}

export async function findUserByNeonAuthId(neonAuthUserId: string): Promise<UserRecord | null> {
  const { rows } = await getPool().query<UserRecord>(
    `SELECT ${USER_COLUMNS} FROM users WHERE neon_auth_user_id = $1 LIMIT 1`,
    [neonAuthUserId],
  );
  return rows[0] ?? null;
}

export async function linkNeonAuthUserId(id: number, neonAuthUserId: string): Promise<void> {
  await getPool().query('UPDATE users SET neon_auth_user_id = $2 WHERE id = $1', [
    id,
    neonAuthUserId,
  ]);
}

export async function createUser(input: CreateUserInput): Promise<UserRecord> {
  const { rows } = await getPool().query<UserRecord>(
    `INSERT INTO users (neon_auth_user_id, username, password_hash, full_name, email, university_code)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${USER_COLUMNS}`,
    [
      input.neonAuthUserId ?? null,
      input.username,
      input.passwordHash,
      input.fullName,
      input.email,
      input.universityCode ?? null,
    ],
  );
  const created = rows[0];
  if (!created) {
    throw new Error('User insert returned no rows.');
  }
  return created;
}
