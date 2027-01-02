import { cookies } from "next/headers";
import { logoutResponse, SWITCH_COOKIE } from "../lib/logout";
import { clearCookieOptions } from "../lib/cookie";
import { SIGNED_OUT_COOKIE } from "../lib/signed-out-marker";
import { NextResponse } from "next/server";
import { getOidcConfig } from "../lib/config";
import { startAuthorization } from "../lib/oidc";
import { makePkce, randomToken } from "../lib/pkce";
import { putAuthState } from "../lib/session-store";
import { safeReturnTo } from "../lib/return-to";
import { ssoAttemptCookieName, ssoAttemptCookieOptions } from "../lib/sso";

// GET /auth/login (080-rp section 2.3): mint PKCE(S256) + state + nonce, persist
// the handshake to Redis keyed by state (single-use), and top-level 302 to the
// IdP authorize endpoint. MUST be a top-level navigation - never iframe/XHR.
//
// `?silent=1` adds `prompt=none` (auth/lib/sso.ts): authenticate from an
// existing IdP session or answer login_required, never show a form.
export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const cfg = getOidcConfig();
  const url = new URL(req.url);
  let returnTo = safeReturnTo(url.searchParams.get("returnTo"));
  const jar = await cookies();
  if (url.searchParams.get("switch") === "1") {
    return logoutResponse(cfg, jar.get(cfg.cookieName)?.value, returnTo);
  }
  const switching = url.searchParams.get("switchComplete") === "1" && jar.has(SWITCH_COOKIE);
  const silent = url.searchParams.get("silent") === "1";
  // A silent attempt is a round trip the visitor did not ask for: on a
  // deployment where sign-in is not configured, send them where they were
  // going rather than to an IdP error page.
  if (silent && (!cfg.enabled || !cfg.redirectUri)) {
    return NextResponse.redirect(new URL(returnTo, cfg.appOrigin || url.origin).toString());
  }

  if (switching) returnTo = safeReturnTo(jar.get(SWITCH_COOKIE)?.value);

  const { verifier, challenge } = makePkce();
  const state = randomToken();
  const nonce = randomToken();
  let prompt: "login" | "none" | undefined;
  if (switching) prompt = "login";
  else if (silent) prompt = "none";
  const started = await startAuthorization(cfg, { state, nonce, challenge,
    ...(prompt ? { prompt } : {}) });
  await putAuthState(cfg.clientId, state, { verifier, nonce, returnTo, ...(silent ? { silent: true } : {}) }, started.callbackTtlSeconds);
  const res = NextResponse.redirect(started.authorizationUrl);
  // THE MARKER IS SET HERE TOO, not only by the middleware. A silent attempt
  // can now start from the layout (a session that died with its cookie still
  // in the browser - auth/lib/sso.ts shouldResumeSilently), where there is no
  // middleware redirect to carry it; without the marker an IdP that answers
  // login_required would be asked again on every render.
  if (silent) res.cookies.set(ssoAttemptCookieName(cfg.cookieName), "1", ssoAttemptCookieOptions(cfg.cookieName));
  if (switching) {
    res.cookies.set(SWITCH_COOKIE, "", clearCookieOptions(cfg));
    res.cookies.set(SIGNED_OUT_COOKIE, "", { ...clearCookieOptions(cfg), httpOnly: false });
  }
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
