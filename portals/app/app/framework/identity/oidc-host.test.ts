import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { generateKeyPair, SignJWT, exportJWK } from "jose";
import { createIdentityHost, identityBinding } from "./oidc-host";
import type { OidcConfig } from "../../auth/lib/config";

const NONCE = "n".repeat(43), SUBJECT = "usr_test_customer", SID = "central-session";

async function provider(clientId = "yucer-test") {
  let { publicKey, privateKey } = await generateKeyPair("RS256", { extractable: true });
  let kid = "key-1", jwksStatus = 200;
  let tokenResponse: ((form: URLSearchParams) => Promise<Record<string, unknown>>) | undefined;
  const received: { path: string; method: string; headers: Record<string, unknown>; body: string }[] = [];
  let status = 200, failDiscovery = false, invalidDiscovery = false, oversizedDiscovery = false, invalidEndpoint = false;
  let override: Record<string, unknown> = {}, accessChange: Record<string, unknown> = {}, idChange: Record<string, unknown> = {};
  let omitId = false, scopes = false;
  const json = (res: ServerResponse, code: number, data: unknown) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(data)); };
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(Buffer.from(c));
    const path = req.url!, body = Buffer.concat(chunks).toString();
    received.push({ path, body, method: req.method!, headers: req.headers });
    if (path === "/.well-known/openid-configuration") {
      if (failDiscovery) { json(res, 503, {}); return; }
      json(res, 200, { issuer: invalidDiscovery ? "https://wrong.example" : cfg.issuer,
        authorization_endpoint: cfg.authorizeUrl, token_endpoint: invalidEndpoint ? "https://unregistered.example/token" : cfg.tokenUrl, jwks_uri: cfg.jwksUrl,
        userinfo_endpoint: cfg.issuer + "/oidc/userinfo", end_session_endpoint: cfg.endSessionUrl,
        vxture_login_start_endpoint: cfg.issuer + "/oidc/authorize/prepare",
        id_token_signing_alg_values_supported: ["RS256"], ...(oversizedDiscovery ? { extra: "x".repeat(66000) } : {}) }); return;
    }
    if (path === "/oidc/jwks") { json(res, jwksStatus, { keys: [{ ...await exportJWK(publicKey), kid, use: "sig", alg: "RS256" }] }); return; }
    if (path === "/oidc/authorize/prepare") {
      json(res, status, { authorization_url: cfg.authorizeUrl + "?client_id=" + cfg.clientId + "&request_id=prepared", callback_ttl_seconds: 900 }); return;
    }
    if (path === "/oidc/session/status") {
      json(res, status, { valid: true, next_check_at: Math.floor(Date.now() / 1000) + 300 }); return;
    }
    if (path === "/oidc/token") {
      if (status !== 200) { json(res, status, { error: "invalid_grant", detail: "upstream-private-detail" }); return; }
      const perRequest = await tokenResponse?.(new URLSearchParams(body));
      const now = Math.floor(Date.now() / 1000);
      const sign = (claims: Record<string, unknown>) => new SignJWT(claims).setProtectedHeader({ alg: "RS256", kid }).sign(privateKey);
      json(res, 200, { token_type: "Bearer", expires_in: 300, refresh_token: "refresh-rotated",
        access_token: await sign({ iss: cfg.issuer, aud: cfg.clientId, sub: SUBJECT, sid: SID, exp: now + 600,
          active_org: scopes ? "org-b" : "org-a", active_workspace: scopes ? "workspace-b" : "workspace-a", roles: ["workspace:member"], ...accessChange }),
        ...(!omitId ? { id_token: await sign({ iss: cfg.issuer, aud: cfg.clientId, sub: SUBJECT, sid: SID, nonce: NONCE, exp: now + 600, ...idChange }) } : {}),
        ...override, ...perRequest }); return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const cfg: OidcConfig = { issuer: origin, clientId, clientSecret: "fixture-secret",
    redirectUri: "http://localhost:4060/api/auth/oidc/callback", postLogoutRedirectUri: "http://localhost:4060/",
    scopes: "openid profile email phone", enabled: true, sessionTtlSeconds: 3600,
    cookieName: "vx_rp_session", appOrigin: "http://localhost:4060", authorizeUrl: origin + "/oidc/authorize",
    tokenUrl: origin + "/oidc/token", jwksUrl: origin + "/oidc/jwks", endSessionUrl: origin + "/oidc/end_session" };
  let current = cfg, clock = Date.now();
  const host = createIdentityHost(() => current, { now: () => clock });
  return { cfg, host, received, privateKey,
    client: () => host.forConfig(current),
    onToken: (respond: typeof tokenResponse) => { tokenResponse = respond; },
    async rotateKeys() { ({ publicKey, privateKey } = await generateKeyPair("RS256", { extractable: true })); kid = "key-2"; },
    setJwksStatus: (value: number) => { jwksStatus = value; },
    set: (change: { status?: number; failDiscovery?: boolean; invalidDiscovery?: boolean; oversizedDiscovery?: boolean; invalidEndpoint?: boolean; omitId?: boolean; scopes?: boolean; override?: Record<string, unknown>; accessChange?: Record<string, unknown>; idChange?: Record<string, unknown> }) => {
      if (change.status !== undefined) status = change.status;
      if (change.failDiscovery !== undefined) failDiscovery = change.failDiscovery;
      if (change.invalidDiscovery !== undefined) invalidDiscovery = change.invalidDiscovery;
      if (change.oversizedDiscovery !== undefined) oversizedDiscovery = change.oversizedDiscovery;
      if (change.invalidEndpoint !== undefined) invalidEndpoint = change.invalidEndpoint;
      if (change.omitId !== undefined) omitId = change.omitId;
      if (change.scopes !== undefined) scopes = change.scopes;
      if (change.override) override = change.override;
      if (change.accessChange) accessChange = change.accessChange;
      if (change.idChange) idChange = change.idChange;
    },
    changeRegistration: (change: Partial<OidcConfig>) => { current = { ...current, ...change }; },
    advance: (ms: number) => { clock += ms; },
    async close() { host.dispose(); server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); },
  };
}

