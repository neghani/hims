import { AdmissionStatus } from "@/generated/prisma/client";
import { writeOutboxEvent } from "@/modules/events/outbox";
import { TOPICS } from "@/modules/events/topics";
import { NotFoundError, AppError } from "@/modules/shared/errors";
import { prisma } from "@/modules/shared/prisma";

export async function listAdmittedPatientsForDoctor(doctorId: string) {
  return prisma.admission.findMany({
    where: {
      attendingDoctorId: doctorId,
      status: AdmissionStatus.ADMITTED,
    },
    include: {
      patient: true,
      ward: true,
      bed: true,
    },
    orderBy: { admittedAt: "desc" },
  });
}

export async function admitPatient(input: {
  patientId: string;
  attendingDoctorId: string;
  wardId: string;
  bedId: string;
  treatmentPlan?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const admission = await tx.admission.create({
      data: {
        patientId: input.patientId,
        attendingDoctorId: input.attendingDoctorId,
        wardId: input.wardId,
        bedId: input.bedId,
        treatmentPlan: input.treatmentPlan,
        status: AdmissionStatus.ADMITTED,
      },
      include: { patient: true, ward: true, bed: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.admission,
      partitionKey: admission.patientId,
      eventType: "PatientAdmitted",
      payload: {
        admissionId: admission.id,
        patientId: admission.patientId,
        attendingDoctorId: admission.attendingDoctorId,
        wardId: admission.wardId,
        bedId: admission.bedId,
        status: admission.status,
      },
    });

    return admission;
  });
}

export async function dischargePatient(admissionId: string, doctorId: string) {
  const admission = await prisma.admission.findFirst({
    where: { id: admissionId, attendingDoctorId: doctorId },
  });
  if (!admission) throw new NotFoundError("Admission not found");
  if (admission.status !== AdmissionStatus.ADMITTED) {
    throw new AppError("Patient is not currently admitted", "INVALID_STATE");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.admission.update({
      where: { id: admissionId },
      data: {
        status: AdmissionStatus.DISCHARGED,
        dischargedAt: new Date(),
      },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.admission,
      partitionKey: updated.patientId,
      eventType: "PatientDischarged",
      payload: {
        admissionId: updated.id,
        patientId: updated.patientId,
        attendingDoctorId: updated.attendingDoctorId,
        status: updated.status,
      },
    });

    return updated;
  });
}