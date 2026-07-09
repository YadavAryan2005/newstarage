"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import NavProgress from "@/components/dashboard/NavProgress";
import { NoticeBell, NoticeBanner } from "@/components/dashboard/TenantNotices";
import { useAuth } from "@/context/AuthContext";
import {
  FolderIcon,
  ClipboardIcon,
  MapPinIcon,
  LayoutIcon,
  CalculatorIcon,
  DropletIcon,
  DollarIcon,
  BookIcon,
  PieIcon,
  SettingsIcon,
  ThumbsUpIcon,
  FileTextIcon,
  UsersIcon,
  ShareIcon,
  SearchIcon,
  CommandIcon,
  LogOutIcon,
  ChevronRightIcon,
  LoaderIcon,
} from "@/components/dashboard/icons";

// Top-nav sections, matching the reference dashboard. The ones this EPC OS
// actually ships are `href`-linked; the rest render dimmed (coming soon).
type NavItem = { label: string; icon: typeof FolderIcon; href?: string };

const NAV: NavItem[] = [
  { label: "Projects", icon: FolderIcon, href: "/dashboard" },
  { label: "Leads", icon: UsersIcon, href: "/dashboard/leads" },
  { label: "Surveys", icon: MapPinIcon, href: "/dashboard/surveys" },
  { label: "Tasks", icon: ClipboardIcon, href: "/dashboard/tasks" },
  { label: "Design", icon: LayoutIcon, href: "/dashboard/design" },
  { label: "Proposals", icon: FileTextIcon, href: "/dashboard/proposals" },
  { label: "BOQ", icon: CalculatorIcon, href: "/dashboard/boq" },
  { label: "Loans", icon: DropletIcon },
  { label: "Finance", icon: DollarIcon, href: "/dashboard/finance" },
  { label: "Books", icon: BookIcon, href: "/dashboard/finance" },
  { label: "Analytics", icon: PieIcon, href: "/dashboard/analytics" },
  { label: "Integrations", icon: ShareIcon, href: "/dashboard/integrations" },
  { label: "Settings", icon: SettingsIcon, href: "/dashboard/profile" },
  { label: "O&M", icon: ThumbsUpIcon },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#eef3f6] text-slate-400">
        <LoaderIcon className="h-8 w-8 text-brand-green" />
      </div>
    );
  }

  const displayName = user.companyName || user.name || "Staredge Solar";
  const initial = (displayName.trim()[0] || "S").toUpperCase();

  const isActive = (href?: string) => {
    if (!href) return false;
    if (href === "/dashboard") {
      return pathname === "/dashboard" || pathname.startsWith("/dashboard/projects");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex h-screen flex-col bg-white text-ink">
        {/* Top bar */}
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 px-4 py-3.5 md:px-6">
          <Link href="/dashboard" aria-label="Staredge dashboard" className="shrink-0">
            <Logo />
          </Link>

          <div className="flex items-center gap-2 md:gap-3">
            {/* Command / search pill */}
            <button className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-brand-green/40 sm:flex">
              <SearchIcon className="h-4 w-4" />
              <span className="flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[10px] text-slate-400 shadow-sm">
                <CommandIcon className="h-3 w-3" /> K
              </span>
            </button>

            <NoticeBell />

            <div
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gradient text-sm font-bold text-white"
              title={displayName}
            >
              {initial}
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-rose-200 hover:text-rose-600"
            >
              <LogOutIcon className="h-4 w-4" /> <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Section nav */}
        <nav className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-100 px-3 py-2.5 md:px-6">
          {NAV.map(({ label, icon: Icon, href }) => {
            const active = isActive(href);
            const base =
              "flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition-colors";
            if (active) {
              return (
                <Link
                  key={label}
                  href={href!}
                  className={`${base} bg-brand-gradient text-white shadow-[0_10px_24px_-12px_rgba(24,100,198,0.7)]`}
                >
                  <Icon className="h-4 w-4" /> {label}
                  <NavProgress />
                </Link>
              );
            }
            if (href) {
              return (
                <Link key={label} href={href} className={`${base} text-muted hover:bg-slate-50 hover:text-ink`}>
                  <Icon className="h-4 w-4" /> {label}
                  <NavProgress />
                </Link>
              );
            }
            return (
              <span
                key={label}
                title="Coming soon"
                className={`${base} cursor-not-allowed text-slate-400`}
              >
                <Icon className="h-4 w-4" /> {label}
              </span>
            );
          })}
          <span className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-white shadow-[0_8px_20px_-10px_rgba(24,100,198,0.8)]">
            <ChevronRightIcon className="h-4 w-4" />
          </span>
        </nav>

        {/* Page content */}
        <main className="flex-1 overflow-auto bg-[#f5f8fb] p-4 md:p-6">
          <NoticeBanner />
          {children}
        </main>
    </div>
  );
}
