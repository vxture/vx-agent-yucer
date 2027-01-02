import { decodeJwt, type JWTPayload } from "jose";
import type { OidcConfig } from "./config";
import type { RpSession } from "./session-store";
import type { AccessClaims } from "./claims";

// FW owns OIDC protocol verification, code exchange and token rotation. The
// dynamic ESM boundary is needed by the existing Node24 CJS test workers.
async function client(cfg: OidcConfig) {
  const { productOidc } = await import("../../framework/identity/runtime");
  return productOidc(cfg);
}

export async function verifyToken(token: string, cfg: OidcConfig): Promise<JWTPayload> {
  return (await client(cfg)).verify(token);
}

function rpSession(verified: { subject: string; idToken: string; accessToken: string; refreshToken: string | null; accessExpiresAt: number; sid?: string }, previous?: RpSession): RpSession {
  // The official exchange/refresh has already verified these exact bytes. Decode
  // only to retain Yucer's existing server-only claims/store format, not to grant
  // access. No extra JWT network round trip or second session store is created.
  return { ...previous, sub: verified.subject, idToken: verified.idToken,
    accessToken: verified.accessToken, refreshToken: verified.refreshToken ?? undefined,
    accessExpiresAt: verified.accessExpiresAt, sid: verified.sid,
    claims: decodeJwt(verified.accessToken) as unknown as AccessClaims };
}

export async function exchangeSession(cfg: OidcConfig, code: string, verifier: string, nonce: string): Promise<RpSession> {
  const verified = await (await client(cfg)).exchangeCode(code, verifier, nonce);
  return { ...rpSession(verified), nextCheckAt: verified.accessExpiresAt };
}

export async function refreshSession(cfg: OidcConfig, previous: RpSession): Promise<RpSession> {
  const verified = await (await client(cfg)).refresh({ subject: previous.sub,
    accessToken: previous.accessToken, idToken: previous.idToken, refreshToken: previous.refreshToken ?? null,
    accessExpiresAt: previous.accessExpiresAt, sid: previous.sid });
  return { ...rpSession(verified, previous), nextCheckAt: verified.accessExpiresAt };
}

export async function startAuthorization(cfg: OidcConfig, input: { state: string; nonce: string; challenge: string; prompt?: "none" | "login" }) {
  return (await client(cfg)).startAuthorization(input);
}
