import { StaffRole } from "@/generated/prisma/client";
import { prisma } from "@/modules/shared/prisma";
import type { AppRole } from "@/auth";

function toStaffRole(role: AppRole): StaffRole {
  return role as StaffRole;
}

export async function syncEmployeeFromOidc(input: {
  sub: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: AppRole[];
}): Promise<string> {
  const primaryRole = input.roles[0] ?? "NURSE";
  const existing = await prisma.employee.findFirst({
    where: {
      OR: [{ keycloakSub: input.sub }, { email: input.email }],
    },
  });

  if (existing) {
    const updated = await prisma.employee.update({
      where: { id: existing.id },
      data: {
        keycloakSub: input.sub,
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        role: toStaffRole(primaryRole),
      },
    });
    return updated.id;
  }

  const created = await prisma.employee.create({
    data: {
      keycloakSub: input.sub,
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      role: toStaffRole(primaryRole),
    },
  });
  return created.id;
}