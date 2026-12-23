import { NextResponse } from "next/server";
import { getLabResultFile } from "@/modules/diagnostics/service";
import { normalizeAppRoles } from "@/modules/security/rbac";
import { auth } from "@/auth";

/**
 * Streams a stored lab result file. Middleware already gates `/api/lab-results`
 * to DOCTOR and LAB_TECH; the session check here is defense in depth so the
 * route stays safe even if the middleware matcher changes.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const roles = normalizeAppRoles(session?.roles);
  if (!roles.includes("DOCTOR") && !roles.includes("LAB_TECH")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const file = await getLabResultFile(id);
    return new NextResponse(new Uint8Array(file.data), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Lab result not found" },
      { status: 404 },
    );
  }
}
