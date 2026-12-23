export type AppRole =
  | "DOCTOR"
  | "NURSE"
  | "ADMIN"
  | "RECEPTIONIST"
  | "PHARMACIST"
  | "LAB_TECH";

const APP_ROLES: AppRole[] = [
  "DOCTOR",
  "NURSE",
  "ADMIN",
  "RECEPTIONIST",
  "PHARMACIST",
  "LAB_TECH",
];

const APP_ROLE_SET = new Set<string>(APP_ROLES);

/** Local seed users when Keycloak does not embed realm_access in userinfo (common in dev). */
const DEMO_ROLE_BY_EMAIL: Record<string, AppRole> = {
  "doctor@hims.local": "DOCTOR",
  "nurse@hims.local": "NURSE",
  "admin@hims.local": "ADMIN",
  "reception@hims.local": "RECEPTIONIST",
  "pharmacist@hims.local": "PHARMACIST",
  "labtech@hims.local": "LAB_TECH",
};

export function decodeJwtPayload(
  jwt: string,
): Record<string, unknown> | null {
  try {
    const part = jwt.split(".")[1];
    if (!part) return null;
    const json = Buffer.from(part, "base64url").toString("utf8");
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizeRoleName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().toUpperCase();
  return APP_ROLE_SET.has(name) ? name : null;
}

function collectRoles(values: unknown, into: Set<string>) {
  if (!Array.isArray(values)) return;
  for (const value of values) {
    const role = normalizeRoleName(value);
    if (role) into.add(role);
  }
}

/**
 * Collect HIMS app roles from one claims object.
 *
 * Keycloak may deliver roles in any of these shapes depending on which
 * client-scope mappers are enabled:
 *  - `realm_access.roles`                (realm roles mapper)
 *  - `resource_access.<client>.roles`    (client roles mapper, any client)
 *  - `roles`                             (flat realm-role mapper claim)
 */
export function extractAppRoles(claims: Record<string, unknown>): AppRole[] {
  const found = new Set<string>();

  collectRoles(
    (claims.realm_access as { roles?: unknown } | undefined)?.roles,
    found,
  );

  const resourceAccess = claims.resource_access as
    | Record<string, { roles?: unknown } | undefined>
    | undefined;
  if (resourceAccess) {
    for (const entry of Object.values(resourceAccess)) {
      collectRoles(entry?.roles, found);
    }
  }

  collectRoles(claims.roles, found);
  collectRoles(claims.realm_roles, found);

  return APP_ROLES.filter((r) => found.has(r));
}

export function resolveAppRoles(input: {
  profile?: Record<string, unknown> | null;
  accessToken?: string | null;
  idToken?: string | null;
  email?: string | null;
}): AppRole[] {
  const sources: (Record<string, unknown> | null)[] = [
    input.profile ?? null,
    input.accessToken ? decodeJwtPayload(input.accessToken) : null,
    input.idToken ? decodeJwtPayload(input.idToken) : null,
  ];

  // Union across every source: no single token is authoritative. The id
  // token / userinfo only carry roles when the `roles` client-scope mappers
  // are configured for them; the access token carries them by default.
  const merged = new Set<string>();
  for (const claims of sources) {
    if (!claims) continue;
    for (const role of extractAppRoles(claims)) merged.add(role);
  }
  const roles = APP_ROLES.filter((r) => merged.has(r));
  if (roles.length > 0) return roles;

  if (process.env.AUTH_DEMO_ROLE_FALLBACK === "true") {
    const email = (input.email ?? "").toLowerCase();
    const demo = DEMO_ROLE_BY_EMAIL[email];
    if (demo) {
      console.warn(
        `[auth] AUTH_DEMO_ROLE_FALLBACK granted ${demo} to ${email} — no Keycloak role claim found. Assign the realm role in Keycloak instead.`,
      );
      return [demo];
    }
  }

  return [];
}