"use client";

import { Link } from "@heroui/react";
import { Separator } from "@heroui/react";
import { cn } from "@heroui/react";
import { usePathname } from "next/navigation";
import type { Role } from "@prisma/client";
import { useClientContext } from "@/components/providers/ClientProvider";
import {
  AppWindow,
  Brain,
  BriefcaseBusiness,
  CalendarDays,
  FileText,
  Gauge,
  Globe,
  Hash,
  MessageSquareText,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

type NavItem = { href: string; label: string; icon: React.ReactNode };

const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: <Gauge className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/content", label: "Content", icon: <FileText className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/content/meta", label: "Meta Tags", icon: <Hash className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/content/social", label: "Social Hub", icon: <MessageSquareText className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/content/refresh", label: "Refresh Queue", icon: <RefreshCw className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/calendar", label: "Calendar", icon: <CalendarDays className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/keywords", label: "Keywords", icon: <Sparkles className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/templates", label: "Templates", icon: <AppWindow className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/brand-voice", label: "Brand Voice", icon: <Globe className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/business-context", label: "Business Info", icon: <BriefcaseBusiness className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/settings", label: "Settings", icon: <Settings className="size-[18px]" strokeWidth={1.9} /> },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin/clients", label: "Clients", icon: <Users className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/admin/users", label: "Users", icon: <Users className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/admin/assignments", label: "Assignments", icon: <ShieldCheck className="size-[18px]" strokeWidth={1.9} /> },
  { href: "/admin/memory", label: "Client Memory", icon: <Brain className="size-[18px]" strokeWidth={1.9} /> },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  if (href === "/content") {
    return pathname === "/content" || pathname.startsWith("/content/generate");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavRow({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActivePath(pathname, item.href);
  return (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium no-underline outline-none transition-colors hover:no-underline",
        active
          ? "bg-[var(--seo-accent)] text-white shadow-sm"
          : "text-[var(--seo-mute)] hover:bg-slate-100 hover:text-[var(--seo-ink)]",
      )}
    >
      <span className={cn("shrink-0 opacity-90", active ? "text-white" : "")}>{item.icon}</span>
      <span className="flex items-center gap-2">
        {item.label}
      </span>
    </Link>
  );
}

type SidebarProps = {
  role: Role;
};

export function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname() ?? "";
  const { activeClient } = useClientContext();
  const needsBrandVoice = Boolean(activeClient && activeClient.hasBrandVoice === false);
  const needsBusiness = Boolean(activeClient && activeClient.hasBusinessContext === false);

  return (
    <aside className="hidden w-max min-h-0 shrink-0 self-stretch overflow-hidden border-r border-[var(--seo-border)] bg-[var(--seo-panel)] md:sticky md:top-14 md:flex md:h-[calc(100dvh-3.5rem)] md:min-h-0 md:flex-col">
      <nav className="grid w-max grid-cols-1 gap-1 p-3 pt-4" aria-label="Main">
        {MAIN_NAV.map((item) => {
          const showDot =
            (item.href === "/brand-voice" && needsBrandVoice) ||
            (item.href === "/business-context" && needsBusiness);
          const icon = (
            <span className="relative shrink-0">
              {item.icon}
              {showDot ? (
                <span className="absolute -right-1 -top-1 size-2 rounded-full bg-red-600 ring-2 ring-white" />
              ) : null}
            </span>
          );
          return <NavRow key={item.href} item={{ ...item, icon }} pathname={pathname} />;
        })}
        {role === "ADMIN" ? (
          <>
            <Separator className="my-3 bg-[var(--seo-border)]" />
            <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
              Admin
            </p>
            {ADMIN_NAV.map((item) => (
              <NavRow key={item.href} item={item} pathname={pathname} />
            ))}
          </>
        ) : null}
      </nav>
    </aside>
  );
}
