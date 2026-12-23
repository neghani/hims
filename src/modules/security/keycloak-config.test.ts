import { afterEach, describe, expect, it, vi } from "vitest";
import { buildKeycloakLogoutUrl } from "./keycloak-config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("buildKeycloakLogoutUrl", () => {
  it("uses id_token_hint when an ID token is available", () => {
    vi.stubEnv("AUTH_URL", "http://localhost:3000");
    vi.stubEnv("AUTH_KEYCLOAK_ISSUER", "http://localhost:8080/realms/hims");

    const url = new URL(buildKeycloakLogoutUrl("some.id.token"));

    expect(url.origin + url.pathname).toBe(
      "http://localhost:8080/realms/hims/protocol/openid-connect/logout",
    );
    expect(url.searchParams.get("id_token_hint")).toBe("some.id.token");
    expect(url.searchParams.get("post_logout_redirect_uri")).toBe(
      "http://localhost:3000/login",
    );
    expect(url.searchParams.get("client_id")).toBeNull();
  });

  it("falls back to client_id without an ID token", () => {
    vi.stubEnv("AUTH_URL", "http://localhost:3000/");
    vi.stubEnv("AUTH_KEYCLOAK_ISSUER", "http://localhost:8080/realms/hims");
    vi.stubEnv("AUTH_KEYCLOAK_ID", "hims-app");

    const url = new URL(buildKeycloakLogoutUrl(undefined));

    expect(url.searchParams.get("client_id")).toBe("hims-app");
    expect(url.searchParams.get("id_token_hint")).toBeNull();
    expect(url.searchParams.get("post_logout_redirect_uri")).toBe(
      "http://localhost:3000/login",
    );
  });
});