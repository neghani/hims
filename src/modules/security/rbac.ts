import type { AppRole } from "./keycloak-roles";

const APP_ROLE_SET = new Set<string>([
  "DOCTOR",
  "NURSE",
  "ADMIN",
  "RECEPTIONIST",
  "PHARMACIST",
  "LAB_TECH",
]);

/** Normalize JWT/session role claim — ignore unknown strings. */
export function normalizeAppRoles(raw: unknown): AppRole[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is AppRole => APP_ROLE_SET.has(String(r)));
}

export function hasAnyAppRole(roles: AppRole[]): boolean {
  return roles.length > 0;
}

export function hasAppRole(roles: AppRole[], role: AppRole): boolean {
  return roles.includes(role);
}

export function canAccessDoctorModule(roles: AppRole[]): boolean {
  return hasAppRole(roles, "DOCTOR");
}

/**
 * Route access control, keyed by path prefix. Both the middleware and the
 * tests consume this map, so the middleware never hard-codes a module.
 *
 * `/api/**` entries are enforced with JSON 401/403 responses; page routes
 * redirect to /unauthorized.
 */
export const ROUTE_ACCESS: Record<string, AppRole[]> = {
  "/api/doctor": ["DOCTOR"],
  "/api/lab-results": ["DOCTOR", "LAB_TECH"],
  "/doctor": ["DOCTOR"],
  "/reception": ["RECEPTIONIST", "ADMIN"],
  "/pharmacy": ["PHARMACIST"],
  "/diagnostics": ["LAB_TECH"],
  "/nurse": ["NURSE"],
  "/admin": ["ADMIN"],
};

/**
 * Longest-prefix match against ROUTE_ACCESS. Returns the required roles,
 * or null when the path is not behind a role gate.
 */
export function rolesRequiredForPath(pathname: string): AppRole[] | null {
  let best: { prefix: string; roles: AppRole[] } | null = null;
  for (const [prefix, roles] of Object.entries(ROUTE_ACCESS)) {
    if (
      (pathname === prefix || pathname.startsWith(`${prefix}/`)) &&
      (!best || prefix.length > best.prefix.length)
    ) {
      best = { prefix, roles };
    }
  }
  return best ? best.roles : null;
}

export function canAccessPath(roles: AppRole[], pathname: string): boolean {
  const required = rolesRequiredForPath(pathname);
  if (!required) return true;
  return required.some((r) => hasAppRole(roles, r));
}

/** Landing page per role, in priority order for multi-role users. */
const HOME_BY_ROLE: Record<AppRole, string> = {
  DOCTOR: "/doctor/current-appointments",
  NURSE: "/nurse",
  ADMIN: "/admin",
  RECEPTIONIST: "/reception",
  PHARMACIST: "/pharmacy",
  LAB_TECH: "/diagnostics",
};

const ROLE_PRIORITY: AppRole[] = [
  "DOCTOR",
  "NURSE",
  "ADMIN",
  "RECEPTIONIST",
  "PHARMACIST",
  "LAB_TECH",
];

export function homePathForRoles(roles: AppRole[]): string | null {
  for (const role of ROLE_PRIORITY) {
    if (roles.includes(role)) return HOME_BY_ROLE[role];
  }
  return null;
}
