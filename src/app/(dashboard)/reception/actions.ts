"use server";

import { revalidatePath } from "next/cache";
import {
  bookAppointment,
  cancelAppointment,
} from "@/modules/clinical/appointments/service";
import {
  appointmentIdSchema,
  bookAppointmentSchema,
  cancelAppointmentSchema,
} from "@/modules/clinical/appointments/schemas";
import { registerPatient, registerPatientSchema } from "@/modules/core/patients/service";
import { requireRole } from "@/modules/security/guards";
import { StaffRole } from "@/generated/prisma/client";

/**
 * Server Actions thrown in production return only an opaque digest to the
 * client, so every action returns a structured result the UI can render.
 */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function actionError(err: unknown): { ok: false; error: string } {
  console.error("[reception-action] failed:", err);
  if (err instanceof Error && err.message) return { ok: false, error: err.message };
  return { ok: false, error: "Something went wrong. Please try again." };
}

function frontDeskActor(role: string, employeeId: string) {
  return {
    employeeId,
    role: role === "ADMIN" ? StaffRole.ADMIN : StaffRole.RECEPTIONIST,
  };
}

export async function registerPatientAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; mrn: string }>> {
  try {
    await requireRole("RECEPTIONIST", "ADMIN");
    const parsed = registerPatientSchema.parse({
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      dateOfBirth: formData.get("dateOfBirth"),
      gender: formData.get("gender") || undefined,
      phone: formData.get("phone") || undefined,
    });
    const patient = await registerPatient(parsed);
    revalidatePath("/reception");
    return { ok: true, data: { id: patient.id, mrn: patient.mrn } };
  } catch (err) {
    return actionError(err);
  }
}

export async function bookAppointmentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireRole("RECEPTIONIST", "ADMIN");
    const parsed = bookAppointmentSchema
      .extend({ doctorId: appointmentIdSchema })
      .parse({
        patientId: formData.get("patientId"),
        doctorId: formData.get("doctorId"),
        scheduledAt: formData.get("scheduledAt"),
        reason: formData.get("reason") || undefined,
      });

    const appointment = await bookAppointment({
      ...parsed,
      bookedBy: frontDeskActor(session.roles[0], session.employeeId!),
    });
    revalidatePath("/reception");
    return { ok: true, data: { id: appointment.id } };
  } catch (err) {
    return actionError(err);
  }
}

export async function cancelAppointmentFrontDeskAction(
  appointmentId: string,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const session = await requireRole("RECEPTIONIST", "ADMIN");
    const id = appointmentIdSchema.parse(appointmentId);
    const { reason } = cancelAppointmentSchema.parse({
      reason: formData.get("reason"),
    });
    await cancelAppointment(
      id,
      frontDeskActor(session.roles[0], session.employeeId!),
      reason,
    );
    revalidatePath("/reception");
    revalidatePath("/doctor/my-appointments");
    revalidatePath("/doctor/current-appointments");
    return { ok: true, data: undefined };
  } catch (err) {
    return actionError(err);
  }
}
