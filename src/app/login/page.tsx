import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { signIn } from "@/auth";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>HIMS — Sign in</CardTitle>
          <p className="text-sm text-slate-600">
            Hospital Information Management System (Doctor module MVP)
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            action={async () => {
              "use server";
              await signIn("keycloak", {
                // Role-based landing via middleware/root page: each role
                // goes to its own home (DOCTOR → Doctor module,
                // NURSE → /nurse, ADMIN → /admin, ...).
                redirectTo: "/",
              });
            }}
          >
            <Button type="submit" className="w-full">
              Continue with Keycloak
            </Button>
          </form>
          <div className="rounded-md bg-slate-100 p-3 text-xs text-slate-700">
            <p className="font-medium">Demo users (realm: hims)</p>
            <p>doctor / doctor — DOCTOR (Doctor module)</p>
            <p>nurse / nurse — NURSE (lands on Nurse home)</p>
            <p>admin / admin — ADMIN (lands on Admin home)</p>
            <p>reception / reception — RECEPTIONIST (Front Desk)</p>
            <p>pharmacist / pharmacist — PHARMACIST (Pharmacy)</p>
            <p>labtech / labtech — LAB_TECH (Diagnostics)</p>
            <p className="text-slate-500">
              New users need a realm role (DOCTOR/NURSE/ADMIN/…) in the hims
              realm, assigned under Users → Role mappings.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}