test("real provider: official code exchange verifies nonce/subject/sid, uses Basic only in headers and caps expires_in", async () => {
  const p = await provider();
  try {
    const before = Date.now() / 1000;
    const session = await p.client().exchangeCode("code", "verifier", NONCE);
    assert.equal(session.subject, SUBJECT); assert.equal(session.sid, SID);
    assert.equal(session.refreshToken, "refresh-rotated");
    assert.ok(session.accessExpiresAt >= before + 299 && session.accessExpiresAt <= before + 301);
    const token = p.received.find(r => r.path === "/oidc/token")!;
    assert.equal(token.method, "POST");
    assert.equal(token.headers.authorization, "Basic " + Buffer.from("yucer-test:fixture-secret").toString("base64"));
    assert.match(String(token.headers["content-type"]), /application\/x-www-form-urlencoded/);
    const form = new URLSearchParams(token.body);
    assert.equal(form.get("grant_type"), "authorization_code"); assert.equal(form.get("code"), "code");
    assert.equal(form.get("code_verifier"), "verifier"); assert.equal(form.get("redirect_uri"), p.cfg.redirectUri);
    assert.doesNotMatch(token.body, /fixture-secret|client_secret/);
    assert.equal(token.headers.cookie, undefined);
  } finally { await p.close(); }
});

test("real provider: signed exp wins, absent expires_in uses five minutes, and numeric string cannot concatenate", async () => {
  const p = await provider();
  try {
    for (const [expires, delta, expected] of [[900, 120, 120], [undefined, 600, 300], ["60", 600, 60]] as const) {
      const now = Math.floor(Date.now() / 1000);
      p.set({ override: { expires_in: expires }, accessChange: { exp: now + delta } });
      const s = await p.client().exchangeCode("code", "verifier", NONCE);
      assert.ok(Math.abs(s.accessExpiresAt - (now + expected)) < 2);
    }
  } finally { await p.close(); }
});

test("real provider: refresh rotates once, preserves omitted ID/refresh token, and receives current organization", async () => {
  const p = await provider();
  try {
    const first = await p.client().exchangeCode("code", "verifier", NONCE);
    p.set({ omitId: true, scopes: true, override: { refresh_token: undefined } });
    const next = await p.client().refresh(first);
    assert.equal(next.idToken, first.idToken); assert.equal(next.refreshToken, first.refreshToken);
    const claims = await p.client().verify(next.accessToken);
    assert.equal(claims.active_org, "org-b"); assert.equal(claims.active_workspace, "workspace-b");
    const form = new URLSearchParams(p.received.filter(r => r.path === "/oidc/token")[1].body);
    assert.deepEqual([...form.keys()].sort(), ["grant_type", "refresh_token"]);
    assert.equal(form.get("refresh_token"), first.refreshToken);
    assert.equal(p.received.filter(r => r.path === "/oidc/jwks").length, 1, "public keys are shared across operations, never a per-request fetch");
    assert.equal(p.received.filter(r => r.path === "/.well-known/openid-configuration").length, 1);
  } finally { await p.close(); }
});

