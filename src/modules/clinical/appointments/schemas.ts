import { entityIdSchema } from "@/modules/shared/id";
import { z } from "zod";

export const appointmentIdSchema = entityIdSchema;

export const scheduleFollowUpSchema = z.object({
  followUpAt: z.coerce.date(),
  reason: z.string().trim().optional(),
  reminderLeadDays: z.coerce.number().int().min(0).max(90).default(1),
});

export const bookAppointmentSchema = z.object({
  patientId: entityIdSchema,
  scheduledAt: z.coerce.date(),
  reason: z.string().trim().optional(),
});

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().min(3, "A cancel reason is required").max(500),
});
