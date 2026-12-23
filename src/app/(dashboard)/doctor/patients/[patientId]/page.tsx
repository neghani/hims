import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { logoutAction } from "@/modules/security/logout-action";
import { requireDoctor } from "@/modules/security/guards";
import { redirect } from "next/navigation";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/modules/shared/prisma";

export default async function PatientRecordPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  let session;
  try {
    session = await requireDoctor();
  } catch {
    redirect("/");
  }

  const { patientId } = await params;
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      appointments: {
        orderBy: { scheduledAt: "desc" },
        take: 20,
      },
      prescriptions: {
        include: { drug: true, doctor: true },
        orderBy: { issuedAt: "desc" },
        take: 50,
      },
      labOrders: {
        include: {
          orderedBy: true,
          results: { include: { uploadedBy: true } },
        },
        orderBy: { orderedAt: "desc" },
        take: 50,
      },
    },
  });
  if (!patient) notFound();

  void session;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              HIMS Doctor · Patient record
            </p>
            <h1 className="text-lg font-semibold text-slate-900">
              {patient.firstName} {patient.lastName}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/doctor/current-appointments">
              <Button variant="outline" type="button">
                Back to queue
              </Button>
            </Link>
            <form action={logoutAction}>
              <Button variant="outline" type="submit">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>Demographics</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
            <Info label="MRN" value={patient.mrn} />
            <Info
              label="Date of birth"
              value={patient.dateOfBirth.toLocaleDateString()}
            />
            <Info label="Gender" value={patient.gender ?? "—"} />
            <Info label="Phone" value={patient.phone ?? "—"} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Visits</CardTitle>
            <Link
              href={`/doctor/patients/${patient.id}/clinical-scores`}
              className="text-sm text-slate-600 underline"
            >
              Score trends →
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {patient.appointments.length === 0 && (
                <li className="text-slate-500">No visits recorded.</li>
              )}
              {patient.appointments.map((appt) => (
                <li
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1"
                >
                  <span>{appt.scheduledAt.toLocaleString()}</span>
                  <span className="text-slate-600">
                    {appt.reason ?? "Consultation"}
                  </span>
                  <Badge>{appt.status.replaceAll("_", " ")}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Prescriptions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {patient.prescriptions.length === 0 && (
                <li className="text-slate-500">No prescriptions issued.</li>
              )}
              {patient.prescriptions.map((rx) => (
                <li
                  key={rx.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1"
                >
                  <span className="font-medium">
                    {rx.drug.name} ({rx.drug.code})
                  </span>
                  <span className="text-slate-600">
                    {rx.dosage} · {rx.frequency} · {rx.durationDays}d
                  </span>
                  <span className="text-slate-500">
                    Dr. {rx.doctor.firstName} {rx.doctor.lastName} ·{" "}
                    {rx.issuedAt.toLocaleDateString()}
                  </span>
                  <Badge
                    tone={
                      rx.status === "DISPENSED"
                        ? "success"
                        : rx.status === "CANCELLED"
                          ? "danger"
                          : "default"
                    }
                  >
                    {rx.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Lab orders & results</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {patient.labOrders.length === 0 && (
                <li className="text-slate-500">No lab orders.</li>
              )}
              {patient.labOrders.map((order) => (
                <li
                  key={order.id}
                  className="rounded-md border border-slate-200 p-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">
                      {order.testCode} — {order.testName}
                    </span>
                    <span className="text-slate-500">
                      Ordered by Dr. {order.orderedBy.firstName}{" "}
                      {order.orderedBy.lastName} ·{" "}
                      {order.orderedAt.toLocaleDateString()}
                    </span>
                    <Badge>{order.status.replaceAll("_", " ")}</Badge>
                  </div>
                  {order.notes && (
                    <p className="text-xs text-slate-500">Notes: {order.notes}</p>
                  )}
                  {order.results.map((result) => (
                    <div
                      key={result.id}
                      className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 p-2"
                    >
                      <span className="text-slate-700">
                        {result.fileName}{" "}
                        <span className="text-slate-500">
                          ({Math.round(result.sizeBytes / 1024)} KB ·{" "}
                          {result.uploadedAt.toLocaleString()})
                        </span>
                      </span>
                      <a
                        href={`/api/lab-results/${result.id}/file`}
                        className="text-sm text-slate-900 underline"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Download result
                      </a>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="font-medium text-slate-900">{value}</p>
    </div>
  );
}
