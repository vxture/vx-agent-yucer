import { createHash } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { createBoundOidcClient, createPinnedOidcNetwork, basicClientAuthorization, type OidcNetworkBinding } from "@vxturestudio/app-framework-server";
import type { OidcConfig } from "../../auth/lib/config";

/** Configuration and credentials belong to this server host, never to a UI snapshot. */
export interface IdentityHostPorts {
  readonly network?: OidcNetworkBinding;
  readonly now?: () => number;
}

export function identityBinding(cfg: OidcConfig): string {
  return createHash("sha256").update(JSON.stringify([
    "yucer:customer:oidc:v1", cfg.issuer, cfg.clientId, cfg.clientSecret,
    cfg.redirectUri, cfg.postLogoutRedirectUri, cfg.appOrigin, cfg.cookieName,
    cfg.sessionTtlSeconds, cfg.scopes, cfg.enabled, cfg.tokenUrl, cfg.jwksUrl,
    cfg.authorizeUrl, cfg.endSessionUrl,
  ])).digest("hex");
}

/** One bounded public discovery cache per immutable registration, not per user.
 * The official OIDC client validates the cached bytes on every operation. Tokens,
 * status, profile and authorization responses are never cached here.
 */
async function boundedText(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Identity response unavailable");
  let size = 0, body = "";
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 65536) throw new Error("Identity response unavailable");
      body += decoder.decode(part.value, { stream: true });
    }
    return body + decoder.decode();
  } finally { await reader.cancel().catch(() => {}); }
}

function registrationNetwork(cfg: OidcConfig, now: () => number): OidcNetworkBinding {
  const discovery = `${cfg.issuer}/.well-known/openid-configuration`;
  const pinned = createPinnedOidcNetwork([
    { publicUrl: discovery, networkUrl: discovery },
    { publicUrl: `${cfg.issuer}/oidc/token`, networkUrl: cfg.tokenUrl },
    { publicUrl: `${cfg.issuer}/oidc/jwks`, networkUrl: cfg.jwksUrl },
    { publicUrl: `${cfg.issuer}/oidc/userinfo`, networkUrl: `${cfg.issuer}/oidc/userinfo` },
    { publicUrl: `${cfg.issuer}/oidc/session/status`, networkUrl: `${cfg.issuer}/oidc/session/status` },
    { publicUrl: `${cfg.issuer}/oidc/authorize/prepare`, networkUrl: `${cfg.issuer}/oidc/authorize/prepare` },
    { publicUrl: `${cfg.issuer}/oidc/tenant-context/options`, networkUrl: `${cfg.issuer}/oidc/tenant-context/options` },
  ]);
  let saved: { body: string; until: number } | undefined;
  let pending: Promise<string> | undefined;
  return {
    keys: pinned.keys,
    async request(url, init) {
      if (url !== discovery || init.method && init.method !== "GET") return pinned.request(url, init);
      if (saved && saved.until > now()) return new Response(saved.body, { headers: { "content-type": "application/json" } });
      pending ??= (async () => {
        const response = await pinned.request(url, init);
        if (!response.ok) throw new Error("Identity discovery unavailable");
        const body = await boundedText(response);
        // Cache only the selected registration's endpoint directory. A bad
        // response must not survive the provider's recovery for this TTL.
        const metadata = JSON.parse(body);
        const endpoints = { authorization_endpoint: cfg.authorizeUrl, token_endpoint: `${cfg.issuer}/oidc/token`,
          jwks_uri: `${cfg.issuer}/oidc/jwks`, userinfo_endpoint: `${cfg.issuer}/oidc/userinfo`, end_session_endpoint: cfg.endSessionUrl };
        if (metadata?.issuer !== cfg.issuer || !Array.isArray(metadata.id_token_signing_alg_values_supported)
          || !metadata.id_token_signing_alg_values_supported.includes("RS256")
          || Object.entries(endpoints).some(([field, value]) => metadata[field] !== value)
          || metadata.vxture_login_start_endpoint !== undefined && metadata.vxture_login_start_endpoint !== `${cfg.issuer}/oidc/authorize/prepare`) throw new Error("Identity discovery unavailable");
        saved = { body, until: now() + 60000 };
        return body;
      })().finally(() => { pending = undefined; });
      return new Response(await pending, { headers: { "content-type": "application/json" } });
    },
  };
}

