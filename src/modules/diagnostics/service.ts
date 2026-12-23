import { LabOrderStatus, StaffRole } from "@/generated/prisma/client";
import { findLabTest } from "@/modules/diagnostics/catalog";
import { getFileStorage } from "@/modules/diagnostics/storage";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_EXTENSIONS,
} from "@/modules/diagnostics/schemas";
import { writeOutboxEvent } from "@/modules/events/outbox";
import { TOPICS } from "@/modules/events/topics";
import { AppError, ForbiddenError, NotFoundError } from "@/modules/shared/errors";
import { prisma } from "@/modules/shared/prisma";

export { MAX_UPLOAD_BYTES, UPLOAD_MIME_TYPES, UPLOAD_EXTENSIONS, orderLabTestSchema } from "@/modules/diagnostics/schemas";

export async function orderLabTest(input: {
  patientId: string;
  testCode: string;
  notes?: string;
  appointmentId?: string;
  orderedById: string;
}) {
  const test = findLabTest(input.testCode);
  if (!test) {
    throw new AppError(`Unknown lab test code: ${input.testCode}`, "INVALID_TEST");
  }

  const patient = await prisma.patient.findUnique({
    where: { id: input.patientId },
  });
  if (!patient) throw new NotFoundError("Patient not found");

  return prisma.$transaction(async (tx) => {
    const order = await tx.labOrder.create({
      data: {
        patientId: input.patientId,
        appointmentId: input.appointmentId,
        orderedById: input.orderedById,
        testCode: test.code,
        testName: test.name,
        notes: input.notes,
        status: LabOrderStatus.ORDERED,
      },
      include: { patient: true },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.diagnostics,
      partitionKey: input.patientId,
      eventType: "LabTestOrdered",
      payload: {
        labOrderId: order.id,
        patientId: input.patientId,
        testCode: test.code,
        testName: test.name,
        appointmentId: input.appointmentId,
        orderedById: input.orderedById,
      },
    });

    return order;
  });
}

export async function listPendingLabOrders() {
  return prisma.labOrder.findMany({
    where: { status: LabOrderStatus.ORDERED },
    include: {
      patient: true,
      orderedBy: true,
      results: true,
    },
    orderBy: { orderedAt: "asc" },
    take: 200,
  });
}

export async function listLabOrdersForPatient(patientId: string) {
  return prisma.labOrder.findMany({
    where: { patientId },
    include: {
      orderedBy: true,
      results: { include: { uploadedBy: true } },
    },
    orderBy: { orderedAt: "desc" },
    take: 100,
  });
}

export async function listLabOrdersForVisit(appointmentId: string) {
  return prisma.labOrder.findMany({
    where: { appointmentId },
    include: {
      orderedBy: true,
      results: { include: { uploadedBy: true } },
    },
    orderBy: { orderedAt: "desc" },
  });
}

export async function getLabResultById(labResultId: string) {
  const result = await prisma.labResult.findUnique({
    where: { id: labResultId },
    include: { labOrder: true },
  });
  if (!result) throw new NotFoundError("Lab result not found");
  return result;
}

/** LAB_TECH uploads a result file; the order flips to RESULT_UPLOADED. */
export async function uploadLabResult(input: {
  labOrderId: string;
  uploadedById: string;
  file: { name: string; type: string; data: Buffer };
  summary?: string;
}) {
  const uploader = await prisma.employee.findUnique({
    where: { id: input.uploadedById },
  });
  if (!uploader) throw new NotFoundError("Employee not found");
  if (uploader.role !== StaffRole.LAB_TECH) {
    throw new ForbiddenError("Only lab staff can upload lab results");
  }

  const order = await prisma.labOrder.findUnique({
    where: { id: input.labOrderId },
  });
  if (!order) throw new NotFoundError("Lab order not found");
  if (order.status !== LabOrderStatus.ORDERED) {
    throw new AppError(
      "This order already has a result or was cancelled",
      "INVALID_STATE",
    );
  }

  if (input.file.data.length === 0) {
    throw new AppError("Uploaded file is empty", "INVALID_FILE");
  }
  if (input.file.data.length > MAX_UPLOAD_BYTES) {
    throw new AppError("File exceeds the 10 MB limit", "FILE_TOO_LARGE", 413);
  }
  const extension = UPLOAD_EXTENSIONS[input.file.type];
  if (!extension) {
    throw new AppError(
      "Only PDF, PNG and JPEG files are accepted",
      "INVALID_FILE_TYPE",
    );
  }

  const storage = getFileStorage();
  const storageKey = await storage.save(input.file.data, extension);

  return prisma.$transaction(async (tx) => {
    const result = await tx.labResult.create({
      data: {
        labOrderId: order.id,
        patientId: order.patientId,
        uploadedById: input.uploadedById,
        fileName: input.file.name,
        mimeType: input.file.type,
        sizeBytes: input.file.data.length,
        storageKey,
        summary: input.summary,
      },
    });

    await tx.labOrder.update({
      where: { id: order.id },
      data: { status: LabOrderStatus.RESULT_UPLOADED },
    });

    await writeOutboxEvent(tx, {
      topic: TOPICS.diagnostics,
      partitionKey: order.patientId,
      eventType: "LabResultUploaded",
      payload: {
        labResultId: result.id,
        labOrderId: order.id,
        patientId: order.patientId,
        fileName: result.fileName,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
        uploadedById: input.uploadedById,
      },
    });

    return result;
  });
}

/** Reads the stored bytes for a download route. */
export async function getLabResultFile(
  labResultId: string,
): Promise<{ fileName: string; mimeType: string; data: Buffer }> {
  const result = await getLabResultById(labResultId);
  const storage = getFileStorage();
  const data = await storage.read(result.storageKey);
  return {
    fileName: result.fileName,
    mimeType: result.mimeType,
    data,
  };
}
