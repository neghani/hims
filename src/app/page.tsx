import { auth } from "@/auth";
import { homePathForRoles } from "@/modules/security/rbac";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const session = await auth();
  if (!session) {
    redirect("/login");
  }
  const home = homePathForRoles(session.roles ?? []);
  if (home) {
    redirect(home);
  }
  redirect("/unauthorized?reason=no-roles");
}