/** The selected registration has one FW protocol runtime and no legacy fallback.
 * Host generation changes revoke in-flight operations before their result escapes.
 * Yucer retains its existing Redis lease/schedule as the sole session write owner.
 */
export function createIdentityHost(readConfig: () => OidcConfig, ports: IdentityHostPorts = {}) {
  const expiry = new AsyncLocalStorage<{ deadline?: number }>();
  let held: { namespace: string; client: ReturnType<typeof createBoundOidcClient> } | undefined;
  return Object.freeze({
    forConfig(expected: OidcConfig) {
      const namespace = identityBinding(expected);
      if (identityBinding(readConfig()) !== namespace) throw new Error("Identity registration changed");
      if (held?.namespace !== namespace) {
        held?.client.dispose();
        const now = ports.now ?? Date.now;
        const transport = ports.network ?? registrationNetwork(expected, now);
        const network: OidcNetworkBinding = {
          keys: transport.keys,
          async request(url, init) {
            const response = await transport.request(url, init);
            const frame = expiry.getStore();
            if (url !== `${expected.issuer}/oidc/token` || !frame || !response.ok) return response;
            const body = await boundedText(response);
            const seconds = Number(JSON.parse(body).expires_in);
            frame.deadline = now() / 1000 + (Number.isFinite(seconds) && seconds > 0 ? seconds : 300);
            return new Response(body, { status: response.status, headers: response.headers });
          },
        };
        const current = (value: string) => Promise.resolve(value === namespace && identityBinding(readConfig()) === namespace);
        const client = createBoundOidcClient(namespace, "customer", {
          current,
          async binding() {
            const cfg = readConfig();
            if (!await current(namespace)) throw new Error("Identity registration changed");
            return {
              namespace,
              registration: { issuer: cfg.issuer, clientId: cfg.clientId, productCode: "yucer", redirectUri: cfg.redirectUri, plane: "customer" as const },
              postLogoutRedirectUri: cfg.postLogoutRedirectUri,
              authorization() {
                const active = readConfig();
                if (identityBinding(active) !== namespace) throw new Error("Identity registration changed");
                return Promise.resolve(basicClientAuthorization(active.clientId, active.clientSecret));
              },
              network,
            };
          },
        });
        const capExpiry = <T extends { accessExpiresAt: number }>(operation: () => Promise<T>) => expiry.run({}, async () => {
          const result = await operation();
          const deadline = expiry.getStore()?.deadline;
          if (deadline === undefined) throw new Error("Identity token response unavailable");
          return Object.freeze({ ...result, accessExpiresAt: Math.min(result.accessExpiresAt, deadline) });
        });
        // FW customer registrations request this standard scope set. Refuse a
        // custom login configuration rather than silently requesting more data.
        const authorize = <T>(operation: () => Promise<T>) => {
          const scopes = new Set(expected.scopes.trim().split(/\s+/));
          if (scopes.size !== 4 || ["openid", "profile", "email", "phone"].some(scope => !scopes.has(scope))) return Promise.reject(new Error("Unsupported identity scopes"));
          return operation();
        };
        held = { namespace, client: Object.freeze({ ...client,
          exchangeCode: (...args: Parameters<typeof client.exchangeCode>) => capExpiry(() => client.exchangeCode(...args)),
          refresh: (...args: Parameters<typeof client.refresh>) => capExpiry(() => client.refresh(...args)),
          authorize: (...args: Parameters<typeof client.authorize>) => authorize(() => client.authorize(...args)),
          startAuthorization: (...args: Parameters<typeof client.startAuthorization>) => authorize(() => client.startAuthorization(...args)),
        }) };
      }
      return held.client;
    },
    dispose() { held?.client.dispose(); held = undefined; },
  });
}
