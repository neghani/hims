/**
 * Public issuer (browser redirects, JWT `iss` validation) vs internal issuer (server-side
 * fetch from Docker — `localhost` inside the app container is not Keycloak).
 */
export function resolveKeycloakOidcEndpoints() {
  const issuer =
    process.env.AUTH_KEYCLOAK_ISSUER ?? "http://localhost:8080/realms/hims";
  const issuerInternal =
    process.env.AUTH_KEYCLOAK_ISSUER_INTERNAL ?? issuer;

  const path = (base: string, suffix: string) =>
    `${base.replace(/\/$/, "")}${suffix}`;

  return {
    /** JWT issuer claim and browser-facing authorize URL base */
    issuer,
    authorization: path(issuer, "/protocol/openid-connect/auth"),
    /** Browser-facing RP-initiated logout (end session) */
    endSession: path(issuer, "/protocol/openid-connect/logout"),
    /** Server-only: discovery, token, userinfo, JWKS */
    wellKnown: path(issuerInternal, "/.well-known/openid-configuration"),
    token: path(issuerInternal, "/protocol/openid-connect/token"),
    userinfo: path(issuerInternal, "/protocol/openid-connect/userinfo"),
    jwks: path(issuerInternal, "/protocol/openid-connect/certs"),
  };
}

function appBaseUrl() {
  return (process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/**
 * Keycloak RP-initiated logout URL.
 *
 * With an ID token hint Keycloak terminates the browser SSO session and
 * 302s to `post_logout_redirect_uri`. Without a hint (sessions issued
 * before ID-token storage) `client_id` is used instead, which renders
 * Keycloak's logout confirmation page when an SSO session is active —
 * not a silent termination — so the hint path is the only seamless one
 * and is always available for sessions issued by this app.
 *
 * The post-logout URI must be registered on the client
 * (`post.logout.redirect.uris`); the Keycloak bootstrap ensures
 * `<AUTH_URL>/login` is present.
 */
export function buildKeycloakLogoutUrl(
  idToken: string | null | undefined,
): string {
  const { endSession } = resolveKeycloakOidcEndpoints();
  const params = new URLSearchParams({
    post_logout_redirect_uri: `${appBaseUrl()}/login`,
  });
  if (idToken) {
    params.set("id_token_hint", idToken);
  } else {
    params.set("client_id", process.env.AUTH_KEYCLOAK_ID ?? "hims-app");
  }
  return `${endSession}?${params.toString()}`;
}