"use client";

import { Link } from "@heroui/react";
import { cn } from "@heroui/react";
import { usePathname } from "next/navigation";
import type { Role } from "@prisma/client";
import { useClientContext } from "@/components/providers/ClientProvider";

const MAIN: { href: string; label: string }[] = [
  { href: "/dashboard", label: "Home" },
  { href: "/content", label: "Content" },
  { href: "/content/meta", label: "Meta" },
  { href: "/content/social", label: "Social" },
  { href: "/content/refresh", label: "Refresh" },
  { href: "/calendar", label: "Cal" },
  { href: "/keywords", label: "KW" },
  { href: "/templates", label: "Tpl" },
  { href: "/brand-voice", label: "Voice" },
  { href: "/business-context", label: "Biz" },
  { href: "/settings", label: "Set" },
];

const ADMIN: { href: string; label: string }[] = [
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/assignments", label: "Assign" },
  { href: "/admin/memory", label: "Memory" },
];

function active(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href === "/content") return pathname === "/content" || pathname.startsWith("/content/generate");
  return pathname === href || pathname.startsWith(`${href}/`);
}

type MobileNavProps = { role: Role };

export function MobileNav({ role }: MobileNavProps) {
  const pathname = usePathname() ?? "";
  const { activeClient } = useClientContext();
  const needsVoice = Boolean(activeClient && activeClient.hasBrandVoice === false);
  const needsBiz = Boolean(activeClient && activeClient.hasBusinessContext === false);
  const items = role === "ADMIN" ? [...MAIN, ...ADMIN] : MAIN;

  return (
    <nav
      className="flex gap-1 overflow-x-auto border-b border-[var(--seo-border)] bg-[var(--seo-panel)]/95 px-2 py-2 shadow-sm backdrop-blur-md md:hidden"
      aria-label="Mobile"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium outline-none",
            active(pathname, item.href)
              ? "bg-[var(--seo-accent)]/15 text-[var(--seo-accent-dim)]"
              : "text-[var(--seo-mute)] hover:bg-slate-100 hover:text-[var(--seo-ink)]",
          )}
        >
          <span className="relative">
            {item.label}
            {(item.href === "/brand-voice" && needsVoice) || (item.href === "/business-context" && needsBiz) ? (
              <span className="absolute -right-2 -top-1 size-2 rounded-full bg-red-600" />
            ) : null}
          </span>
        </Link>
      ))}
    </nav>
  );
}
