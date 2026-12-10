import { getPool } from '../pool.js';

export interface UserRecord {
  id: number;
  username: string;
  password_hash: string;
  full_name: string;
  email: string;
  university_code: string | null;
  created_at: Date;
}

export interface CreateUserInput {
  username: string;
  passwordHash: string;
  fullName: string;
  email: string;
  universityCode?: string | null;
}

export async function findUserByUsername(username: string): Promise<UserRecord | null> {
  const { rows } = await getPool().query<UserRecord>(
    'SELECT id, username, password_hash, full_name, email, university_code, created_at FROM users WHERE username = $1 LIMIT 1',
    [username],
  );
  return rows[0] ?? null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const { rows } = await getPool().query<UserRecord>(
    'SELECT id, username, password_hash, full_name, email, university_code, created_at FROM users WHERE email = $1 LIMIT 1',
    [email],
  );
  return rows[0] ?? null;
}

export async function createUser(input: CreateUserInput): Promise<UserRecord> {
  const { rows } = await getPool().query<UserRecord>(
    `INSERT INTO users (username, password_hash, full_name, email, university_code)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, username, password_hash, full_name, email, university_code, created_at`,
    [input.username, input.passwordHash, input.fullName, input.email, input.universityCode ?? null],
  );
  const created = rows[0];
  if (!created) {
    throw new Error('User insert returned no rows.');
  }
  return created;
}