test("real provider: strict code exchange rejects mismatched identity/nonce, delegated identities, expired or missing exp", async () => {
  const p = await provider();
  try {
    for (const change of [{ idChange: { nonce: "wrong" } }, { idChange: { sub: "other" } }, { idChange: { sid: "other" } },
      { accessChange: { sid: "other" } }, { accessChange: { sub: "other" } }, { accessChange: { sub: "opr_operator" } },
      { accessChange: { mode: "obo" } }, { accessChange: { realm: "workforce" } }, { accessChange: { aud: "other" } },
      { accessChange: { iss: "https://wrong.example" } }, { accessChange: { exp: 0 } }, { accessChange: { exp: undefined } }]) {
      p.set({ idChange: {}, accessChange: {}, ...change });
      await assert.rejects(p.client().exchangeCode("code", "verifier", NONCE));
    }
    p.set({ idChange: {}, accessChange: {}, omitId: true });
    await assert.rejects(p.client().exchangeCode("code", "verifier", NONCE));
  } finally { await p.close(); }
});

test("real provider: verification rejects HS256, invalid signature, wrong audience/issuer and expiration beyond skew", async () => {
  const p = await provider();
  try {
    const { privateKey: other } = await generateKeyPair("RS256");
    const base = { iss: p.cfg.issuer, aud: p.cfg.clientId, sub: SUBJECT, exp: Math.floor(Date.now() / 1000) + 300 };
    for (const [claims, key, alg] of [
      [base, new TextEncoder().encode("fixture-only-shared-key-value-00000000"), "HS256"],
      [base, other, "RS256"], [{ ...base, aud: "different-product" }, p.privateKey, "RS256"],
      [{ ...base, iss: "https://wrong.example" }, p.privateKey, "RS256"],
      [{ ...base, exp: Math.floor(Date.now() / 1000) - 3600 }, p.privateKey, "RS256"],
    ] as const) {
      const token = await new SignJWT(claims).setProtectedHeader({ alg, kid: "key-1" }).sign(key);
      await assert.rejects(p.client().verify(token));
    }
  } finally { await p.close(); }
});

test("real provider: independent issuer bindings never share keys or metadata", async () => {
  const a = await provider(), b = await provider();
  try {
    const first = await a.client().exchangeCode("a", "v", NONCE);
    const second = await b.client().exchangeCode("b", "v", NONCE);
    assert.equal((await a.client().verify(first.accessToken)).sub, SUBJECT);
    assert.equal((await b.client().verify(second.accessToken)).sub, SUBJECT);
    await assert.rejects(a.client().verify(second.accessToken));
    assert.notEqual(identityBinding(a.cfg), identityBinding(b.cfg));
  } finally { await a.close(); await b.close(); }
});

test("real provider: missing refresh token and malformed token response cannot produce a usable session", async () => {
  const p = await provider();
  try {
    const first = await p.client().exchangeCode("code", "verifier", NONCE);
    await assert.rejects(p.client().refresh({ ...first, refreshToken: null }));
    for (const override of [{ token_type: "MAC" }, { access_token: "opaque-token" }, { refresh_token: "" }, { id_token: null }]) {
      p.set({ override }); await assert.rejects(p.client().exchangeCode("code", "verifier", NONCE));
    }
  } finally { await p.close(); }
});

test("real provider: refresh rejects changed subject/sid and only invalid_grant is classified as refusal", async () => {
  const p = await provider();
  try {
    const first = await p.client().exchangeCode("code", "verifier", NONCE);
    for (const change of [{ sub: "other" }, { sid: "other" }]) {
      p.set({ accessChange: change }); await assert.rejects(p.client().refresh(first));
    }
    for (const [status, code] of [[400, "invalid_grant"], [401, "invalid_response"], [429, "unavailable"], [503, "unavailable"]]) {
      p.set({ status: Number(status) });
      await assert.rejects(p.client().refresh(first), error => {
        assert.equal((error as { code: string }).code, code);
        assert.doesNotMatch(String(error), /upstream-private-detail|fixture-secret|refresh-rotated/); return true;
      });
    }
  } finally { await p.close(); }
});

