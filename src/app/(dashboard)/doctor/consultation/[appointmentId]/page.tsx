import { auth } from "@/auth";
import { ConsultationPanel } from "@/components/doctor/consultation-panel";
import { getAppointmentById } from "@/modules/clinical/appointments/service";
import { listLabOrdersForVisit } from "@/modules/diagnostics/service";
import {
  listPrescriptionsForVisit,
  searchDrugs,
} from "@/modules/pharmacy/service";
import { notFound } from "next/navigation";

export default async function ConsultationPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  const session = await auth();
  const doctorId = session!.employeeId!;

  let appointment;
  try {
    appointment = await getAppointmentById(appointmentId, doctorId);
  } catch {
    notFound();
  }

  const [drugs, prescriptions, labOrders] = await Promise.all([
    searchDrugs(),
    listPrescriptionsForVisit(appointment.id),
    listLabOrdersForVisit(appointment.id),
  ]);
  const patientName = `${appointment.patient.firstName} ${appointment.patient.lastName}`;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">{patientName}</h2>
        <p className="text-sm text-slate-600">
          {appointment.status.replaceAll("_", " ")} ·{" "}
          {appointment.reason ?? "Consultation"}
        </p>
      </div>
      <ConsultationPanel
        appointmentId={appointment.id}
        patientId={appointment.patient.id}
        patientName={patientName}
        drugs={drugs}
        prescriptions={prescriptions.map((rx) => ({
          id: rx.id,
          drugName: rx.drug.name,
          drugCode: rx.drug.code,
          dosage: rx.dosage,
          frequency: rx.frequency,
          durationDays: rx.durationDays,
          instructions: rx.instructions,
          status: rx.status,
        }))}
        labOrders={labOrders.map((order) => ({
          id: order.id,
          testCode: order.testCode,
          testName: order.testName,
          notes: order.notes,
          status: order.status,
          patientId: order.patientId,
          resultCount: order.results.length,
        }))}
      />
    </section>
  );
}
