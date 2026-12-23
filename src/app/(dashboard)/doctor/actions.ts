"use server";

import { revalidatePath } from "next/cache";
import {
  bookAppointment,
  cancelAppointment,
  checkInAppointment,
  completeConsultation,
  scheduleFollowUp,
  startConsultation,
} from "@/modules/clinical/appointments/service";
import {
  appointmentIdSchema,
  bookAppointmentSchema,
  cancelAppointmentSchema,
  scheduleFollowUpSchema,
} from "@/modules/clinical/appointments/schemas";
import { recordVitalsAndScores } from "@/modules/clinical/scores/service";
import { recordVitalsSchema } from "@/modules/clinical/scores/schemas";
import {
  orderLabTest,
  orderLabTestSchema,
} from "@/modules/diagnostics/service";
import { issuePrescription, issuePrescriptionSchema } from "@/modules/pharmacy/service";
import { registerPatient, registerPatientSchema } from "@/modules/core/patients/service";
import { requireDoctor, requireRole } from "@/modules/security/guards";
import { AppError } from "@/modules/shared/errors";
import { StaffRole } from "@/generated/prisma/client";
import { entityIdSchema } from "@/modules/shared/id";
import { z } from "zod";
import type { ActionResult } from "@/app/(dashboard)/reception/actions";

function actionError(err: unknown): { ok: false; error: string } {
  if (err instanceof Error && err.message) return { ok: false, error: err.message };
  return { ok: false, error: "Something went wrong. Please try again." };
}

function doctorIdFromSession(session: { employeeId?: string }) {
  if (!session.employeeId) throw new AppError("No employee linked", "NO_EMPLOYEE");
  return session.employeeId;
}

export async function checkInAction(appointmentId: string) {
  const session = await requireDoctor();
  const id = appointmentIdSchema.parse(appointmentId);
  await checkInAppointment(id, doctorIdFromSession(session));
  revalidatePath("/doctor/current-appointments");
}

export async function startConsultationAction(appointmentId: string) {
  const session = await requireDoctor();
  const id = appointmentIdSchema.parse(appointmentId);
  await startConsultation(id, doctorIdFromSession(session));
  revalidatePath("/doctor/current-appointments");
}

export async function completeConsultationAction(appointmentId: string) {
  const session = await requireDoctor();
  const id = appointmentIdSchema.parse(appointmentId);
  await completeConsultation(id, doctorIdFromSession(session));
  revalidatePath("/doctor/current-appointments");
  revalidatePath("/doctor/my-appointments");
}

/** Doctor cancels one of their own appointments with a reason. */
export async function cancelAppointmentAction(
  appointmentId: string,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const session = await requireDoctor();
    const id = appointmentIdSchema.parse(appointmentId);
    const { reason } = cancelAppointmentSchema.parse({
      reason: formData.get("reason"),
    });
    await cancelAppointment(
      id,
      { employeeId: doctorIdFromSession(session), role: StaffRole.DOCTOR },
      reason,
    );
    revalidatePath("/doctor/my-appointments");
    revalidatePath("/doctor/current-appointments");
    revalidatePath("/reception");
    return { ok: true, data: undefined };
  } catch (err) {
    return actionError(err);
  }
}

export async function scheduleFollowUpAction(
  appointmentId: string,
  formData: FormData,
) {
  const session = await requireDoctor();
  const id = appointmentIdSchema.parse(appointmentId);
  const parsed = scheduleFollowUpSchema.parse({
    followUpAt: formData.get("followUpAt"),
    reason: formData.get("reason") || undefined,
    reminderLeadDays: formData.get("reminderLeadDays") ?? 1,
  });

  await scheduleFollowUp(id, doctorIdFromSession(session), parsed);
  revalidatePath("/doctor/follow-ups");
  revalidatePath(`/doctor/consultation/${id}`);
}

export async function recordVitalsAction(patientId: string, formData: FormData) {
  const session = await requireDoctor();
  const pid = entityIdSchema.parse(patientId);
  const parsed = recordVitalsSchema.parse({
    respiratoryRate: formData.get("respiratoryRate"),
    spo2: formData.get("spo2"),
    supplementalO2: formData.get("supplementalO2") === "on",
    temperature: formData.get("temperature"),
    systolicBp: formData.get("systolicBp"),
    heartRate: formData.get("heartRate"),
    consciousness: formData.get("consciousness") || undefined,
    gcsEye: formData.get("gcsEye"),
    gcsVerbal: formData.get("gcsVerbal"),
    gcsMotor: formData.get("gcsMotor"),
    pao2FiO2: formData.get("pao2FiO2"),
    platelets: formData.get("platelets"),
    bilirubin: formData.get("bilirubin"),
    mapScore: formData.get("mapScore"),
    gcsSofa: formData.get("gcsSofa"),
    creatinine: formData.get("creatinine"),
    urineOutput: formData.get("urineOutput"),
    vasopressors: formData.get("vasopressors") === "on",
  });

  await recordVitalsAndScores(pid, doctorIdFromSession(session), parsed);
  revalidatePath(`/doctor/patients/${pid}/clinical-scores`);
  revalidatePath(`/doctor/consultation`);
}

/** Issues a persisted prescription from the consultation screen. */
export async function issuePrescriptionAction(
  appointmentId: string,
  patientId: string,
  formData: FormData,
) {
  const session = await requireDoctor();
  const parsed = issuePrescriptionSchema.parse({
    drugId: formData.get("drugId"),
    dosage: formData.get("dosage"),
    frequency: formData.get("frequency"),
    durationDays: formData.get("durationDays"),
    instructions: formData.get("instructions") || undefined,
  });

  const prescription = await issuePrescription({
    patientId: entityIdSchema.parse(patientId),
    doctorId: doctorIdFromSession(session),
    appointmentId: appointmentIdSchema.parse(appointmentId),
    ...parsed,
  });
  revalidatePath(`/doctor/consultation/${appointmentId}`);
  revalidatePath(`/doctor/patients/${patientId}`);
  revalidatePath("/pharmacy");
  return prescription.id;
}

/** Orders a lab test from the consultation screen. */
export async function orderLabTestAction(
  appointmentId: string,
  patientId: string,
  formData: FormData,
) {
  const session = await requireDoctor();
  const parsed = orderLabTestSchema.parse({
    patientId: entityIdSchema.parse(patientId),
    testCode: formData.get("testCode"),
    notes: formData.get("notes") || undefined,
  });

  const order = await orderLabTest({
    ...parsed,
    appointmentId: appointmentIdSchema.parse(appointmentId),
    orderedById: doctorIdFromSession(session),
  });
  revalidatePath(`/doctor/consultation/${appointmentId}`);
  revalidatePath(`/doctor/patients/${patientId}`);
  revalidatePath("/diagnostics");
  return order.id;
}
