"use client";

import {
  bookAppointmentAction,
  cancelAppointmentFrontDeskAction,
  registerPatientAction,
} from "@/app/(dashboard)/reception/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type ReceptionPatient = {
  id: string;
  mrn: string;
  name: string;
  phone: string | null;
};

export type ReceptionAppointment = {
  id: string;
  scheduledAt: string;
  status: string;
  reason: string | null;
  patientName: string;
  patientMrn: string;
  doctorName: string;
  cancelReason: string | null;
};

export type ReceptionDoctor = {
  id: string;
  name: string;
  qualification: string | null;
  department: string | null;
};

const inputClass =
  "mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm";

export function ReceptionView({
  patients,
  doctors,
  appointments,
  searchQuery,
}: {
  patients: ReceptionPatient[];
  doctors: ReceptionDoctor[];
  appointments: ReceptionAppointment[];
  searchQuery: string;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PatientPanel searchQuery={searchQuery} patients={patients} />
      <BookingPanel patients={patients} doctors={doctors} />
      <UpcomingTable appointments={appointments} />
    </div>
  );
}

function PatientPanel({
  searchQuery,
  patients,
}: {
  searchQuery: string;
  patients: ReceptionPatient[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Patients</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const q = new FormData(e.currentTarget).get("q");
            router.push(
              `/reception?q=${encodeURIComponent(String(q ?? ""))}`,
            );
          }}
        >
          <input
            name="q"
            defaultValue={searchQuery}
            placeholder="Search by MRN, name or phone"
            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>

        <ul className="max-h-40 space-y-1 overflow-auto text-sm">
          {patients.length === 0 && (
            <li className="text-slate-500">No patients found — register below.</li>
          )}
          {patients.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2">
              <span>
                {p.name} <span className="text-slate-500">({p.mrn})</span>
              </span>
              {p.phone && <span className="text-slate-500">{p.phone}</span>}
            </li>
          ))}
        </ul>

        <form
          action={(fd) =>
            startTransition(async () => {
              const result = await registerPatientAction(fd);
              setMessage(
                result.ok ? `Registered ${result.data.mrn}` : result.error,
              );
            })
          }
          className="space-y-2 border-t border-slate-200 pt-3"
        >
          <p className="text-sm font-medium">Register new patient</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm">
              First name
              <input name="firstName" required className={inputClass} />
            </label>
            <label className="text-sm">
              Last name
              <input name="lastName" required className={inputClass} />
            </label>
            <label className="text-sm">
              Date of birth
              <input type="date" name="dateOfBirth" required className={inputClass} />
            </label>
            <label className="text-sm">
              Gender
              <select name="gender" className={inputClass} defaultValue="">
                <option value="">Unknown</option>
                <option value="F">Female</option>
                <option value="M">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label className="col-span-2 text-sm">
              Phone
              <input name="phone" className={inputClass} placeholder="+91…" />
            </label>
          </div>
          <Button type="submit" disabled={pending}>
            Register patient
          </Button>
          {message && <p className="text-xs text-slate-600">{message}</p>}
        </form>
      </CardContent>
    </Card>
  );
}

function BookingPanel({
  patients,
  doctors,
}: {
  patients: ReceptionPatient[];
  doctors: ReceptionDoctor[];
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Book appointment</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          action={(fd) =>
            startTransition(async () => {
              setMessage(null);
              const result = await bookAppointmentAction(fd);
              setMessage(
                result.ok ? "Appointment booked" : result.error,
              );
            })
          }
          className="space-y-3"
        >
          <label className="block text-sm">
            Patient
            <select name="patientId" required className={inputClass} defaultValue="">
              <option value="" disabled>
                Select patient…
              </option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.mrn})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Doctor
            <select name="doctorId" required className={inputClass} defaultValue="">
              <option value="" disabled>
                Select doctor…
              </option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  Dr. {d.name}
                  {d.qualification ? `, ${d.qualification}` : ""}
                  {d.department ? ` — ${d.department}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Date & time
            <input type="datetime-local" name="scheduledAt" required className={inputClass} />
          </label>
          <label className="block text-sm">
            Reason
            <input name="reason" className={inputClass} placeholder="e.g. Fever and cough" />
          </label>
          <Button type="submit" disabled={pending}>
            Book appointment
          </Button>
          {message && <p className="text-xs text-slate-600">{message}</p>}
        </form>
      </CardContent>
    </Card>
  );
}

function UpcomingTable({ appointments }: { appointments: ReceptionAppointment[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <Card className="lg:col-span-2">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Upcoming & recent visits</CardTitle>
        <Button variant="outline" type="button" onClick={() => router.refresh()}>
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-600">
                <th className="py-2 pr-3 font-medium">When</th>
                <th className="py-2 pr-3 font-medium">Patient</th>
                <th className="py-2 pr-3 font-medium">Doctor</th>
                <th className="py-2 pr-3 font-medium">Reason</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-3 text-slate-500">
                    No upcoming visits.
                  </td>
                </tr>
              )}
              {appointments.map((appt) => (
                <tr key={appt.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3 whitespace-nowrap">
                    {new Date(appt.scheduledAt).toLocaleString()}
                  </td>
                  <td className="py-2 pr-3">
                    {appt.patientName}{" "}
                    <span className="text-slate-500">({appt.patientMrn})</span>
                  </td>
                  <td className="py-2 pr-3">Dr. {appt.doctorName}</td>
                  <td className="py-2 pr-3">{appt.reason ?? "—"}</td>
                  <td className="py-2 pr-3">
                    <Badge>{appt.status.replaceAll("_", " ")}</Badge>
                    {appt.cancelReason && (
                      <p className="mt-1 text-xs text-slate-500">
                        Reason: {appt.cancelReason}
                      </p>
                    )}
                  </td>
                  <td className="py-2 text-right">
                    {(appt.status === "SCHEDULED" ||
                      appt.status === "CHECKED_IN") &&
                      (cancellingId === appt.id ? (
                        <form
                          action={(fd) =>
                            startTransition(async () => {
                              const result =
                                await cancelAppointmentFrontDeskAction(
                                  appt.id,
                                  fd,
                                );
                              if (result.ok) {
                                setError(null);
                                setCancellingId(null);
                                router.refresh();
                              } else {
                                setError(result.error);
                              }
                            })
                          }
                          className="flex items-center justify-end gap-1"
                        >
                          <input
                            name="reason"
                            required
                            minLength={3}
                            placeholder="Cancel reason"
                            className="w-40 rounded-md border border-slate-300 px-2 py-1 text-xs"
                            autoFocus
                          />
                          <Button type="submit" variant="destructive" disabled={pending}>
                            Confirm
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setCancellingId(null)}
                          >
                            Keep
                          </Button>
                        </form>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setCancellingId(appt.id)}
                        >
                          Cancel visit
                        </Button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
