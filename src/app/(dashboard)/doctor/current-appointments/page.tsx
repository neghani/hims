import { QueuePanel } from "@/components/doctor/queue-panel";

export default function CurrentAppointmentsPage() {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-semibold text-slate-900">Current appointments</h2>
      <p className="text-sm text-slate-600">
        Live queue for today — check patients in and open the consultation workspace.
      </p>
      <QueuePanel />
    </section>
  );
}