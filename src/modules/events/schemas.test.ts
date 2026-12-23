import { describe, expect, it } from "vitest";
import { parseOutboxPayload } from "./schemas";

const base = {
  eventId: "evt_1",
  eventType: "KnownEvent",
  occurredAt: new Date().toISOString(),
  schemaVersion: "1",
};

describe("parseOutboxPayload", () => {
  it("parses known appointment events", () => {
    const parsed = parseOutboxPayload("PatientCheckedIn", {
      ...base,
      eventType: "PatientCheckedIn",
      appointmentId: "appt_seed_1",
      patientId: "patient_seed_1",
      doctorId: "doctor_seed_1",
      status: "CHECKED_IN",
    }) as { eventType: string };
    expect(parsed.eventType).toBe("PatientCheckedIn");
  });

  it("rejects unknown event types", () => {
    expect(() => parseOutboxPayload("UnknownEvent", base)).toThrow(
      /No schema registered/,
    );
  });

  it("parses AppointmentCancelled with reason and actor", () => {
    const parsed = parseOutboxPayload("AppointmentCancelled", {
      ...base,
      eventType: "AppointmentCancelled",
      appointmentId: "appt_1",
      patientId: "pat_1",
      doctorId: "doc_1",
      status: "CANCELLED",
      cancelledById: "emp_1",
      cancelReason: "patient requested",
    }) as { cancelReason: string };
    expect(parsed.cancelReason).toBe("patient requested");
  });

  it("parses PrescriptionIssued with dosage fields", () => {
    const parsed = parseOutboxPayload("PrescriptionIssued", {
      ...base,
      eventType: "PrescriptionIssued",
      prescriptionId: "rx_1",
      patientId: "pat_1",
      doctorId: "doc_1",
      drugId: "drug_1",
      dosage: "500mg",
      frequency: "TDS",
      durationDays: 5,
    }) as { prescriptionId: string };
    expect(parsed.prescriptionId).toBe("rx_1");
  });

  it("rejects PrescriptionIssued without dosage", () => {
    expect(() =>
      parseOutboxPayload("PrescriptionIssued", {
        ...base,
        eventType: "PrescriptionIssued",
        prescriptionId: "rx_1",
        patientId: "pat_1",
        doctorId: "doc_1",
        drugId: "drug_1",
      }),
    ).toThrow();
  });

  it("parses PrescriptionDispensed and lab events", () => {
    const dispensed = parseOutboxPayload("PrescriptionDispensed", {
      ...base,
      eventType: "PrescriptionDispensed",
      prescriptionId: "rx_1",
      patientId: "pat_1",
      drugId: "drug_1",
      dispensedById: "ph_1",
    }) as { dispensedById: string };
    expect(dispensed.dispensedById).toBe("ph_1");

    const ordered = parseOutboxPayload("LabTestOrdered", {
      ...base,
      eventType: "LabTestOrdered",
      labOrderId: "lo_1",
      patientId: "pat_1",
      testCode: "CBC",
      testName: "Complete Blood Count",
      orderedById: "doc_1",
    }) as { testCode: string };
    expect(ordered.testCode).toBe("CBC");

    const uploaded = parseOutboxPayload("LabResultUploaded", {
      ...base,
      eventType: "LabResultUploaded",
      labResultId: "lr_1",
      labOrderId: "lo_1",
      patientId: "pat_1",
      fileName: "cbc.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      uploadedById: "lt_1",
    }) as { fileName: string };
    expect(uploaded.fileName).toBe("cbc.pdf");
  });

  it("parses PatientRegistered", () => {
    const parsed = parseOutboxPayload("PatientRegistered", {
      ...base,
      eventType: "PatientRegistered",
      patientId: "pat_9",
      mrn: "MRN-TEST-0001",
    }) as { mrn: string };
    expect(parsed.mrn).toBe("MRN-TEST-0001");
  });
});
