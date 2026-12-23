import { NotFoundError } from "@/modules/shared/errors";
import { prisma } from "@/modules/shared/prisma";
import { writeOutboxEvent } from "@/modules/events/outbox";
import { TOPICS } from "@/modules/events/topics";
import { z } from "zod";
import { randomBytes } from "crypto";

export const registerPatientSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  dateOfBirth: z.coerce.date(),
  gender: z.enum(["F", "M", "OTHER"]).optional(),
  phone: z.string().trim().min(5).max(20).optional(),
});

export type RegisterPatientInput = z.infer<typeof registerPatientSchema>;

/** `MRN-<base36 timestamp>-<4 random chars>` — unique without a counter table. */
function generateMrn(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = randomBytes(2).toString("hex").toUpperCase();
  return `MRN-${stamp}-${rand}`;
}

export async function getPatientById(patientId: string) {
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw new NotFoundError("Patient not found");
  return patient;
}

export async function listPatients(take = 50) {
  return prisma.patient.findMany({
    take,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}

/** Search by MRN, name fragments or phone — used by the Front Desk panel. */
export async function searchPatients(query?: string, take = 20) {
  const q = query?.trim();
  if (!q) {
    return prisma.patient.findMany({
      take,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
  }
  return prisma.patient.findMany({
    where: {
      OR: [
        { mrn: { contains: q, mode: "insensitive" } },
        { firstName: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ],
    },
    take,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}

export async function registerPatient(input: RegisterPatientInput) {
  // Retry on the (unlikely) MRN collision with the unique constraint.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const patient = await tx.patient.create({
          data: {
            mrn: generateMrn(),
            firstName: input.firstName,
            lastName: input.lastName,
            dateOfBirth: input.dateOfBirth,
            gender: input.gender,
            phone: input.phone,
          },
        });

        await writeOutboxEvent(tx, {
          topic: TOPICS.appointment,
          partitionKey: patient.id,
          eventType: "PatientRegistered",
          payload: {
            patientId: patient.id,
            mrn: patient.mrn,
          },
        });

        return patient;
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!message.includes("patients_mrn_key")) throw err;
    }
  }
  throw new Error("Could not generate a unique MRN, please retry");
}
