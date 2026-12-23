import { AppointmentStatus } from "@/generated/prisma/client";

export function canCheckIn(status: AppointmentStatus): boolean {
  return status === AppointmentStatus.SCHEDULED;
}

export function canStartConsultation(status: AppointmentStatus): boolean {
  return (
    status === AppointmentStatus.CHECKED_IN ||
    status === AppointmentStatus.SCHEDULED
  );
}

export function canCompleteConsultation(status: AppointmentStatus): boolean {
  return status === AppointmentStatus.IN_CONSULTATION;
}

export function canCancel(status: AppointmentStatus): boolean {
  return (
    status === AppointmentStatus.SCHEDULED ||
    status === AppointmentStatus.CHECKED_IN
  );
}