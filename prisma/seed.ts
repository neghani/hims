import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { admitPatient } from "../src/modules/clinical/admissions/service";
import { bookAppointment } from "../src/modules/clinical/appointments/service";
import {
  AppointmentStatus,
  BedStatus,
  LabOrderStatus,
  PrescriptionStatus,
  PrismaClient,
  StaffRole,
} from "../src/generated/prisma/client";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  await prisma.outboxEvent.deleteMany();
  await prisma.clinicalScore.deleteMany();
  await prisma.vitalRecord.deleteMany();
  await prisma.labResult.deleteMany();
  await prisma.labOrder.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.followUp.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.admission.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.bed.deleteMany();
  await prisma.ward.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.department.deleteMany();
  await prisma.hospital.deleteMany();
  await prisma.drug.deleteMany();

  const hospital = await prisma.hospital.create({
    data: {
      name: "City General Hospital",
      code: "CGH",
      address: "100 Main Road, Chennai",
    },
  });

  const medicine = await prisma.department.create({
    data: {
      hospitalId: hospital.id,
      name: "General Medicine",
      code: "MED",
    },
  });

  const doctor = await prisma.employee.create({
    data: {
      keycloakSub: "seed-doctor-sub",
      email: "doctor@hims.local",
      firstName: "Arun",
      lastName: "Sharma",
      role: StaffRole.DOCTOR,
      departmentId: medicine.id,
      qualification: "MD (General Medicine)",
    },
  });

  await prisma.employee.create({
    data: {
      keycloakSub: "seed-nurse-sub",
      email: "nurse@hims.local",
      firstName: "Priya",
      lastName: "Nair",
      role: StaffRole.NURSE,
      departmentId: medicine.id,
    },
  });

  await prisma.employee.create({
    data: {
      keycloakSub: "seed-reception-sub",
      email: "reception@hims.local",
      firstName: "Meera",
      lastName: "Rajan",
      role: StaffRole.RECEPTIONIST,
      departmentId: medicine.id,
    },
  });

  const pharmacist = await prisma.employee.create({
    data: {
      keycloakSub: "seed-pharmacist-sub",
      email: "pharmacist@hims.local",
      firstName: "Vikram",
      lastName: "Das",
      role: StaffRole.PHARMACIST,
      departmentId: medicine.id,
    },
  });

  await prisma.employee.create({
    data: {
      keycloakSub: "seed-labtech-sub",
      email: "labtech@hims.local",
      firstName: "Sana",
      lastName: "Fatima",
      role: StaffRole.LAB_TECH,
      departmentId: medicine.id,
    },
  });

  const receptionist = await prisma.employee.findUniqueOrThrow({
    where: { email: "reception@hims.local" },
  });
  const bookingActor = { employeeId: receptionist.id, role: StaffRole.RECEPTIONIST };

  const ward = await prisma.ward.create({
    data: {
      hospitalId: hospital.id,
      departmentId: medicine.id,
      name: "Ward A",
      code: "WA",
    },
  });

  const bed1 = await prisma.bed.create({
    data: { wardId: ward.id, label: "A-01", status: BedStatus.OCCUPIED },
  });
  await prisma.bed.create({
    data: { wardId: ward.id, label: "A-02", status: BedStatus.AVAILABLE },
  });

  const patients = await Promise.all([
    prisma.patient.create({
      data: {
        mrn: "MRN-1001",
        firstName: "Kavya",
        lastName: "Menon",
        dateOfBirth: new Date("1988-04-12"),
        gender: "F",
        phone: "+91-9000000001",
      },
    }),
    prisma.patient.create({
      data: {
        mrn: "MRN-1002",
        firstName: "Rahul",
        lastName: "Verma",
        dateOfBirth: new Date("1975-09-03"),
        gender: "M",
        phone: "+91-9000000002",
      },
    }),
    prisma.patient.create({
      data: {
        mrn: "MRN-1003",
        firstName: "Sneha",
        lastName: "Iyer",
        dateOfBirth: new Date("1992-01-20"),
        gender: "F",
        phone: "+91-9000000003",
      },
    }),
  ]);

  const today = new Date();
  const at = (hour: number, minute = 0) => {
    const d = new Date(today);
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  const appt1 = await bookAppointment({
    patientId: patients[0].id,
    doctorId: doctor.id,
    scheduledAt: at(9, 0),
    reason: "Fever and cough",
    bookedBy: bookingActor,
  });

  await bookAppointment({
    patientId: patients[1].id,
    doctorId: doctor.id,
    scheduledAt: at(9, 30),
    reason: "Diabetes follow-up",
    bookedBy: bookingActor,
  });

  await bookAppointment({
    patientId: patients[2].id,
    doctorId: doctor.id,
    scheduledAt: at(10, 0),
    reason: "Chest pain evaluation",
    bookedBy: bookingActor,
  });

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(11, 0, 0, 0);

  await prisma.appointment.create({
    data: {
      patientId: patients[0].id,
      doctorId: doctor.id,
      scheduledAt: yesterday,
      status: AppointmentStatus.COMPLETED,
      reason: "Routine review",
      completedAt: yesterday,
    },
  });

  await prisma.followUp.create({
    data: {
      appointmentId: appt1.id,
      patientId: patients[0].id,
      doctorId: doctor.id,
      followUpAt: new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000),
      reason: "Review lab results",
      reminderLeadDays: 2,
    },
  });

  await admitPatient({
    patientId: patients[1].id,
    attendingDoctorId: doctor.id,
    wardId: ward.id,
    bedId: bed1.id,
    treatmentPlan: "IV antibiotics, daily vitals, chest physiotherapy",
  });

  await prisma.drug.createMany({
    data: [
      { code: "PARA500", name: "Paracetamol", form: "Tablet", strength: "500mg" },
      { code: "AMOX500", name: "Amoxicillin", form: "Capsule", strength: "500mg" },
      { code: "METF500", name: "Metformin", form: "Tablet", strength: "500mg" },
    ],
  });

  const paracetamol = await prisma.drug.findUniqueOrThrow({
    where: { code: "PARA500" },
  });

  // One pending prescription and one pending lab order so the Pharmacy and
  // Diagnostics pages have data on first login.
  await prisma.prescription.create({
    data: {
      patientId: patients[0].id,
      doctorId: doctor.id,
      drugId: paracetamol.id,
      dosage: "500mg",
      frequency: "3 times a day",
      durationDays: 5,
      instructions: "After food, for fever",
      status: PrescriptionStatus.ISSUED,
    },
  });

  await prisma.labOrder.create({
    data: {
      patientId: patients[2].id,
      orderedById: doctor.id,
      testCode: "CBC",
      testName: "Complete Blood Count",
      notes: "Chest pain workup",
      status: LabOrderStatus.ORDERED,
    },
  });

  void pharmacist;

  console.log(
    "Seed complete: hospital, staff (all roles), patients, appointments, admission, drugs, prescription, lab order",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });