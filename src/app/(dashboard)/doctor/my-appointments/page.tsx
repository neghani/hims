import {
  AppointmentsView,
  type AppointmentCard,
} from "@/components/doctor/appointments-view";
import { cancelAppointmentAction } from "@/app/(dashboard)/doctor/actions";
import { listDoctorAppointments } from "@/modules/clinical/appointments/service";
import { requireDoctor } from "@/modules/security/guards";

export default async function MyAppointmentsPage() {
  const session = await requireDoctor();
  const doctorId = session.employeeId!;
  const now = new Date();
  const from = new Date(now);
  from.setDate(from.getDate() - 7);
  const to = new Date(now);
  to.setDate(to.getDate() + 14);

  const appointments = await listDoctorAppointments(doctorId, from, to);

  const cards: AppointmentCard[] = appointments.map((appt) => ({
    id: appt.id,
    status: appt.status,
    scheduledAt: appt.scheduledAt.toISOString(),
    reason: appt.reason,
    patientName: `${appt.patient.firstName} ${appt.patient.lastName}`,
    mrn: appt.patient.mrn,
    patientId: appt.patientId,
    cancelReason: appt.cancelReason,
  }));

  return (
    <AppointmentsView appointments={cards} onCancel={cancelAppointmentAction} />
  );
}
