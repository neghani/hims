import {
  DiagnosticsView,
  type LabOrderRow,
} from "@/components/diagnostics/diagnostics-view";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/modules/security/logout-action";
import { listPendingLabOrders } from "@/modules/diagnostics/service";
import { requireRole } from "@/modules/security/guards";
import { redirect } from "next/navigation";

export default async function DiagnosticsPage() {
  let session;
  try {
    session = await requireRole("LAB_TECH");
  } catch {
    redirect("/");
  }

  const orders = await listPendingLabOrders();

  const rows: LabOrderRow[] = orders.map((order) => ({
    id: order.id,
    testCode: order.testCode,
    testName: order.testName,
    notes: order.notes,
    orderedAt: order.orderedAt.toISOString(),
    patientName: `${order.patient.firstName} ${order.patient.lastName}`,
    patientMrn: order.patient.mrn,
    orderedByName: `${order.orderedBy.firstName} ${order.orderedBy.lastName}`,
  }));

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              HIMS Diagnostics
            </p>
            <h1 className="text-lg font-semibold text-slate-900">
              {session.user?.name ?? session.user?.email}
            </h1>
          </div>
          <form action={logoutAction}>
            <Button variant="outline" type="submit">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <DiagnosticsView orders={rows} />
      </main>
    </div>
  );
}
