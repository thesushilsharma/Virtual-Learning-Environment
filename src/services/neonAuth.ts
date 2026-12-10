import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { env } from '../config/env.js';

let jwksClient: ReturnType<typeof createRemoteJWKSet> | null = null;

export function isNeonAuthConfigured(): boolean {
  return Boolean(env.NEON_AUTH_BASE_URL && env.NEON_AUTH_JWKS_URL);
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
