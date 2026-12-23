"use client";

import { uploadLabResultAction } from "@/app/(dashboard)/diagnostics/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type LabOrderRow = {
  id: string;
  testCode: string;
  testName: string;
  notes: string | null;
  orderedAt: string;
  patientName: string;
  patientMrn: string;
  orderedByName: string;
};

const MAX_MB = 10;
const ACCEPTED = [".pdf", ".png", ".jpg", ".jpeg"];

export function DiagnosticsView({ orders }: { orders: LabOrderRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [uploadedIds, setUploadedIds] = useState<string[]>([]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Lab orders awaiting results</CardTitle>
        <Button variant="outline" type="button" onClick={() => router.refresh()}>
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {orders.length === 0 && (
          <p className="text-sm text-slate-600">
            No open lab orders. Orders placed by doctors appear here
            automatically.
          </p>
        )}
        {orders.map((order) => {
          const done = uploadedIds.includes(order.id);
          return (
            <div
              key={order.id}
              className="rounded-md border border-slate-200 p-3"
            >
              <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-medium text-slate-900">
                    {order.testCode} — {order.testName}
                  </p>
                  <p className="text-sm text-slate-600">
                    {order.patientName}{" "}
                    <span className="text-slate-500">({order.patientMrn})</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Ordered by Dr. {order.orderedByName} ·{" "}
                    {new Date(order.orderedAt).toLocaleString()}
                    {order.notes ? ` · Notes: ${order.notes}` : ""}
                  </p>
                </div>
                <Badge tone={done ? "success" : "warning"}>
                  {done ? "RESULT_UPLOADED" : "ORDERED"}
                </Badge>
              </div>

              {done ? (
                <p className="mt-2 text-sm text-emerald-700">
                  Result uploaded — visible in the patient record.
                </p>
              ) : (
                <form
                  action={(fd) =>
                    startTransition(async () => {
                      const file = fd.get("file");
                      if (!(file instanceof File) || file.size === 0) {
                        setError("Choose a file to upload");
                        return;
                      }
                      if (file.size > MAX_MB * 1024 * 1024) {
                        setError(`File exceeds the ${MAX_MB} MB limit`);
                        return;
                      }
                      const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
                      if (!ACCEPTED.includes(ext)) {
                        setError("Only PDF, PNG and JPEG files are accepted");
                        return;
                      }
                      const result = await uploadLabResultAction(order.id, fd);
                      if (result.ok) {
                        setError(null);
                        setUploadedIds((ids) => [...ids, order.id]);
                        router.refresh();
                      } else {
                        setError(result.error ?? "Upload failed");
                      }
                    })
                  }
                  className="mt-3 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="file"
                    name="file"
                    required
                    accept={ACCEPTED.join(",")}
                    className="text-sm"
                  />
                  <input
                    name="summary"
                    placeholder="Optional summary"
                    className="w-56 rounded-md border border-slate-300 px-2 py-1 text-sm"
                  />
                  <Button type="submit" disabled={pending}>
                    Upload result
                  </Button>
                </form>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
