import { NotFoundError } from "@/modules/shared/errors";
import { prisma } from "@/modules/shared/prisma";
import { StaffRole } from "@/generated/prisma/client";

export async function getEmployeeById(employeeId: string) {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { department: { include: { hospital: true } } },
  });
  if (!employee) throw new NotFoundError("Employee not found");
  return employee;
}

export async function getEmployeeByEmail(email: string) {
  return prisma.employee.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    include: { department: { include: { hospital: true } } },
  });
}

/** Active doctors for the Front Desk booking form. */
export async function listDoctors() {
  return prisma.employee.findMany({
    where: { role: StaffRole.DOCTOR },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      qualification: true,
      department: { select: { name: true } },
    },
  });
}