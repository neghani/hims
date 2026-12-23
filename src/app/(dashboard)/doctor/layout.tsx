import { DoctorShell } from "@/components/doctor/doctor-shell";
import { requireDoctor } from "@/modules/security/guards";
import { redirect } from "next/navigation";
import { ReactNode } from "react";

export default async function DoctorLayout({ children }: { children: ReactNode }) {
  try {
    const session = await requireDoctor();
    return (
      <DoctorShell userName={session.user?.name ?? session.user?.email}>
        {children}
      </DoctorShell>
    );
  } catch {
    redirect("/unauthorized?reason=doctor-required");
  }
}