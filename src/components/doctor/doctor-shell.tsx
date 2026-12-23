"use client";

import { DoctorNav } from "@/components/doctor/nav";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/modules/security/logout-action";
import { usePathname } from "next/navigation";
import { ReactNode } from "react";

export function DoctorShell({
  children,
  userName,
}: {
  children: ReactNode;
  userName?: string | null;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              HIMS Doctor
            </p>
            <h1 className="text-lg font-semibold text-slate-900">
              {userName ?? "Consultant"}
            </h1>
          </div>
          <form action={logoutAction}>
            <Button variant="outline" type="submit">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <DoctorNav pathname={pathname} />
        {children}
      </main>
    </div>
  );
}