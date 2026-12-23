"use client";

import {
  completeConsultationAction,
  issuePrescriptionAction,
  orderLabTestAction,
  recordVitalsAction,
  scheduleFollowUpAction,
} from "@/app/(dashboard)/doctor/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LAB_TESTS } from "@/modules/diagnostics/catalog";
import Link from "next/link";
import { useTransition } from "react";

export type VisitPrescription = {
  id: string;
  drugName: string;
  drugCode: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  instructions: string | null;
  status: string;
};

export type VisitLabOrder = {
  id: string;
  testCode: string;
  testName: string;
  notes: string | null;
  status: string;
  patientId: string;
  resultCount: number;
};

export function ConsultationPanel({
  appointmentId,
  patientId,
  patientName,
  drugs,
  prescriptions,
  labOrders,
}: {
  appointmentId: string;
  patientId: string;
  patientName: string;
  drugs: { id: string; code: string; name: string; strength: string | null }[];
  prescriptions: VisitPrescription[];
  labOrders: VisitLabOrder[];
}) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Vitals & clinical scores</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={(fd) =>
              startTransition(async () => {
                await recordVitalsAction(patientId, fd);
              })
            }
            className="grid grid-cols-2 gap-3"
          >
            <Field label="RR (/min)" name="respiratoryRate" />
            <Field label="SpO₂ (%)" name="spo2" />
            <Field label="Temp (°C)" name="temperature" />
            <Field label="Systolic BP" name="systolicBp" />
            <Field label="Heart rate" name="heartRate" />
            <Field label="Consciousness" name="consciousness" placeholder="alert" />
            <Field label="GCS eye (1-4)" name="gcsEye" />
            <Field label="GCS verbal (1-5)" name="gcsVerbal" />
            <Field label="GCS motor (1-6)" name="gcsMotor" />
            <Field label="PaO₂/FiO₂" name="pao2FiO2" />
            <Field label="Platelets" name="platelets" />
            <Field label="Bilirubin" name="bilirubin" />
            <Field label="MAP" name="mapScore" />
            <Field label="Creatinine" name="creatinine" />
            <Field label="Urine output (ml/24h)" name="urineOutput" />
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="supplementalO2" /> Supplemental O₂
            </label>
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="vasopressors" /> Vasopressors
            </label>
            <div className="col-span-2 flex gap-2">
              <Button type="submit" disabled={pending}>
                Save vitals & calculate scores
              </Button>
              <Link
                href={`/doctor/patients/${patientId}/clinical-scores`}
                className="inline-flex items-center rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                View score trends
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      <ConsultationSidePanels
        patientId={patientId}
        patientName={patientName}
        drugs={drugs}
        prescriptions={prescriptions}
        labOrders={labOrders}
        pending={pending}
        onComplete={() =>
          startTransition(async () => {
            await completeConsultationAction(appointmentId);
          })
        }
        onFollowUp={(fd: FormData) =>
          startTransition(async () => {
            await scheduleFollowUpAction(appointmentId, fd);
          })
        }
        onPrescription={(fd: FormData) =>
          startTransition(async () => {
            await issuePrescriptionAction(appointmentId, patientId, fd);
          })
        }
        onLabOrder={(fd: FormData) =>
          startTransition(async () => {
            await orderLabTestAction(appointmentId, patientId, fd);
          })
        }
      />
    </div>
  );
}

