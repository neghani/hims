"use client";

import {
  checkInAction,
  startConsultationAction,
} from "@/app/(dashboard)/doctor/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTransition } from "react";

type QueueItem = {
  id: string;
  status: string;
  scheduledAt: string;
  reason: string | null;
  patient: { id: string; firstName: string; lastName: string; mrn: string };
};

function statusTone(status: string) {
  if (status === "IN_CONSULTATION") return "warning" as const;
  if (status === "CHECKED_IN") return "info" as const;
  return "default" as const;
}

export function QueuePanel() {
  const [pending, startTransition] = useTransition();
  const { data, isLoading, refetch } = useQuery<QueueItem[]>({
    queryKey: ["doctor-queue"],
    queryFn: async () => {
      const res = await fetch("/api/doctor/queue");
      if (!res.ok) throw new Error("Failed to load queue");
      return res.json();
    },
    refetchInterval: 12_000,
  });

  const run = (fn: () => Promise<void>) => {
    startTransition(async () => {
      await fn();
      await refetch();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Today&apos;s queue</CardTitle>
        <p className="text-sm text-slate-600">Auto-refreshes every 12 seconds.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && <p className="text-sm text-slate-600">Loading queue…</p>}
        {!isLoading && (data?.length ?? 0) === 0 && (
          <p className="text-sm text-slate-600">No patients in queue for today.</p>
        )}
        {data?.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-3 rounded-md border border-slate-200 p-3 md:flex-row md:items-center md:justify-between"
          >
            <div>
              <p className="font-medium text-slate-900">
                {item.patient.firstName} {item.patient.lastName}{" "}
                <span className="text-slate-500">({item.patient.mrn})</span>
              </p>
              <p className="text-sm text-slate-600">
                {new Date(item.scheduledAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · {item.reason ?? "Consultation"}
              </p>
              <Badge tone={statusTone(item.status)} className="mt-1">
                {item.status.replaceAll("_", " ")}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {item.status === "SCHEDULED" && (
                <Button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => checkInAction(item.id))}
                >
                  Check in
                </Button>
              )}
              {(item.status === "CHECKED_IN" || item.status === "SCHEDULED") && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => run(() => startConsultationAction(item.id))}
                >
                  Start
                </Button>
              )}
              <Link
                href={`/doctor/consultation/${item.id}`}
                className="inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium hover:bg-slate-100"
              >
                Consult
              </Link>
              <Link
                href={`/doctor/patients/${item.patient.id}`}
                className="inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium hover:bg-slate-100"
              >
                Record
              </Link>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}