import { cookies } from "next/headers";
import { SIGNED_OUT_COOKIE } from "../../../../auth/lib/signed-out-marker";
import { NextResponse } from "next/server";
import { getOidcConfig } from "../../../../auth/lib/config";
import { exchangeSession } from "../../../../auth/lib/oidc";
import { takeAuthState, putSession, deleteSession, type RpSession } from "../../../../auth/lib/session-store";
import { clearCookieOptions, sessionCookieOptions } from "../../../../auth/lib/cookie";
import { randomToken } from "../../../../auth/lib/pkce";
import {
  silentErrorOutcome,
  SSO_FRESH_TTL_SECONDS,
  ssoAttemptCookieName,
  ssoAttemptCookieOptions,
} from "../../../../auth/lib/sso";

// GET /api/auth/oidc/callback (080-rp section 2.3/2.5) - the redirect_uri the
// platform REGISTERED for the `yucer` OIDC client (platform handoff,
// 2026-09-14).
//
// X-4 THREE-STEP MIGRATION, COMPLETE. This repo carried a legacy alias at
// /auth/callback during the platform's registration switch: (1) this path
// shipped as a re-export of that handler and both were live, (2) the
// platform's registration already pointed here from the 2026-09-14 handoff,
// (3) the legacy route is removed - this file is now the only implementation,
// not a re-export of one living elsewhere. The old /auth/callback path
// answers 404.
//
// Consume the single-use state, exchange the code, verify id_token (nonce) +
// access_token, assert matching sub, create the RP session, set the opaque
// cookie, 302 to returnTo.
export const dynamic = "force-dynamic";

function reject(msg: string): Response {
  // Do not echo untrusted input; a generic 400 avoids oracle/redirect abuse.
  return new NextResponse(`auth callback rejected: ${msg}`, { status: 400 });
}

export async function GET(req: Request): Promise<Response> {
  const cfg = getOidcConfig();
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  // An authorize ERROR is read before the code. The IdP's answer to a silent
  // attempt (prompt=none, auth/lib/sso.ts) with nobody signed in is
  // `error=login_required` - information, not a failure: send the visitor
  // where they were going and let the front door render. The state is
  // consumed either way, so a failed handshake cannot be replayed.
  if (error) {
    const errored = state ? await takeAuthState(cfg.clientId, state) : null;
    if (errored && silentErrorOutcome(error, errored) === "return") {
      return NextResponse.redirect(new URL(errored.returnTo, cfg.appOrigin || url.origin).toString());
    }
    return reject("authorization error");
  }
  if (!code || !state) return reject("missing code/state");

  const authState = await takeAuthState(cfg.clientId, state);
  if (!authState) return reject("unknown or replayed state");

  let session: RpSession;
  try {
    session = await exchangeSession(cfg, code, authState.verifier, authState.nonce);
  } catch {
    return reject("authentication failed");
  }
  const rpsid = randomToken();
  if (!(await putSession(cfg.clientId, rpsid, session, cfg.sessionTtlSeconds))) return reject("login already ended");
  const jar = await cookies();
  const previous = jar.get(cfg.cookieName)?.value;
  if (previous) await deleteSession(cfg.clientId, previous);


  // returnTo is a whitelisted relative path; anchor it to the app origin.
  const dest = new URL(authState.returnTo, cfg.appOrigin || url.origin);
  const res = NextResponse.redirect(dest.toString());
  res.headers.set("Cache-Control", "private, no-store");
  res.cookies.set(cfg.cookieName, rpsid, sessionCookieOptions(cfg));
  res.cookies.set(SIGNED_OUT_COOKIE, "", { ...clearCookieOptions(cfg), httpOnly: false });
  // Signed in: shorten the silent-attempt marker to a few seconds rather than
  // clearing it. Cleared, a session the layout cannot use (no workspace, no
  // role) would be resumed, signed in and bounced forever; a few seconds stops
  // that and still lets the next signed-out visit, or a session that dies
  // minutes later, get its own attempt (auth/lib/sso.ts SSO_FRESH_TTL_SECONDS).
  res.cookies.set(
    ssoAttemptCookieName(cfg.cookieName),
    "1",
    ssoAttemptCookieOptions(cfg.cookieName, SSO_FRESH_TTL_SECONDS),
  );
  return res;
}
