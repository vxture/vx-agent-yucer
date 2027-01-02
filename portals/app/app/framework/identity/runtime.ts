import { getOidcConfig, type OidcConfig } from "../../auth/lib/config";
import { createIdentityHost } from "./oidc-host";

const host = createIdentityHost(getOidcConfig);

/** Server-only, with the operation's expected configuration fenced by the host. */
export function productOidc(cfg: OidcConfig) { return host.forConfig(cfg); }
