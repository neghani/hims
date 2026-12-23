import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AppRole } from "@/modules/security/keycloak-roles";
import { logoutAction } from "@/modules/security/logout-action";
import Link from "next/link";

/**
 * Minimal landed home for roles whose full module is not implemented yet
 * (Doctor is the only complete module in this MVP). The redirect here is
 * role-based: each role lands on its own home, not on the Doctor module.
 */
export function RoleHome({
  title,
  description,
  userName,
  email,
  roles,
}: {
  title: string;
  description: string;
  userName?: string | null;
  email?: string | null;
  roles: AppRole[];
}) {
  return (
    <section className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>{title}</CardTitle>
            <p className="mt-1 text-sm text-slate-600">{description}</p>
          </div>
          <form action={logoutAction}>
            <Button variant="outline" type="submit">
              Sign out
            </Button>
          </form>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-700">
          <p>
            Signed in as{" "}
            <span className="font-medium">{userName ?? email ?? "User"}</span>
            {email && userName ? (
              <span className="text-slate-500"> ({email})</span>
            ) : null}
          </p>
          <p>
            Roles: <span className="font-medium">{roles.join(", ")}</span>
          </p>
          {roles.includes("NURSE") && (
            <p className="text-slate-500">
              The Nurse module is a landing placeholder in this build — its
              clinical workflows are not implemented yet.
            </p>
          )}
          {roles.includes("DOCTOR") && (
            <p>
              <Link
                href="/doctor/current-appointments"
                className="font-medium text-slate-900 underline"
              >
                Open Doctor module →
              </Link>
            </p>
          )}
          {roles.includes("RECEPTIONIST") ||
          roles.includes("ADMIN") ? (
            <p>
              <Link
                href="/reception"
                className="font-medium text-slate-900 underline"
              >
                Open Front Desk →
              </Link>
            </p>
          ) : null}
          {roles.includes("PHARMACIST") && (
            <p>
              <Link
                href="/pharmacy"
                className="font-medium text-slate-900 underline"
              >
                Open Pharmacy →
              </Link>
            </p>
          )}
          {roles.includes("LAB_TECH") && (
            <p>
              <Link
                href="/diagnostics"
                className="font-medium text-slate-900 underline"
              >
                Open Diagnostics →
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}