test("real provider: standard prepared login and silent login keep registered callback and no duplicate preparation", async () => {
  const p = await provider();
  try {
    const input = { state: "s".repeat(43), nonce: NONCE, challenge: "c".repeat(43) };
    const start = await p.client().startAuthorization(input);
    assert.equal(start.callbackTtlSeconds, 900); assert.match(start.authorizationUrl, /request_id=prepared/);
    const prepared = new URLSearchParams(p.received.find(r => r.path === "/oidc/authorize/prepare")!.body);
    assert.equal(prepared.get("redirect_uri"), p.cfg.redirectUri); assert.equal(prepared.get("scope"), p.cfg.scopes);
    assert.equal(prepared.get("code_challenge_method"), "S256"); assert.equal(prepared.get("state"), input.state);
    const silent = await p.client().startAuthorization({ ...input, prompt: "none" });
    assert.equal(new URL(silent.authorizationUrl).searchParams.get("prompt"), "none");
    assert.equal(p.received.filter(r => r.path === "/oidc/authorize/prepare").length, 1);
    const forced = new URL(await p.client().authorize({ ...input, prompt: "login" }));
    assert.equal(forced.searchParams.get("prompt"), "login");
    const logout = new URL(await p.client().logout(input.state));
    assert.equal(logout.searchParams.get("post_logout_redirect_uri"), p.cfg.postLogoutRedirectUri);
  } finally { await p.close(); }
});

test("real provider: metadata cache expires, failed/invalid/oversized results recover without retained failure", async () => {
  const p = await provider();
  try {
    const input = { state: "s".repeat(43), nonce: NONCE, challenge: "c".repeat(43) };
    for (const fail of ["failDiscovery", "invalidDiscovery", "oversizedDiscovery", "invalidEndpoint"] as const) {
      p.advance(61000); p.set({ [fail]: true }); await assert.rejects(p.client().authorize(input));
      p.set({ [fail]: false }); await p.client().authorize(input);
    }
    assert.equal(p.received.filter(r => r.path === "/.well-known/openid-configuration").length, 8);
  } finally { await p.close(); }
});

test("real provider: concurrent discovery shares one fetch and configuration changes dispose previous runtime", async () => {
  const p = await provider();
  try {
    const client = p.client(), input = { state: "s".repeat(43), nonce: NONCE, challenge: "c".repeat(43) };
    await Promise.all(Array.from({ length: 8 }, () => client.authorize(input)));
    assert.equal(p.received.filter(r => r.path === "/.well-known/openid-configuration").length, 1);
    p.changeRegistration({ clientSecret: "fixture-secret-rotated" });
    await assert.rejects(client.authorize(input));
    assert.throws(() => p.host.forConfig(p.cfg), /registration changed/);
    const next = p.client(); assert.notEqual(next, client);
    await next.authorize(input);
    p.host.dispose(); await assert.rejects(next.authorize(input));
    for (const change of [{ issuer: "https://other.example" }, { clientId: "other-client" }, { cookieName: "other_cookie" }, { redirectUri: "https://other.example/callback" }]) {
      assert.notEqual(identityBinding(p.cfg), identityBinding({ ...p.cfg, ...change }));
    }
  } finally { await p.close(); }
});

test("real provider: production bridge maps verified FW sessions into existing RP fields without a second verification request", async () => {
  const p = await provider();
  const variables = { OIDC_ISSUER: p.cfg.issuer, OIDC_CLIENT_ID: p.cfg.clientId, OIDC_CLIENT_SECRET: p.cfg.clientSecret,
    OIDC_REDIRECT_URI: p.cfg.redirectUri, OIDC_POST_LOGOUT_REDIRECT_URI: p.cfg.postLogoutRedirectUri,
    NEXT_PUBLIC_APP_URL: p.cfg.appOrigin, OIDC_RP_ENABLED: "on", RP_SESSION_COOKIE_NAME: p.cfg.cookieName, RP_SESSION_TTL: "3600", OIDC_SCOPES: p.cfg.scopes };
  const previous = Object.fromEntries(Object.keys(variables).map(key => [key, process.env[key]]));
  Object.assign(process.env, variables);
  try {
    const { getOidcConfig } = await import("../../auth/lib/config");
    const { exchangeSession, refreshSession, verifyToken, startAuthorization } = await import("../../auth/lib/oidc");
    const cfg = getOidcConfig();
    const first = await exchangeSession(cfg, "code", "verifier", NONCE);
    assert.equal(first.sub, SUBJECT); assert.equal(first.claims?.active_workspace, "workspace-a");
    assert.equal(first.nextCheckAt, first.accessExpiresAt);
    p.set({ scopes: true, omitId: true });
    const next = await refreshSession(cfg, { ...first, contextCheckedAt: 42 });
    assert.equal(next.claims?.active_workspace, "workspace-b"); assert.equal(next.contextCheckedAt, 42);
    assert.equal((await verifyToken(next.accessToken, cfg)).sub, SUBJECT);
    assert.equal((await startAuthorization(cfg, { state: "s".repeat(43), nonce: NONCE, challenge: "c".repeat(43), prompt: "none" })).callbackTtlSeconds, 600);
    assert.equal(p.received.filter(r => r.path === "/oidc/token").length, 2);
    assert.equal(p.received.filter(r => r.path === "/oidc/jwks").length, 1);
  } finally {
    for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await p.close();
  }
});

