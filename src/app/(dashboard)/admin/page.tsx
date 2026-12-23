import { RoleHome } from "@/components/role-home";
import { requireRole } from "@/modules/security/guards";
import { redirect } from "next/navigation";

export default async function AdminPage() {
  try {
    const session = await requireRole("ADMIN");
    return (
      <RoleHome
        title="Admin module"
        description="Administration workspace. Landing here is based on your ADMIN role — not the Doctor module."
        userName={session.user?.name}
        email={session.user?.email}
        roles={session.roles}
      />
    );
  } catch {
    redirect("/");
  }
}