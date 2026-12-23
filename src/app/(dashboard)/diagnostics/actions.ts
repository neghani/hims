"use server";

import { revalidatePath } from "next/cache";
import { uploadLabResult } from "@/modules/diagnostics/service";
import { requireRole } from "@/modules/security/guards";
import { entityIdSchema } from "@/modules/shared/id";
import type { ActionResult } from "@/app/(dashboard)/reception/actions";

export async function uploadLabResultAction(
  labOrderId: string,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const session = await requireRole("LAB_TECH");
    const orderId = entityIdSchema.parse(labOrderId);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, error: "No file provided" };
    }
    const summary = formData.get("summary");
    const buffer = Buffer.from(await file.arrayBuffer());

    await uploadLabResult({
      labOrderId: orderId,
      uploadedById: session.employeeId!,
      file: { name: file.name, type: file.type, data: buffer },
      summary:
        typeof summary === "string" && summary.trim() !== ""
          ? summary.trim()
          : undefined,
    });
    revalidatePath("/diagnostics");
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Upload failed. Please try again.",
    };
  }
}
