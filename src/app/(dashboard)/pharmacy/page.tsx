import {
  PharmacyView,
  type PharmacyPrescription,
} from "@/components/pharmacy/pharmacy-view";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/modules/security/logout-action";
import { listPendingPrescriptions } from "@/modules/pharmacy/service";
import { requireRole } from "@/modules/security/guards";
import { redirect } from "next/navigation";

export default async function PharmacyPage() {
  let session;
  try {
    session = await requireRole("PHARMACIST");
  } catch {
    redirect("/");
  }

  const pending = await listPendingPrescriptions();

  const rows: PharmacyPrescription[] = pending.map((rx) => ({
    id: rx.id,
    patientName: `${rx.patient.firstName} ${rx.patient.lastName}`,
    patientMrn: rx.patient.mrn,
    drugName: rx.drug.name,
    drugCode: rx.drug.code,
    strength: rx.drug.strength,
    dosage: rx.dosage,
    frequency: rx.frequency,
    durationDays: rx.durationDays,
    instructions: rx.instructions,
    prescriberName: `${rx.doctor.firstName} ${rx.doctor.lastName}`,
    issuedAt: rx.issuedAt.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              HIMS Pharmacy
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
        <PharmacyView prescriptions={rows} />
      </main>
    </div>
  );
}
