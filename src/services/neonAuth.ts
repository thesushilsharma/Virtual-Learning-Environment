import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { env } from '../config/env.js';

let jwksClient: ReturnType<typeof createRemoteJWKSet> | null = null;

export interface NeonAuthUser {
  id: string;
  email: string;
  name: string;
  emailVerified?: boolean;
}

export type NeonAuthResult =
  | {
      ok: true;
      user: NeonAuthUser;
      token: string | null;
      cookieHeader: string | null;
    }
  | {
      ok: false;
      status: number;
      code?: string;
      message: string;
    };

export function isNeonAuthConfigured(): boolean {
  return Boolean(env.NEON_AUTH_BASE_URL && env.NEON_AUTH_JWKS_URL);
}

export function resolveAuthOrigin(req?: { protocol?: string; get?: (name: string) => string | undefined }): string {
  const host = req?.get?.('host');
  if (host) {
    const protocol = req?.protocol || 'http';
    return `${protocol}://${host}`;
  }
  return `http://localhost:${env.PORT}`;
}

function getJwksClient(): ReturnType<typeof createRemoteJWKSet> {
  if (!env.NEON_AUTH_JWKS_URL) {
    throw new Error('NEON_AUTH_JWKS_URL is not configured.');
  }
  if (!jwksClient) {
    jwksClient = createRemoteJWKSet(new URL(env.NEON_AUTH_JWKS_URL));
  }
  return jwksClient;
}

export async function verifyNeonJwt(token: string): Promise<JWTPayload> {
  if (!env.NEON_AUTH_BASE_URL || !env.NEON_AUTH_JWKS_URL) {
    throw new Error('Neon Auth is not configured.');
  }
  const issuer = new URL(env.NEON_AUTH_BASE_URL).origin;
  const { payload } = await jwtVerify(token, getJwksClient(), { issuer });
  return payload;
}

export async function checkNeonAuthJwks(): Promise<{ configured: boolean; reachable: boolean; keysCount?: number }> {
  if (!env.NEON_AUTH_JWKS_URL) {
    return { configured: false, reachable: false };
  }
  try {
    const res = await fetch(env.NEON_AUTH_JWKS_URL, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return { configured: true, reachable: false };
    const data = (await res.json()) as { keys?: unknown[] };
    return {
      configured: true,
      reachable: Array.isArray(data.keys) && data.keys.length > 0,
      keysCount: Array.isArray(data.keys) ? data.keys.length : 0,
    };
  } catch {
    return { configured: true, reachable: false };
  }
}

function extractCookieHeader(headers: Headers): string | null {
  const rawCookies = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  if (rawCookies.length === 0) return null;
  const pairs = rawCookies
    .map((entry) => entry.split(';')[0]?.trim())
    .filter((pair): pair is string => Boolean(pair));
  return pairs.length > 0 ? pairs.join('; ') : null;
}

async function callNeonAuthEndpoint(
  endpoint: string,
  options: {
    method: 'GET' | 'POST';
    origin: string;
    body?: Record<string, unknown>;
    cookieHeader?: string | null;
  },
): Promise<{ status: number; data: Record<string, unknown> | null; cookieHeader: string | null }> {
  if (!env.NEON_AUTH_BASE_URL) {
    throw new Error('NEON_AUTH_BASE_URL is not configured.');
  }
  const base = env.NEON_AUTH_BASE_URL.replace(/\/+$/, '');
  const headers: Record<string, string> = {
    Origin: options.origin,
  };
  if (options.cookieHeader) {
    headers.Cookie = options.cookieHeader;
  }
  if (options.method === 'POST') {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${base}${endpoint}`, {
    method: options.method,
    headers,
    ...(options.method === 'POST' ? { body: JSON.stringify(options.body ?? {}) } : {}),
    signal: AbortSignal.timeout(8000),
  });

  let data: Record<string, unknown> | null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  return {
    status: res.status,
    data,
    cookieHeader: extractCookieHeader(res.headers),
  };
}

function toNeonAuthResult(res: {
  status: number;
  data: Record<string, unknown> | null;
  cookieHeader: string | null;
}): NeonAuthResult {
  const rawUser = res.data?.user as Partial<NeonAuthUser> | undefined;
  if (res.status >= 200 && res.status < 300 && rawUser?.id && rawUser.email) {
    return {
      ok: true,
      user: {
        id: String(rawUser.id),
        email: String(rawUser.email),
        name: typeof rawUser.name === 'string' ? rawUser.name : String(rawUser.email),
        ...(typeof rawUser.emailVerified === 'boolean'
          ? { emailVerified: rawUser.emailVerified }
          : {}),
      },
      token: typeof res.data?.token === 'string' ? res.data.token : null,
      cookieHeader: res.cookieHeader,
    };
  }

  return {
    ok: false,
    status: res.status,
    ...(typeof res.data?.code === 'string' ? { code: res.data.code } : {}),
    message:
      typeof res.data?.message === 'string'
        ? res.data.message
        : `Neon Auth request failed with HTTP ${res.status}`,
  };
}

export async function neonAuthSignUp(
  input: { email: string; password: string; name: string },
  origin: string,
): Promise<NeonAuthResult> {
  const res = await callNeonAuthEndpoint('/sign-up/email', {
    method: 'POST',
    origin,
    body: {
      email: input.email.toLowerCase(),
      password: input.password,
      name: input.name,
    },
  });
  return toNeonAuthResult(res);
}

export async function neonAuthSignIn(
  input: { email: string; password: string },
  origin: string,
): Promise<NeonAuthResult> {
  const res = await callNeonAuthEndpoint('/sign-in/email', {
    method: 'POST',
    origin,
    body: {
      email: input.email.toLowerCase(),
      password: input.password,
    },
  });
  return toNeonAuthResult(res);
}

export async function neonAuthGetSession(
  cookieHeader: string,
  origin: string,
): Promise<NeonAuthResult> {
  const res = await callNeonAuthEndpoint('/get-session', {
    method: 'GET',
    origin,
    cookieHeader,
  });
  return toNeonAuthResult(res);
}

export async function neonAuthSignOut(cookieHeader: string, origin: string): Promise<void> {
  await callNeonAuthEndpoint('/sign-out', {
    method: 'POST',
    origin,
    cookieHeader,
    body: {},
  });
}
