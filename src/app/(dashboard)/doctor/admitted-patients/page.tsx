import { auth } from "@/auth";
import { listAdmittedPatientsForDoctor } from "@/modules/clinical/admissions/service";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

export default async function AdmittedPatientsPage() {
  const session = await auth();
  const admissions = await listAdmittedPatientsForDoctor(session!.employeeId!);

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Admitted patients</h2>
      <AdmissionsList admissions={admissions} />
    </section>
  );
}

function AdmissionsList({
  admissions,
}: {
  admissions: Awaited<ReturnType<typeof listAdmittedPatientsForDoctor>>;
}) {
  if (admissions.length === 0) {
    return <p className="text-sm text-slate-600">No inpatients under your care.</p>;
  }

  return (
    <div className="space-y-3">
      {admissions.map((a) => (
        <Card key={a.id}>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              {a.patient.firstName} {a.patient.lastName}
            </CardTitle>
            <Badge tone="info">{a.status}</Badge>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-slate-700">
            <p>
              {a.ward.name} · Bed {a.bed.label}
            </p>
            <p>Admitted {new Date(a.admittedAt).toLocaleDateString()}</p>
            <p>{a.treatmentPlan ?? "Treatment plan not documented"}</p>
            <Link
              href={`/doctor/patients/${a.patient.id}/clinical-scores`}
              className="text-slate-900 underline"
            >
              Clinical scores
            </Link>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}