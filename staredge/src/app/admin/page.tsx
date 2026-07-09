"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Building2,
  UserCheck,
  Users,
  Wifi,
  Gift,
  CreditCard,
  Clock3,
  IndianRupee,
  TrendingUp,
  FileText,
  Sun,
  Calculator,
  LineChart as LineIcon,
  FolderKanban,
  ListChecks,
  Landmark,
  Zap,
  Leaf,
  Activity,
  Building,
  UserPlus,
  Bell,
  Radio,
  ServerCog,
} from "lucide-react";
import {
  adminApi,
  formatCompact,
  formatMoney,
  relativeTime,
  type AdminOverview,
  type AdminAnalytics,
  type ActivityItem,
  type AdminGeo,
  type PlatformHealth,
  type DateRange,
} from "@/lib/adminApi";
import { KpiCard, Panel, BarChart, LineChart, DonutChart, RankedBars, Funnel } from "@/components/admin/Charts";

// Leaflet touches window at import time — load the map client-only.
const IndiaMap = dynamic(() => import("@/components/admin/IndiaMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-xl bg-white/[0.02] text-sm text-slate-500">
      Loading map…
    </div>
  ),
});

const RANGES: { id: DateRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
  { id: "year", label: "This Year" },
  { id: "all", label: "All Time" },
];

const REFRESH_MS = 20000; // near real-time polling

const activityIcon = (type: string) => {
  switch (type) {
    case "company":
      return <Building className="h-4 w-4 text-brand-blue" />;
    case "project-done":
      return <FolderKanban className="h-4 w-4 text-brand-green" />;
    case "project":
      return <FolderKanban className="h-4 w-4 text-cyan-400" />;
    case "lead":
      return <UserPlus className="h-4 w-4 text-amber-400" />;
    case "proposal":
      return <FileText className="h-4 w-4 text-violet-400" />;
    case "invoice":
      return <IndianRupee className="h-4 w-4 text-emerald-400" />;
    default:
      return <Activity className="h-4 w-4 text-slate-400" />;
  }
};