test("real provider: concurrent token responses retain their own expiry deadline", async () => {
  const p = await provider();
  try {
    p.onToken(async form => ({ expires_in: form.get("code") === "short" ? 60 : 180 }));
    const before = Date.now() / 1000;
    const [short, long] = await Promise.all(["short", "long"].map(code => p.client().exchangeCode(code, "verifier", NONCE)));
    assert.ok(Math.abs(short.accessExpiresAt - before - 60) < 2);
    assert.ok(Math.abs(long.accessExpiresAt - before - 180) < 2);
    assert.equal(p.received.filter(r => r.path === "/oidc/token").length, 2);
  } finally { await p.close(); }
});

test("real provider: changing registration while a response is pending rejects the stale operation", async () => {
  const p = await provider();
  const arrived = Promise.withResolvers<void>(), release = Promise.withResolvers<void>();
  try {
    p.onToken(async () => { arrived.resolve(); await release.promise; return {}; });
    const pending = p.client().exchangeCode("code", "verifier", NONCE);
    const rejected = assert.rejects(pending);
    await arrived.promise;
    p.changeRegistration({ clientSecret: "rotated-while-pending" });
    release.resolve();
    await rejected;
    p.onToken(undefined);
    assert.equal((await p.client().exchangeCode("new", "verifier", NONCE)).subject, SUBJECT);
  } finally { release.resolve(); await p.close(); }
});

test("real provider: rotating public keys and an unavailable key endpoint recover through the official key cache", async () => {
  const p = await provider();
  try {
    await p.client().exchangeCode("first", "verifier", NONCE);
    await p.rotateKeys();
    // The official resolver has a one-second unknown-key cooldown.
    await new Promise(resolve => setTimeout(resolve, 1100));
    p.setJwksStatus(503);
    await assert.rejects(p.client().exchangeCode("unavailable", "verifier", NONCE));
    p.setJwksStatus(200);
    assert.equal((await p.client().exchangeCode("recovered", "verifier", NONCE)).subject, SUBJECT);
    assert.equal(p.received.filter(r => r.path === "/oidc/jwks").length, 3);
  } finally { await p.close(); }
});

test("real provider: a custom configured scope cannot silently expand to the FW customer scope set", async () => {
  const p = await provider();
  try {
    const input = { state: "s".repeat(43), nonce: NONCE, challenge: "c".repeat(43) };
    p.changeRegistration({ scopes: "openid" });
    await assert.rejects(p.client().startAuthorization(input), /Unsupported identity scopes/);
    await assert.rejects(p.client().authorize(input), /Unsupported identity scopes/);
    assert.equal(p.received.length, 0);
    p.changeRegistration({ scopes: "phone email profile openid" });
    await p.client().startAuthorization(input);
    assert.equal(p.received.filter(r => r.path === "/oidc/authorize/prepare").length, 1);
  } finally { await p.close(); }
});

