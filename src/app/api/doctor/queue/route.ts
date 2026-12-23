import { requireDoctor } from "@/modules/security/guards";
import { getTodayQueue } from "@/modules/clinical/appointments/service";
import { ForbiddenError, UnauthorizedError } from "@/modules/shared/errors";
import { NextResponse } from "next/server";

export async function GET() {
  let session;
  try {
    session = await requireDoctor();
  } catch (e) {
    if (e instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (e instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }

  if (!session.employeeId) {
    return NextResponse.json({ error: "No employee linked" }, { status: 403 });
  }
  const queue = await getTodayQueue(session.employeeId);
  return NextResponse.json(queue);
}