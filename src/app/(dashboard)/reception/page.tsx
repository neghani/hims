import {
  ReceptionView,
  type ReceptionAppointment,
  type ReceptionDoctor,
  type ReceptionPatient,
} from "@/components/reception/reception-view";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/modules/security/logout-action";
import { listDoctors } from "@/modules/core/employees/service";
import { searchPatients } from "@/modules/core/patients/service";
import { listUpcomingForFrontDesk } from "@/modules/clinical/appointments/service";
import { requireRole } from "@/modules/security/guards";
import { redirect } from "next/navigation";

export default async function ReceptionPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  let session;
  try {
    session = await requireRole("RECEPTIONIST", "ADMIN");
  } catch {
    redirect("/");
  }

  const { q } = await searchParams;
  const [patients, doctors, appointments] = await Promise.all([
    searchPatients(q, 20),
    listDoctors(),
    listUpcomingForFrontDesk({ includeCancelled: true }),
  ]);

  const patientCards: ReceptionPatient[] = patients.map((p) => ({
    id: p.id,
    mrn: p.mrn,
    name: `${p.firstName} ${p.lastName}`,
    phone: p.phone,
  }));

  const doctorCards: ReceptionDoctor[] = doctors.map((d) => ({
    id: d.id,
    name: `${d.firstName} ${d.lastName}`,
    qualification: d.qualification,
    department: d.department?.name ?? null,
  }));

  const appointmentRows: ReceptionAppointment[] = appointments.map((appt) => ({
    id: appt.id,
    scheduledAt: appt.scheduledAt.toISOString(),
    status: appt.status,
    reason: appt.reason,
    patientName: `${appt.patient.firstName} ${appt.patient.lastName}`,
    patientMrn: appt.patient.mrn,
    doctorName: `${appt.doctor.firstName} ${appt.doctor.lastName}`,
    cancelReason: appt.cancelReason,
  }));

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              HIMS Front Desk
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
        <ReceptionView
          patients={patientCards}
          doctors={doctorCards}
          appointments={appointmentRows}
          searchQuery={q ?? ""}
        />
      </main>
    </div>
  );
}