export default function AdminDashboardPage() {
  const [range, setRange] = useState<DateRange>("all");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [geo, setGeo] = useState<AdminGeo | null>(null);
  const [health, setHealth] = useState<PlatformHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string>("");

  // Live signals (overview/activity/geo/health) refresh on a timer + range change.
  const refreshLive = useCallback(async (r: DateRange) => {
    const [o, a, g, h] = await Promise.all([
      adminApi.overview(r),
      adminApi.activity(30),
      adminApi.geo(),
      adminApi.health().catch(() => null),
    ]);
    setOverview(o);
    setActivity(a);
    setGeo(g);
    if (h) setHealth(h);
    setLastSync(new Date().toLocaleTimeString("en-IN"));
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setError(null);
      const [, an] = await Promise.all([refreshLive(range), adminApi.analytics()]);
      setAnalytics(an);
    } catch (err) {
      setError(
        err instanceof Error ? `${err.message}. Is the backend running on port 5001?` : "Failed to load admin data"
      );
    } finally {
      setLoading(false);
    }
  }, [range, refreshLive]);

  useEffect(() => {
    void (async () => {
      await loadAll();
    })();
  }, [loadAll]);

  // Poll live signals without a full reload; skip if the tab is hidden.
  useEffect(() => {
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void refreshLive(range).catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [range, refreshLive]);

  const kpis = useMemo(() => {
    if (!overview) return [];
    return [
      { label: "Registered Companies", value: formatCompact(overview.totalCompanies), icon: <Building2 className="h-4 w-4" />, accent: "text-brand-blue" },
      { label: "Active Today", value: formatCompact(overview.activeToday), icon: <UserCheck className="h-4 w-4" />, accent: "text-emerald-400" },
      { label: "Total Users", value: formatCompact(overview.totalUsers), icon: <Users className="h-4 w-4" />, accent: "text-brand-blue" },
      { label: "Online Now", value: formatCompact(overview.onlineNow), icon: <Wifi className="h-4 w-4" />, accent: "text-brand-green", live: true },
      { label: "Free Plan", value: formatCompact(overview.freeUsers), icon: <Gift className="h-4 w-4" />, accent: "text-slate-300" },
      { label: "Paid Subscribers", value: formatCompact(overview.paidUsers), icon: <CreditCard className="h-4 w-4" />, accent: "text-brand-green" },
      { label: "Trial Users", value: formatCompact(overview.trialUsers), icon: <Clock3 className="h-4 w-4" />, accent: "text-amber-400" },
      { label: "MRR", value: formatMoney(overview.mrr), icon: <IndianRupee className="h-4 w-4" />, accent: "text-emerald-400", hint: `ARR ${formatMoney(overview.arr)}` },
      { label: "Proposals", value: formatCompact(overview.totalProposals), icon: <FileText className="h-4 w-4" />, accent: "text-violet-400" },
      { label: "Solar Designs", value: formatCompact(overview.totalDesigns), icon: <Sun className="h-4 w-4" />, accent: "text-amber-400" },
      { label: "BOQs Generated", value: formatCompact(overview.totalBoqs), icon: <Calculator className="h-4 w-4" />, accent: "text-cyan-400" },
      { label: "Financial Analyses", value: formatCompact(overview.totalFinanceAnalyses), icon: <LineIcon className="h-4 w-4" />, accent: "text-brand-blue" },
      { label: "Projects", value: formatCompact(overview.totalProjects), icon: <FolderKanban className="h-4 w-4" />, accent: "text-brand-green" },
      { label: "Leads", value: formatCompact(overview.totalLeads), icon: <UserPlus className="h-4 w-4" />, accent: "text-amber-400" },
      { label: "Tasks", value: formatCompact(overview.totalTasks), icon: <ListChecks className="h-4 w-4" />, accent: "text-violet-400" },
      { label: "Loan Applications", value: formatCompact(overview.loanApplications), icon: <Landmark className="h-4 w-4" />, accent: "text-slate-300" },
      { label: "Capacity Designed", value: `${overview.installedCapacityMw} MW`, icon: <Zap className="h-4 w-4" />, accent: "text-lime-400" },
      { label: "CO₂ Offset / yr", value: `${formatCompact(overview.co2OffsetTonnes)} t`, icon: <Leaf className="h-4 w-4" />, accent: "text-emerald-400" },
    ];
  }, [overview]);

  const quickActions = [
    { label: "Companies", href: "/admin/companies", icon: <Building2 className="h-4 w-4" /> },
    { label: "Users", href: "/admin/users", icon: <Users className="h-4 w-4" /> },
    { label: "Analytics", href: "/admin/analytics", icon: <TrendingUp className="h-4 w-4" /> },
    { label: "Subscriptions", href: "/admin/subscriptions", icon: <CreditCard className="h-4 w-4" /> },
    { label: "Support", href: "/admin/support", icon: <Bell className="h-4 w-4" /> },
    { label: "Settings", href: "/admin/settings", icon: <ServerCog className="h-4 w-4" /> },
  ];

  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-24 text-slate-400">
        <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-brand-green border-t-transparent" />
        <p className="text-sm font-semibold">Loading platform data…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + range filter */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Platform Command Center</h1>
          <p className="flex items-center gap-2 text-sm text-slate-400">
            <Radio className="h-3.5 w-3.5 text-brand-green" /> Live overview of the Staredge One ecosystem
            {lastSync && <span className="text-xs text-slate-600">· synced {lastSync}</span>}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
          {RANGES.map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                range === r.id ? "bg-brand-gradient text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>
      )}

      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      {/* Live India map + geo ranking */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Panel title="Live India Activity" subtitle="Projects & active users by city — marker size reflects volume">
            <div className="overflow-hidden rounded-xl">
              <IndiaMap cities={geo?.cities || []} />
            </div>
          </Panel>
        </div>
        <div className="space-y-5">
          <Panel title="Top States" subtitle="By registered companies">
            <RankedBars data={(geo?.byState || []).slice(0, 6).map((s) => ({ label: s.state || "Unknown", count: s.companies }))} />
          </Panel>
          <Panel title="Busiest Cities" subtitle="By project volume">
            <RankedBars data={(geo?.cities || []).slice(0, 6).map((c) => ({ label: c.city || "Unknown", count: c.projects }))} />
          </Panel>
        </div>
      </div>

      {/* Activity feed + funnel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Panel title="Real-Time Activity" subtitle="Newest platform events first">
            {activity.length === 0 ? (
              <p className="text-sm text-slate-500">No recent activity.</p>
            ) : (
              <ul className="max-h-[380px] space-y-1 overflow-y-auto pr-1">
                {activity.map((a, i) => (
                  <li key={i} className="flex items-start gap-3 rounded-lg px-2 py-2 transition hover:bg-white/[0.03]">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5">
                      {activityIcon(a.type)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-200">{a.title}</p>
                      <p className="text-[11px] text-slate-500">{relativeTime(a.at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="space-y-5">
          <Panel title="Acquisition Funnel" subtitle="Lead → paid customer">
            <Funnel stages={analytics?.funnel || []} />
          </Panel>
          <Panel title="Platform Health">
            <HealthRows health={health} />
          </Panel>
        </div>
      </div>

      {/* Analytics charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Company Registrations" subtitle="New companies, last 6 months">
          <LineChart data={analytics?.registrations || []} />
        </Panel>
        <Panel title="Proposals Generated" subtitle="Last 6 months">
          <BarChart data={analytics?.proposalsSeries || []} format={formatCompact} />
        </Panel>
        <Panel title="Lead Sources">
          <RankedBars data={analytics?.leadSources || []} />
        </Panel>
        <Panel title="Projects by Stage">
          <DonutChart data={(analytics?.projectStages || []).slice(0, 8)} />
        </Panel>
      </div>

      {/* Quick actions */}
      <Panel title="Quick Actions">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {quickActions.map((a) => (
            <Link
              key={a.label}
              href={a.href}
              className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] py-4 text-xs font-semibold text-slate-300 transition hover:border-brand-green/40 hover:text-white"
            >
              <span className="text-brand-green">{a.icon}</span>
              {a.label}
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function HealthRows({ health }: { health: PlatformHealth | null }) {
  const dot = (ok: boolean) => (ok ? "bg-brand-green" : "bg-rose-500");
  const rows = [
    { label: "API", value: health?.api || "—", ok: health?.api === "healthy" },
    { label: "Database", value: health?.database || "—", ok: health?.database === "healthy" },
    { label: "Uptime", value: health ? `${Math.floor(health.uptimeSeconds / 60)}m` : "—", ok: true },
    { label: "Memory", value: health ? `${health.memoryUsedMb} MB` : "—", ok: (health?.memoryUsedMb ?? 0) < 1024 },
    { label: "Node", value: health?.node || "—", ok: true },
  ];
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-slate-300">
            <span className={`h-2 w-2 rounded-full ${dot(r.ok)}`} /> {r.label}
          </span>
          <span className="font-semibold text-white">{r.value}</span>
        </div>
      ))}
    </div>
  );
}
