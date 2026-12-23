import { RoleHome } from "@/components/role-home";
import { requireRole } from "@/modules/security/guards";
import { redirect } from "next/navigation";

export default async function NursePage() {
  try {
    const session = await requireRole("NURSE");
    return (
      <RoleHome
        title="Nurse module"
        description="Nursing workspace. Landing here is based on your NURSE role — not the Doctor module."
        userName={session.user?.name}
        email={session.user?.email}
        roles={session.roles}
      />
    );
  } catch {
    redirect("/");
  }
}