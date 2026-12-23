import { entityIdSchema } from "@/modules/shared/id";
import { z } from "zod";

const base = z.object({
  eventId: entityIdSchema,
  eventType: z.string(),
  occurredAt: z.string(),
  schemaVersion: z.string().default("1"),
});

export const appointmentEventSchema = base.extend({
  appointmentId: entityIdSchema,
  patientId: entityIdSchema,
  doctorId: entityIdSchema,
  status: z.string().optional(),
});

export const appointmentCancelledEventSchema = appointmentEventSchema.extend({
  cancelledById: entityIdSchema.optional(),
  cancelReason: z.string().optional(),
});

export const followUpEventSchema = base.extend({
  followUpId: entityIdSchema,
  appointmentId: entityIdSchema,
  patientId: entityIdSchema,
  doctorId: entityIdSchema,
  followUpAt: z.string(),
});

export const clinicalScoreEventSchema = base.extend({
  patientId: entityIdSchema,
  scoreType: z.string(),
  totalScore: z.number(),
  isDeteriorating: z.boolean(),
});

export const admissionEventSchema = base.extend({
  admissionId: entityIdSchema,
  patientId: entityIdSchema,
  attendingDoctorId: entityIdSchema,
  status: z.string(),
  wardId: entityIdSchema.optional(),
  bedId: entityIdSchema.optional(),
});

export const patientRegisteredEventSchema = base.extend({
  patientId: entityIdSchema,
  mrn: z.string(),
});

export const prescriptionIssuedEventSchema = base.extend({
  prescriptionId: entityIdSchema,
  patientId: entityIdSchema,
  doctorId: entityIdSchema,
  drugId: entityIdSchema,
  dosage: z.string(),
  frequency: z.string(),
  durationDays: z.number(),
  appointmentId: entityIdSchema.optional(),
  instructions: z.string().optional(),
});

export const prescriptionDispensedEventSchema = base.extend({
  prescriptionId: entityIdSchema,
  patientId: entityIdSchema,
  drugId: entityIdSchema,
  dispensedById: entityIdSchema,
});

export const labTestOrderedEventSchema = base.extend({
  labOrderId: entityIdSchema,
  patientId: entityIdSchema,
  testCode: z.string(),
  testName: z.string(),
  appointmentId: entityIdSchema.optional(),
  orderedById: entityIdSchema,
});

export const labResultUploadedEventSchema = base.extend({
  labResultId: entityIdSchema,
  labOrderId: entityIdSchema,
  patientId: entityIdSchema,
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  uploadedById: entityIdSchema,
});

const registry: Record<string, z.ZodType> = {
  AppointmentBooked: appointmentEventSchema,
  AppointmentCancelled: appointmentCancelledEventSchema,
  PatientCheckedIn: appointmentEventSchema,
  ConsultationStarted: appointmentEventSchema,
  AppointmentCompleted: appointmentEventSchema,
  FollowUpScheduled: followUpEventSchema,
  ClinicalScoreCalculated: clinicalScoreEventSchema,
  PatientAdmitted: admissionEventSchema,
  PatientDischarged: admissionEventSchema,
  PatientRegistered: patientRegisteredEventSchema,
  PrescriptionIssued: prescriptionIssuedEventSchema,
  PrescriptionDispensed: prescriptionDispensedEventSchema,
  LabTestOrdered: labTestOrderedEventSchema,
  LabResultUploaded: labResultUploadedEventSchema,
};

export function parseOutboxPayload(eventType: string, payload: unknown) {
  const schema = registry[eventType];
  if (!schema) {
    throw new Error(`No schema registered for event type: ${eventType}`);
  }
  return schema.parse(payload);
}
