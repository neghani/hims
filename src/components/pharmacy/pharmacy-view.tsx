"use client";

import { dispensePrescriptionAction } from "@/app/(dashboard)/pharmacy/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type PharmacyPrescription = {
  id: string;
  patientName: string;
  patientMrn: string;
  drugName: string;
  drugCode: string;
  strength: string | null;
  dosage: string;
  frequency: string;
  durationDays: number;
  instructions: string | null;
  prescriberName: string;
  issuedAt: string;
};

export function PharmacyView({
  prescriptions,
}: {
  prescriptions: PharmacyPrescription[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dispensedIds, setDispensedIds] = useState<string[]>([]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Pending prescriptions</CardTitle>
        <Button variant="outline" type="button" onClick={() => router.refresh()}>
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {prescriptions.length === 0 && (
          <p className="text-sm text-slate-600">
            No pending prescriptions. New prescriptions issued by doctors appear
            here automatically.
          </p>
        )}
        {prescriptions.map((rx) => {
          const done = dispensedIds.includes(rx.id);
          return (
            <div
              key={rx.id}
              className="flex flex-col gap-2 rounded-md border border-slate-200 p-3 md:flex-row md:items-center md:justify-between"
            >
              <div>
                <p className="font-medium text-slate-900">
                  {rx.drugName} ({rx.drugCode})
                  {rx.strength ? ` ${rx.strength}` : ""}
                </p>
                <p className="text-sm text-slate-600">
                  {rx.dosage} · {rx.frequency} · {rx.durationDays} day(s)
                </p>
                <p className="text-sm text-slate-600">
                  {rx.patientName}{" "}
                  <span className="text-slate-500">({rx.patientMrn})</span>
                </p>
                {rx.instructions && (
                  <p className="text-sm text-slate-500">{rx.instructions}</p>
                )}
                <p className="text-xs text-slate-500">
                  Prescribed by Dr. {rx.prescriberName} ·{" "}
                  {new Date(rx.issuedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={done ? "success" : "info"}>
                  {done ? "DISPENSED" : "ISSUED"}
                </Badge>
                <Button
                  type="button"
                  disabled={pending || done}
                  onClick={() =>
                    startTransition(async () => {
                      const result = await dispensePrescriptionAction(rx.id);
                      if (result.ok) {
                        setError(null);
                        setDispensedIds((ids) => [...ids, rx.id]);
                        router.refresh();
                      } else {
                        setError(result.error ?? "Failed");
                      }
                    })
                  }
                >
                  Mark dispensed
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