test("real Redis and provider: official exchange preserves the single RP lifecycle and fences a changed workspace", { skip: !process.env.AUTH_TEST_REDIS_URL }, async () => {
  const p = await provider(`yucer-fw-${randomUUID()}`);
  const variables = { REDIS_URL: process.env.AUTH_TEST_REDIS_URL!, OIDC_ISSUER: p.cfg.issuer,
    OIDC_CLIENT_ID: p.cfg.clientId, OIDC_CLIENT_SECRET: p.cfg.clientSecret, OIDC_REDIRECT_URI: p.cfg.redirectUri,
    OIDC_POST_LOGOUT_REDIRECT_URI: p.cfg.postLogoutRedirectUri, NEXT_PUBLIC_APP_URL: p.cfg.appOrigin,
    OIDC_RP_ENABLED: "on", RP_SESSION_COOKIE_NAME: p.cfg.cookieName, RP_SESSION_TTL: "3600", OIDC_SCOPES: p.cfg.scopes,
    ACCOUNTS_SESSION_STATUS_URL: p.cfg.issuer + "/oidc/session/status" };
  const previous = Object.fromEntries(Object.keys(variables).map(key => [key, process.env[key]]));
  Object.assign(process.env, variables);
  const store = await import("../../auth/lib/session-store");
  try {
    const { getOidcConfig } = await import("../../auth/lib/config");
    const { exchangeSession } = await import("../../auth/lib/oidc");
    const { getAuthSession } = await import("../../auth/lib/session");
    const { resolveLoginState, accessTokenFor } = await import("../../auth/lib/login-state");
    const cfg = getOidcConfig(), rp = randomUUID(), state = randomUUID();
    await store.putAuthState(cfg.clientId, state, { verifier: "verifier", nonce: NONCE, returnTo: "/account" }, 900);
    assert.equal((await store.takeAuthState(cfg.clientId, state))?.returnTo, "/account");
    assert.equal(await store.takeAuthState(cfg.clientId, state), null, "callback state is single-use");
    const first = await exchangeSession(cfg, "code", "verifier", NONCE);
    assert.equal(await store.putSession(cfg.clientId, rp, first, 60), true);
    const oldView = await getAuthSession(cfg, rp, { activity: false, forceCheck: true });
    assert.equal(oldView?.user.activeWorkspace, "workspace-a");
    assert.equal(p.received.filter(r => r.path === "/oidc/token").length, 1, "passive session reads never rotate a fresh token");
    assert.equal(JSON.parse(p.received.find(r => r.path === "/oidc/session/status")!.body).active, false);

    const forceStatusDue = async () => {
      const stored = (await store.getSession(cfg.clientId, rp))!;
      const lease = (await store.acquireCheckLock(cfg.clientId, rp, 20))!;
      assert.equal(await store.updateSession(cfg.clientId, rp, stored, { ...stored, checkedAt: 0, nextCheckAt: 0 }, 60, lease), true);
      await store.releaseCheckLock(cfg.clientId, rp, lease);
    };
    const invalidated: string[] = [];
    p.set({ scopes: true, omitId: true });
    await forceStatusDue();
    const deps = { resolve: resolveLoginState, token: accessTokenFor, invalidate: (workspace: string) => { invalidated.push(workspace); } };
    const views = await Promise.all(Array.from({ length: 3 }, () => getAuthSession(cfg, rp,
      { activity: true, forceCheck: true, syncContext: true }, deps)));
    assert.ok(views.every(view => view?.user.activeWorkspace === "workspace-b"));
    assert.equal(p.received.filter(r => r.path === "/oidc/token").length, 2, "concurrent foreground requests share the existing Redis lease");
    assert.ok(p.received.some(r => r.path === "/oidc/session/status" && JSON.parse(r.body).active === true));
    assert.ok(invalidated.includes("workspace-a") && invalidated.includes("workspace-b"));
    await assert.rejects(oldView!.accessToken(), "the old request cannot borrow a new workspace's token");
    assert.equal((await store.getSession(cfg.clientId, rp))?.claims?.active_workspace, "workspace-b");

    p.set({ status: 503 });
    // Mark the status check due without altering credentials or creating another RP.
    await forceStatusDue();
    await assert.rejects(getAuthSession(cfg, rp, { activity: false, forceCheck: true }));
    assert.ok(await store.getSession(cfg.clientId, rp), "an unavailable status retains recovery data without granting access");
    p.set({ status: 200 });
    assert.equal((await getAuthSession(cfg, rp, { activity: false, forceCheck: true }))?.user.activeWorkspace, "workspace-b");
    await store.revokeSid(cfg.clientId, SID, 60);
    assert.equal(await getAuthSession(cfg, rp), null);
    assert.equal(await store.putSession(cfg.clientId, "late-callback", first, 60), false);
  } finally {
    const { default: Redis } = await import("ioredis");
    const redis = new Redis(variables.REDIS_URL);
    try {
      let cursor = "0";
      do {
        const page = await redis.scan(cursor, "MATCH", `vx:rp:${p.cfg.clientId}:*`, "COUNT", 100);
        cursor = page[0]; if (page[1].length) await redis.del(...page[1]);
      } while (cursor !== "0");
    } finally { await redis.quit(); await store.closeSessionStore(); }
    for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await p.close();
  }
});
