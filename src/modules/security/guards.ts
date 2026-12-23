import { auth, type AppRole } from "@/auth";
import { ForbiddenError, UnauthorizedError } from "@/modules/shared/errors";
import { hasAnyAppRole, hasAppRole, normalizeAppRoles } from "./rbac";

/** Authenticated Keycloak user with at least one HIMS app role and linked employee. */
export async function requireStaffSession() {
  const session = await auth();
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  const roles = normalizeAppRoles(session.roles);
  if (!hasAnyAppRole(roles)) {
    throw new ForbiddenError("No application roles assigned");
  }
  if (!session.employeeId) {
    throw new ForbiddenError("No linked employee profile");
  }
  return { ...session, roles };
}

export async function requireSession() {
  return requireStaffSession();
}

export async function requireRole(...roles: AppRole[]) {
  const session = await requireStaffSession();
  const allowed = roles.some((r) => hasAppRole(session.roles, r));
  if (!allowed) {
    throw new ForbiddenError(`Requires one of: ${roles.join(", ")}`);
  }
  return session;
}

export async function requireDoctor() {
  return requireRole("DOCTOR");
}