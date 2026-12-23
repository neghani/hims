import { describe, expect, it } from "vitest";
import { extractAppRoles, resolveAppRoles } from "./keycloak-roles";

function jwt(payload: Record<string, unknown>) {
  return `x.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.y`;
}

describe("resolveAppRoles", () => {
  it("reads realm_access from access token JWT", () => {
    expect(
      resolveAppRoles({
        profile: {},
        accessToken: jwt({
          realm_access: { roles: ["DOCTOR", "default-roles-hims"] },
        }),
        email: "other@example.com",
      }),
    ).toEqual(["DOCTOR"]);
  });

  it("reads realm_access from userinfo profile when mappers include it", () => {
    expect(
      resolveAppRoles({
        profile: { realm_access: { roles: ["NURSE"] } },
        email: "other@example.com",
      }),
    ).toEqual(["NURSE"]);
  });

  it("merges roles across profile, access token and id token", () => {
    expect(
      resolveAppRoles({
        profile: { realm_access: { roles: ["NURSE"] } },
        accessToken: jwt({ realm_access: { roles: ["DOCTOR"] } }),
        email: "other@example.com",
      }),
    ).toEqual(["DOCTOR", "NURSE"]);
  });

  it("matches role names case-insensitively", () => {
    expect(
      resolveAppRoles({
        profile: {},
        accessToken: jwt({ realm_access: { roles: ["doctor"] } }),
        email: "other@example.com",
      }),
    ).toEqual(["DOCTOR"]);
  });

  it("falls back to demo email mapping when AUTH_DEMO_ROLE_FALLBACK=true", () => {
    process.env.AUTH_DEMO_ROLE_FALLBACK = "true";
    try {
      expect(
        resolveAppRoles({
          profile: {},
          email: "doctor@hims.local",
        }),
      ).toEqual(["DOCTOR"]);
    } finally {
      delete process.env.AUTH_DEMO_ROLE_FALLBACK;
    }
  });

  it("does not grant roles by email when demo fallback is off", () => {
    delete process.env.AUTH_DEMO_ROLE_FALLBACK;
    expect(
      resolveAppRoles({
        profile: {},
        email: "doctor@hims.local",
      }),
    ).toEqual([]);
  });
});

describe("extractAppRoles", () => {
  it("merges client and realm roles", () => {
    expect(
      extractAppRoles({
        realm_access: { roles: ["NURSE"] },
        resource_access: { "hims-app": { roles: ["DOCTOR"] } },
      }),
    ).toEqual(["DOCTOR", "NURSE"]);
  });

  it("reads client roles from any client in resource_access", () => {
    expect(
      extractAppRoles({
        resource_access: { "some-other-client": { roles: ["ADMIN"] } },
      }),
    ).toEqual(["ADMIN"]);
  });

  it("reads a flat roles claim", () => {
    expect(extractAppRoles({ roles: ["LAB_TECH"] })).toEqual(["LAB_TECH"]);
  });

  it("ignores built-in Keycloak roles", () => {
    expect(
      extractAppRoles({
        realm_access: {
          roles: ["default-roles-hims", "offline_access", "uma_authorization"],
        },
      }),
    ).toEqual([]);
  });
});