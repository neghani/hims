import { PrescriptionStatus, StaffRole } from "@/generated/prisma/client";
import { writeOutboxEvent } from "@/modules/events/outbox";
import { TOPICS } from "@/modules/events/topics";
import { AppError, ForbiddenError, NotFoundError } from "@/modules/shared/errors";
import { prisma } from "@/modules/shared/prisma";
import { z } from "zod";

export const issuePrescriptionSchema = z.object({
  drugId: z.string().min(1),
  dosage: z.string().trim().min(1).max(100),
  frequency: z.string().trim().min(1).max(100),
  durationDays: z.coerce.number().int().min(1).max(365),
  instructions: z.string().trim().max(500).optional(),
});

export type IssuePrescriptionInput = z.infer<typeof issuePrescriptionSchema>;

export async function searchDrugs(query?: string) {
  return prisma.drug.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { code: { contains: query, mode: "insensitive" } },
          ],
        }
      : {},
    take: 20,
    orderBy: { name: "asc" },
  });
}

export async function issuePrescription(input: {
  patientId: string;
  doctorId: string;
  appointmentId?: string;
} & IssuePrescriptionInput) {
  const drug = await prisma.drug.findUnique({ where: { id: input.drugId } });
  if (!drug) throw new NotFoundError("Drug not found");

  return prisma.$transaction(async (tx) => {
    const prescription = await tx.prescription.create({
      data: {
        patientId: input.patientId,
        doctorId: input.doctorId,
        appointmentId: input.appointmentId,
        drugId: input.drugId,
        dosage: input.dosage,
        frequency: input.frequency,
        durationDays: input.durationDays,
        instructions: input.instructions,
        status: PrescriptionStatus.ISSUED,
      },
      include: { drug: true, patient: true, doctor: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.pharmacy,
      partitionKey: input.patientId,
      eventType: "PrescriptionIssued",
      payload: {
        prescriptionId: prescription.id,
        patientId: input.patientId,
        doctorId: input.doctorId,
        drugId: input.drugId,
        dosage: input.dosage,
        frequency: input.frequency,
        durationDays: input.durationDays,
        appointmentId: input.appointmentId,
        instructions: input.instructions,
      },
    });

    return prescription;
  });
}

export async function listPrescriptionsForPatient(patientId: string) {
  return prisma.prescription.findMany({
    where: { patientId },
    include: { drug: true, doctor: true },
    orderBy: { issuedAt: "desc" },
    take: 100,
  });
}

export async function listPrescriptionsForVisit(appointmentId: string) {
  return prisma.prescription.findMany({
    where: { appointmentId },
    include: { drug: true, doctor: true },
    orderBy: { issuedAt: "desc" },
  });
}

export async function listPendingPrescriptions() {
  return prisma.prescription.findMany({
    where: { status: PrescriptionStatus.ISSUED },
    include: { drug: true, patient: true, doctor: true },
    orderBy: { issuedAt: "asc" },
    take: 200,
  });
}

/** PHARMACIST marks an ISSUED prescription as dispensed. */
export async function dispensePrescription(
  prescriptionId: string,
  pharmacistId: string,
) {
  const pharmacist = await prisma.employee.findUnique({
    where: { id: pharmacistId },
  });
  if (!pharmacist) throw new NotFoundError("Employee not found");
  if (pharmacist.role !== StaffRole.PHARMACIST) {
    throw new ForbiddenError("Only a pharmacist can dispense prescriptions");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.prescription.findUnique({
      where: { id: prescriptionId },
    });
    if (!existing) throw new NotFoundError("Prescription not found");
    if (existing.status !== PrescriptionStatus.ISSUED) {
      throw new AppError(
        "Only issued prescriptions can be dispensed",
        "INVALID_STATE",
      );
    }

    const updated = await tx.prescription.update({
      where: { id: prescriptionId },
      data: {
        status: PrescriptionStatus.DISPENSED,
        dispensedAt: new Date(),
        dispensedById: pharmacistId,
      },
      include: { drug: true, patient: true, doctor: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.pharmacy,
      partitionKey: updated.patientId,
      eventType: "PrescriptionDispensed",
      payload: {
        prescriptionId: updated.id,
        patientId: updated.patientId,
        drugId: updated.drugId,
        dispensedById: pharmacistId,
      },
    });

    return updated;
  });
}
