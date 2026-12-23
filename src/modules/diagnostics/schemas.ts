import { z } from "zod";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;

export const UPLOAD_EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
};

export const orderLabTestSchema = z.object({
  patientId: z.string().min(1),
  testCode: z.string().trim().min(1),
  notes: z.string().trim().max(500).optional(),
});

export type OrderLabTestInput = z.infer<typeof orderLabTestSchema>;
