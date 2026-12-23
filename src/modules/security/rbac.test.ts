import { describe, expect, it } from "vitest";
import {
  canAccessDoctorModule,
  canAccessPath,
  hasAnyAppRole,
  homePathForRoles,
  normalizeAppRoles,
  rolesRequiredForPath,
} from "./rbac";

describe("rbac", () => {
  it("rejects unknown role strings", () => {
    expect(normalizeAppRoles(["DOCTOR", "fake", ""])).toEqual(["DOCTOR"]);
    expect(normalizeAppRoles(["RECEPTIONIST", "nope"])).toEqual([
      "RECEPTIONIST",
    ]);
  });

  it("denies doctor module without DOCTOR but gives each role its own home", () => {
    expect(hasAnyAppRole(["NURSE"])).toBe(true);
    expect(canAccessDoctorModule(["NURSE"])).toBe(false);
    expect(homePathForRoles(["NURSE"])).toBe("/nurse");
    expect(homePathForRoles(["ADMIN"])).toBe("/admin");
    expect(homePathForRoles(["RECEPTIONIST"])).toBe("/reception");
    expect(homePathForRoles(["PHARMACIST"])).toBe("/pharmacy");
    expect(homePathForRoles(["LAB_TECH"])).toBe("/diagnostics");
    expect(homePathForRoles(["DOCTOR"])).toBe("/doctor/current-appointments");
  });

  it("prioritizes DOCTOR home for multi-role users", () => {
    expect(homePathForRoles(["NURSE", "DOCTOR"])).toBe(
      "/doctor/current-appointments",
    );
    expect(homePathForRoles([])).toBeNull();
  });

  it("empty roles have no access", () => {
    expect(hasAnyAppRole([])).toBe(false);
    expect(canAccessDoctorModule([])).toBe(false);
  });

  it("resolves required roles for module routes", () => {
    expect(rolesRequiredForPath("/reception")).toEqual(["RECEPTIONIST", "ADMIN"]);
    expect(rolesRequiredForPath("/pharmacy")).toEqual(["PHARMACIST"]);
    expect(rolesRequiredForPath("/diagnostics")).toEqual(["LAB_TECH"]);
    expect(rolesRequiredForPath("/doctor/my-appointments")).toEqual(["DOCTOR"]);
    expect(rolesRequiredForPath("/api/doctor/queue")).toEqual(["DOCTOR"]);
    expect(rolesRequiredForPath("/api/lab-results/r1/file")).toEqual([
      "DOCTOR",
      "LAB_TECH",
    ]);
    expect(rolesRequiredForPath("/login")).toBeNull();
    expect(rolesRequiredForPath("/")).toBeNull();
  });

  it("uses longest prefix match", () => {
    // No /api/doctor/queue-specific override exists; the /api/doctor rule wins
    expect(rolesRequiredForPath("/api/doctor/queue/deeper")).toEqual(["DOCTOR"]);
  });

  it("enforces module access per role", () => {
    expect(canAccessPath(["RECEPTIONIST"], "/reception")).toBe(true);
    expect(canAccessPath(["ADMIN"], "/reception")).toBe(true);
    expect(canAccessPath(["NURSE"], "/reception")).toBe(false);
    expect(canAccessPath(["DOCTOR"], "/reception")).toBe(false);
    expect(canAccessPath(["PHARMACIST"], "/pharmacy")).toBe(true);
    expect(canAccessPath(["PHARMACIST"], "/doctor")).toBe(false);
    expect(canAccessPath(["LAB_TECH"], "/api/lab-results/x/file")).toBe(true);
    expect(canAccessPath(["RECEPTIONIST"], "/api/lab-results/x/file")).toBe(
      false,
    );
  });
});
