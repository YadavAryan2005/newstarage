"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  Sparkles,
  Building2,
  Users,
  Mail,
  Megaphone,
  CreditCard,
  ScrollText,
  FileSpreadsheet,
  LifeBuoy,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const NAV = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { label: "Insights", href: "/admin/insights", icon: Sparkles },
  { label: "Companies", href: "/admin/companies", icon: Building2 },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Campaigns", href: "/admin/campaigns", icon: Mail },
  { label: "Announcements", href: "/admin/announcements", icon: Megaphone },
  { label: "Subscriptions", href: "/admin/subscriptions", icon: CreditCard },
  { label: "Audit Logs", href: "/admin/audit", icon: ScrollText },
  { label: "Export", href: "/admin/export", icon: FileSpreadsheet },
  { label: "Support", href: "/admin/support", icon: LifeBuoy },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLogin = pathname === "/admin/login";

  // Guard everything except the login page: only admins may enter.
  useEffect(() => {
    if (isLogin || loading) return;
    if (!user || user.role !== "admin") router.replace("/admin/login");
  }, [isLogin, loading, user, router]);

  // The login page renders without the admin chrome.
  if (isLogin) return <>{children}</>;

  if (loading || !user || user.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink text-slate-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-green border-t-transparent" />
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.replace("/admin/login");
  };

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);

  const Sidebar = (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-white/5 bg-ink-2 text-slate-300">
      <div className="flex items-center gap-2.5 border-b border-white/5 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient">
          <ShieldCheck className="h-5 w-5 text-white" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-extrabold text-white">Staredge One</p>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-green">Super Admin</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV.map(({ label, href, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-brand-gradient text-white shadow-lg"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} /> {label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/5 p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
            {(user.name || user.email)[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{user.name || "Staredge Admin"}</p>
            <p className="truncate text-[10px] text-slate-500">{user.email}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#0b1220] text-white">
      {/* Desktop sidebar */}
      <div className="hidden md:block">{Sidebar}</div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full">{Sidebar}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between border-b border-white/5 bg-ink-2 px-4 py-3 md:px-6">
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-400 hover:text-white md:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
            <span className="flex h-2 w-2 rounded-full bg-brand-green shadow-[0_0_10px_2px_rgba(34,184,90,0.6)]" />
            Live platform monitoring
          </div>
          <Link
            href="/dashboard"
            className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-brand-green/40 hover:text-white"
          >
            Tenant workspace →
          </Link>
        </header>

        <main className="flex-1 overflow-auto bg-[#0b1220] p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
