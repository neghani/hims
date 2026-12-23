import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/auth";
import { logoutAction } from "@/modules/security/logout-action";
import Link from "next/link";

const MESSAGES: Record<string, string> = {
  "no-roles":
    "You are signed in to Keycloak but have no HIMS application roles (DOCTOR, NURSE, ADMIN, etc.). Ask an administrator to assign a realm role in the hims realm.",
  "doctor-required":
    "This area is for users with the DOCTOR role. Your account has other roles but cannot open the Doctor module yet.",
  "no-module":
    "Your roles are recognized, but no module is available for your account in this MVP (only the Doctor module is implemented).",
  AccessDenied:
    "Signed in to Keycloak but no valid HIMS roles were found on your account. An administrator must assign a realm role — then sign out below and sign in again so the new roles take effect.",
};

export default async function UnauthorizedPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; error?: string }>;
}) {
  const { reason, error } = await searchParams;
  const key = reason ?? error ?? "no-roles";
  const message = MESSAGES[key] ?? MESSAGES["no-roles"];

  const session = await auth().catch(() => null);
  const hasSession = session != null;
  const signedInEmail = session?.user?.email ?? null;
  const sessionRoles = session?.roles ?? [];

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>Access not allowed</CardTitle>
          <p className="text-sm text-slate-600">
            HIMS uses role-based access. Empty or wrong roles never grant module
            access.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-800">
            {message}
          </p>

          {(signedInEmail || sessionRoles.length > 0) && (
            <p className="text-sm text-slate-700">
              {signedInEmail && (
                <>
                  Signed in as <span className="font-medium">{signedInEmail}</span>
                  {" · "}
                </>
              )}
              Roles in this session:{" "}
              <span className="font-medium">
                {sessionRoles.length > 0 ? sessionRoles.join(", ") : "none"}
              </span>
            </p>
          )}

          <div className="space-y-1 text-sm text-slate-700">
            <p className="font-medium">How to fix this</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                In Keycloak admin (<span className="font-medium">realm: hims</span>
                {" "}→ Users → your user → Role mappings), assign a{" "}
                <span className="font-medium">realm role</span> such as DOCTOR.
                In the assign dialog, search by role name — realm roles have no
                client chip. Do not assign <span className="font-medium">account</span>,{" "}
                <span className="font-medium">broker</span> or{" "}
                <span className="font-medium">realm-management</span> client roles;
                they grant nothing in HIMS.
              </li>
              <li>
                Sign out below and sign in again. Sign-out also ends your
                Keycloak session, so the next sign-in picks up the updated
                roles. Signing in again <em>without</em> signing out reuses
                the old SSO session with its frozen roles and lands right
                back here.
              </li>
            </ol>
          </div>

          <form action={logoutAction}>
            <Button type="submit" variant="outline" className="w-full">
              Sign out and sign in again
            </Button>
          </form>
          {/* No "Back to sign in" while signed in: it silently reuses the
              SSO session and loops back to this page. The sign-out button
              above is the way back to the login form. */}
          {!hasSession && (
            <Link href="/login" className="block text-center text-sm text-slate-600 underline">
              Back to sign in
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
}