import { AppointmentStatus, StaffRole } from "@/generated/prisma/client";
import { writeOutboxEvent } from "@/modules/events/outbox";
import { TOPICS } from "@/modules/events/topics";
import { ForbiddenError, NotFoundError, AppError } from "@/modules/shared/errors";
import { prisma } from "@/modules/shared/prisma";
import type { AppRole } from "@/modules/security/keycloak-roles";
import {
  canCancel,
  canCheckIn,
  canCompleteConsultation,
  canStartConsultation,
} from "./transitions";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

const queueStatuses: AppointmentStatus[] = [
  AppointmentStatus.SCHEDULED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_CONSULTATION,
];

export async function listDoctorAppointments(
  doctorId: string,
  from?: Date,
  to?: Date,
  status?: AppointmentStatus,
) {
  return prisma.appointment.findMany({
    where: {
      doctorId,
      ...(status ? { status } : {}),
      ...(from || to
        ? {
            scheduledAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    },
    include: {
      patient: true,
    },
    orderBy: { scheduledAt: "asc" },
  });
}

export async function getTodayQueue(doctorId: string) {
  const today = new Date();
  return prisma.appointment.findMany({
    where: {
      doctorId,
      scheduledAt: { gte: startOfDay(today), lte: endOfDay(today) },
      status: { in: queueStatuses },
    },
    include: { patient: true },
    orderBy: [{ queueOrder: "asc" }, { scheduledAt: "asc" }],
  });
}

async function getAppointmentForDoctor(id: string, doctorId: string) {
  const appt = await prisma.appointment.findFirst({
    where: { id, doctorId },
    include: { patient: true },
  });
  if (!appt) throw new NotFoundError("Appointment not found");
  return appt;
}

/** Roles that may cancel any appointment at the front desk. */
const FRONT_DESK_ROLES: AppRole[] = ["RECEPTIONIST", "ADMIN"];

/** Roles allowed to book appointments for any doctor. */
const BOOKING_ROLES: AppRole[] = ["RECEPTIONIST", "ADMIN"];

export type BookingActor = {
  employeeId: string;
  role: StaffRole | AppRole;
};

function isFrontDesk(role: BookingActor["role"]): boolean {
  return FRONT_DESK_ROLES.includes(role as AppRole);
}

export async function bookAppointment(input: {
  patientId: string;
  doctorId: string;
  scheduledAt: Date;
  reason?: string;
  bookedBy: BookingActor;
}) {
  if (!BOOKING_ROLES.includes(input.bookedBy.role as AppRole) &&
      (input.bookedBy.role as AppRole) !== "DOCTOR") {
    // Only front-desk roles and doctors reach the booking service in
    // practice; doctors book from their own module UI.
    throw new ForbiddenError("Role cannot book appointments");
  }

  // Minute precision: two bookings at the same instant for the same doctor
  // (ignoring cancelled ones) are a double-booking.
  const conflict = await prisma.appointment.findFirst({
    where: {
      doctorId: input.doctorId,
      status: { not: AppointmentStatus.CANCELLED },
      scheduledAt: input.scheduledAt,
    },
    select: { id: true },
  });
  if (conflict) {
    throw new AppError(
      "The doctor already has an appointment at this exact time. Pick another slot.",
      "SLOT_CONFLICT",
      409,
    );
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.appointment.create({
      data: {
        patientId: input.patientId,
        doctorId: input.doctorId,
        scheduledAt: input.scheduledAt,
        reason: input.reason,
        status: AppointmentStatus.SCHEDULED,
        bookedById: input.bookedBy.employeeId,
      },
      include: { patient: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.appointment,
      partitionKey: created.patientId,
      eventType: "AppointmentBooked",
      payload: {
        appointmentId: created.id,
        patientId: created.patientId,
        doctorId: created.doctorId,
        status: created.status,
        bookedById: created.bookedById,
      },
    });

    return created;
  });
}

export async function cancelAppointment(
  id: string,
  actor: BookingActor,
  reason: string,
) {
  const appt = await prisma.appointment.findUnique({
    where: { id },
    include: { patient: true },
  });
  if (!appt) throw new NotFoundError("Appointment not found");
  if (!canCancel(appt.status)) {
    throw new AppError(
      "Only scheduled or checked-in appointments can be cancelled",
      "INVALID_STATE",
    );
  }

  const frontDesk = isFrontDesk(actor.role);
  if (!frontDesk) {
    // Doctors may only cancel their own appointments.
    if ((actor.role as AppRole) !== "DOCTOR") {
      throw new ForbiddenError("Role cannot cancel appointments");
    }
    if (appt.doctorId !== actor.employeeId) {
      throw new ForbiddenError("You can only cancel your own appointments");
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.appointment.update({
      where: { id },
      data: {
        status: AppointmentStatus.CANCELLED,
        cancelledAt: new Date(),
        cancelReason: reason,
        cancelledById: actor.employeeId,
      },
      include: { patient: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.appointment,
      partitionKey: updated.patientId,
      eventType: "AppointmentCancelled",
      payload: {
        appointmentId: updated.id,
        patientId: updated.patientId,
        doctorId: updated.doctorId,
        status: updated.status,
        cancelledById: updated.cancelledById,
        cancelReason: updated.cancelReason,
      },
    });

    return updated;
  });
}

export async function listUpcomingForFrontDesk(filters?: {
  doctorId?: string;
  date?: Date;
  includeCancelled?: boolean;
}) {
  const now = new Date();
  const day = filters?.date;
  return prisma.appointment.findMany({
    where: {
      ...(filters?.doctorId ? { doctorId: filters.doctorId } : {}),
      ...(day
        ? { scheduledAt: { gte: startOfDay(day), lte: endOfDay(day) } }
        : { scheduledAt: { gte: startOfDay(now) } }),
      ...(filters?.includeCancelled
        ? {}
        : { status: { not: AppointmentStatus.CANCELLED } }),
    },
    include: {
      patient: true,
      doctor: true,
      cancelledBy: true,
    },
    orderBy: { scheduledAt: "asc" },
    take: 200,
  });
}

export async function checkInAppointment(id: string, doctorId: string) {
  const appt = await getAppointmentForDoctor(id, doctorId);
  if (!canCheckIn(appt.status)) {
    throw new AppError("Only scheduled appointments can be checked in", "INVALID_STATE");
  }

  const maxOrder = await prisma.appointment.aggregate({
    where: {
      doctorId,
      scheduledAt: {
        gte: startOfDay(appt.scheduledAt),
        lte: endOfDay(appt.scheduledAt),
      },
      queueOrder: { not: null },
    },
    _max: { queueOrder: true },
  });

  return prisma.$transaction(async (tx) => {
    const updated = await tx.appointment.update({
      where: { id },
      data: {
        status: AppointmentStatus.CHECKED_IN,
        checkedInAt: new Date(),
        queueOrder: (maxOrder._max.queueOrder ?? 0) + 1,
      },
      include: { patient: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.appointment,
      partitionKey: updated.patientId,
      eventType: "PatientCheckedIn",
      payload: {
        appointmentId: updated.id,
        patientId: updated.patientId,
        doctorId: updated.doctorId,
        status: updated.status,
      },
    });

    return updated;
  });
}

export async function startConsultation(id: string, doctorId: string) {
  const appt = await getAppointmentForDoctor(id, doctorId);
  if (!canStartConsultation(appt.status)) {
    throw new AppError("Appointment cannot start consultation", "INVALID_STATE");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.appointment.update({
      where: { id },
      data: {
        status: AppointmentStatus.IN_CONSULTATION,
        startedAt: new Date(),
      },
      include: { patient: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.appointment,
      partitionKey: updated.patientId,
      eventType: "ConsultationStarted",
      payload: {
        appointmentId: updated.id,
        patientId: updated.patientId,
        doctorId: updated.doctorId,
        status: updated.status,
      },
    });

    return updated;
  });
}

export async function completeConsultation(id: string, doctorId: string) {
  const appt = await getAppointmentForDoctor(id, doctorId);
  if (!canCompleteConsultation(appt.status)) {
    throw new AppError("Appointment is not in consultation", "INVALID_STATE");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.appointment.update({
      where: { id },
      data: {
        status: AppointmentStatus.COMPLETED,
        completedAt: new Date(),
      },
      include: { patient: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.appointment,
      partitionKey: updated.patientId,
      eventType: "AppointmentCompleted",
      payload: {
        appointmentId: updated.id,
        patientId: updated.patientId,
        doctorId: updated.doctorId,
        status: updated.status,
      },
    });

    return updated;
  });
}

export async function scheduleFollowUp(
  appointmentId: string,
  doctorId: string,
  input: { followUpAt: Date; reason?: string; reminderLeadDays?: number },
) {
  const appt = await getAppointmentForDoctor(appointmentId, doctorId);

  return prisma.$transaction(async (tx) => {
    const followUp = await tx.followUp.create({
      data: {
        appointmentId: appt.id,
        patientId: appt.patientId,
        doctorId,
        followUpAt: input.followUpAt,
        reason: input.reason,
        reminderLeadDays: input.reminderLeadDays ?? 1,
      },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.appointment,
      partitionKey: appt.patientId,
      eventType: "FollowUpScheduled",
      payload: {
        followUpId: followUp.id,
        appointmentId: appt.id,
        patientId: appt.patientId,
        doctorId,
        followUpAt: followUp.followUpAt.toISOString(),
      },
    });

    return followUp;
  });
}

export async function listUpcomingFollowUps(doctorId: string) {
  return prisma.followUp.findMany({
    where: {
      doctorId,
      followUpAt: { gte: new Date() },
    },
    orderBy: { followUpAt: "asc" },
    include: {
      appointment: { include: { patient: true } },
    },
  });
}

export async function getAppointmentById(id: string, doctorId: string) {
  return getAppointmentForDoctor(id, doctorId);
}