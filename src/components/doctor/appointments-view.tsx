"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";

export type AppointmentCard = {
  id: string;
  status: string;
  scheduledAt: string;
  reason: string | null;
  patientName: string;
  mrn: string;
  patientId?: string;
  cancelReason?: string | null;
};

export function AppointmentsView({
  appointments,
  onCancel,
}: {
  appointments: AppointmentCard[];
  /** Server action that cancels one of the doctor's own visits. */
  onCancel?: (
    appointmentId: string,
    formData: FormData,
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [mode, setMode] = useState<"list" | "calendar">("list");

  const byDay = useMemo(() => {
    const map = new Map<string, AppointmentCard[]>();
    for (const appt of appointments) {
      const day = new Date(appt.scheduledAt).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const list = map.get(day) ?? [];
      list.push(appt);
      map.set(day, list);
    }
    return [...map.entries()];
  }, [appointments]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          Past week through next two weeks — {appointments.length} visits
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === "list" ? "default" : "outline"}
            onClick={() => setMode("list")}
          >
            List
          </Button>
          <Button
            type="button"
            variant={mode === "calendar" ? "default" : "outline"}
            onClick={() => setMode("calendar")}
          >
            Calendar
          </Button>
        </div>
      </div>

      {mode === "list" ? (
        <ListView appointments={appointments} onCancel={onCancel} />
      ) : (
        <div className="space-y-4">
          {byDay.map(([day, items]) => (
            <div key={day}>
              <h3 className="mb-2 text-sm font-semibold text-slate-800">{day}</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {items.map((appt) => (
                  <AppointmentCardView
                    key={appt.id}
                    appt={appt}
                    showDate={false}
                    onCancel={onCancel}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function ListView({
  appointments,
  onCancel,
}: {
  appointments: AppointmentCard[];
  onCancel?: (
    appointmentId: string,
    formData: FormData,
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {appointments.map((appt) => (
        <AppointmentCardView
          key={appt.id}
          appt={appt}
          showDate
          onCancel={onCancel}
        />
      ))}
    </div>
  );
}

function AppointmentCardView({
  appt,
  showDate,
  onCancel,
}: {
  appt: AppointmentCard;
  showDate: boolean;
  onCancel?: (
    appointmentId: string,
    formData: FormData,
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [pending, startTransition] = useTransition();
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancellable = onCancel && appt.status === "SCHEDULED";

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <CardTitle className="text-base">{appt.patientName}</CardTitle>
        <Badge>{appt.status.replaceAll("_", " ")}</Badge>
      </CardHeader>
      <CardContent className="space-y-1 text-sm text-slate-700">
        {showDate && <p>{new Date(appt.scheduledAt).toLocaleString()}</p>}
        {!showDate && (
          <p className="text-slate-600">
            {new Date(appt.scheduledAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        )}
        <p>{appt.reason ?? "Consultation"}</p>
        <p className="text-slate-500">MRN {appt.mrn}</p>
        {appt.cancelReason && (
          <p className="text-red-600">Cancelled: {appt.cancelReason}</p>
        )}
        {appt.patientId && (
          <p>
            <Link
              href={`/doctor/patients/${appt.patientId}`}
              className="text-slate-600 underline"
            >
              Patient record →
            </Link>
          </p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {cancellable &&
          (cancelling ? (
            <form
              action={(fd) =>
                startTransition(async () => {
                  const result = await onCancel!(appt.id, fd);
                  if (result.ok) {
                    setError(null);
                    setCancelling(false);
                  } else {
                    setError(result.error ?? "Could not cancel this visit");
                  }
                })
              }
              className="flex items-center gap-1 pt-1"
            >
              <input
                name="reason"
                required
                minLength={3}
                placeholder="Cancel reason"
                className="w-44 rounded-md border border-slate-300 px-2 py-1 text-xs"
                autoFocus
              />
              <Button type="submit" variant="destructive" disabled={pending}>
                Confirm
              </Button>
              <Button type="button" variant="outline" onClick={() => setCancelling(false)}>
                Keep
              </Button>
            </form>
          ) : (
            <div className="pt-1">
              <Button type="button" variant="outline" onClick={() => setCancelling(true)}>
                Cancel visit
              </Button>
            </div>
          ))}
      </CardContent>
    </Card>
  );
}
