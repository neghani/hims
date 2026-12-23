import { NotFoundError } from "@/modules/shared/errors";
import { prisma } from "@/modules/shared/prisma";

export async function getHospitalById(hospitalId: string) {
  const hospital = await prisma.hospital.findUnique({ where: { id: hospitalId } });
  if (!hospital) throw new NotFoundError("Hospital not found");
  return hospital;
}