function ConsultationSidePanels({
  patientId,
  patientName,
  drugs,
  prescriptions,
  labOrders,
  pending,
  onComplete,
  onFollowUp,
  onPrescription,
  onLabOrder,
}: {
  patientId: string;
  patientName: string;
  drugs: { id: string; code: string; name: string; strength: string | null }[];
  prescriptions: VisitPrescription[];
  labOrders: VisitLabOrder[];
  pending: boolean;
  onComplete: () => void;
  onFollowUp: (fd: FormData) => void;
  onPrescription: (fd: FormData) => void;
  onLabOrder: (fd: FormData) => void;
}) {
  const inputClass =
    "mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>Prescriptions for this visit</CardTitle>
          <Link
            href={`/doctor/patients/${patientId}`}
            className="text-sm text-slate-600 underline"
          >
            Patient record →
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {prescriptions.length > 0 && (
            <ul className="space-y-2 text-sm">
              {prescriptions.map((rx) => (
                <li
                  key={rx.id}
                  className="rounded-md border border-slate-200 p-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {rx.drugName} ({rx.drugCode})
                    </span>
                    <Badge>{rx.status}</Badge>
                  </div>
                  <p className="text-slate-600">
                    {rx.dosage} · {rx.frequency} · {rx.durationDays} day(s)
                  </p>
                  {rx.instructions && (
                    <p className="text-slate-500">{rx.instructions}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form action={onPrescription} className="space-y-3">
            <p className="text-sm font-medium text-slate-700">Issue new prescription</p>
            <label className="block text-sm">
              Drug
              <select
                name="drugId"
                required
                className={inputClass}
                defaultValue=""
              >
                <option value="" disabled>
                  Select…
                </option>
                {drugs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code}){d.strength ? ` ${d.strength}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm">
                Dosage
                <input
                  name="dosage"
                  required
                  className={inputClass}
                  placeholder="500mg"
                />
              </label>
              <label className="block text-sm">
                Frequency
                <input
                  name="frequency"
                  required
                  className={inputClass}
                  placeholder="3 times a day"
                />
              </label>
              <label className="block text-sm">
                Duration (days)
                <input
                  type="number"
                  name="durationDays"
                  required
                  min={1}
                  max={365}
                  defaultValue={5}
                  className={inputClass}
                />
              </label>
              <label className="block text-sm">
                Instructions
                <input
                  name="instructions"
                  className={inputClass}
                  placeholder={`Directions for ${patientName}`}
                />
              </label>
            </div>
            <Button type="submit" disabled={pending}>
              Issue prescription
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Lab orders for this visit</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {labOrders.length > 0 && (
            <ul className="space-y-2 text-sm">
              {labOrders.map((order) => (
                <li
                  key={order.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-slate-200 p-2"
                >
                  <div>
                    <span className="font-medium">{order.testCode}</span>
                    <span className="text-slate-600"> — {order.testName}</span>
                    {order.resultCount > 0 && (
                      <p className="text-xs text-slate-500">
                        Result uploaded — see patient record
                      </p>
                    )}
                  </div>
                  <Badge>{order.status.replaceAll("_", " ")}</Badge>
                </li>
              ))}
            </ul>
          )}
          <form action={onLabOrder} className="space-y-3">
            <p className="text-sm font-medium text-slate-700">Order a lab test</p>
            <label className="block text-sm">
              Test
              <select
                name="testCode"
                required
                className={inputClass}
                defaultValue=""
              >
                <option value="" disabled>
                  Select test…
                </option>
                {LAB_TESTS.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.code} — {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              Notes
              <input
                name="notes"
                className={inputClass}
                placeholder="Clinical context for the lab"
              />
            </label>
            <Button type="submit" disabled={pending}>
              Order lab test
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Schedule next visit</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={onFollowUp} className="space-y-3">
            <label className="block text-sm">
              Follow-up date/time
              <input
                type="datetime-local"
                name="followUpAt"
                required
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              Reason
              <input
                name="reason"
                className={inputClass}
                placeholder={`Follow-up for ${patientName}`}
              />
            </label>
            <label className="block text-sm">
              Reminder lead (days)
              <input
                type="number"
                name="reminderLeadDays"
                defaultValue={1}
                min={0}
                className={inputClass}
              />
            </label>
            <Button type="submit" disabled={pending}>
              Schedule follow-up
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Complete consultation</CardTitle>
        </CardHeader>
        <CardContent>
          <Button type="button" disabled={pending} onClick={onComplete}>
            Mark visit completed
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  name,
  placeholder,
}: {
  label: string;
  name: string;
  placeholder?: string;
}) {
  return (
    <label className="text-sm">
      {label}
      <input
        name={name}
        placeholder={placeholder}
        className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5"
      />
    </label>
  );
}
