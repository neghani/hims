"use server";

import { revalidatePath } from "next/cache";
import { dispensePrescription } from "@/modules/pharmacy/service";
import { requireRole } from "@/modules/security/guards";
import { entityIdSchema } from "@/modules/shared/id";
import type { ActionResult } from "@/app/(dashboard)/reception/actions";

export async function dispensePrescriptionAction(
  prescriptionId: string,
): Promise<ActionResult> {
  try {
    const session = await requireRole("PHARMACIST");
    const id = entityIdSchema.parse(prescriptionId);
    await dispensePrescription(id, session.employeeId!);
    revalidatePath("/pharmacy");
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong. Please try again.",
    };
  }
}
