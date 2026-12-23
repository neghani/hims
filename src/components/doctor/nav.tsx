import Link from "next/link";
import { cn } from "@/modules/shared/cn";

const links = [
  { href: "/doctor/current-appointments", label: "Current queue" },
  { href: "/doctor/my-appointments", label: "My appointments" },
  { href: "/doctor/follow-ups", label: "Next visit" },
  { href: "/doctor/admitted-patients", label: "Admitted patients" },
];

export function DoctorNav({ pathname }: { pathname: string }) {
  return (
    <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium",
            pathname.startsWith(link.href)
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200",
          )}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}