"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { listProjects, type Project } from "@/lib/dashboardApi";
import {
  LayoutIcon,
  SunIcon,
  BoxIcon,
  ZapIcon,
  GridIcon,
  SearchIcon,
  ArrowRightIcon,
  LoaderIcon,
  CheckCircleIcon,
  MapPinIcon,
} from "@/components/dashboard/icons";

type DesignFilter = "all" | "designed" | "pending";

// Design fields surfaced per project by the API (workspaceSummary.layout).
const capacityOf = (p: Project) => p.workspaceSummary?.layout.systemSizeKw || p.capacityKw || 0;
const panelsOf = (p: Project) => p.workspaceSummary?.layout.panelCount || 0;
const isDesigned = (p: Project) => Boolean(p.workspaceSummary?.layout.complete);

export default function DesignDashboardPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [filter, setFilter] = useState<DesignFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const rows = await listProjects();
        if (active) setProjects(rows);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const designed = projects.filter(isDesigned);
    return {
      total: projects.length,
      designed: designed.length,
      pending: projects.length - designed.length,
      capacity: projects.reduce((s, p) => s + capacityOf(p), 0),
      panels: projects.reduce((s, p) => s + panelsOf(p), 0),
    };
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter === "designed" && !isDesigned(p)) return false;
      if (filter === "pending" && isDesigned(p)) return false;
      if (q && !`${p.projectName} ${p.contactName} ${p.city}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [projects, filter, search]);

  const cards = [
    { label: "Total Projects", value: stats.total, Icon: GridIcon, tint: "text-brand-blue bg-brand-blue/10" },
    { label: "Designs Completed", value: stats.designed, Icon: CheckCircleIcon, tint: "text-brand-green bg-brand-green/10" },
    { label: "Capacity Designed", value: `${Math.round(stats.capacity).toLocaleString("en-IN")} kW`, Icon: SunIcon, tint: "text-amber-600 bg-amber-50" },
    { label: "Panels Placed", value: stats.panels.toLocaleString("en-IN"), Icon: BoxIcon, tint: "text-violet-600 bg-violet-50" },
  ];

  const FILTERS: { label: string; value: DesignFilter }[] = [
    { label: "All", value: "all" },
    { label: "Designed", value: "designed" },
    { label: "Pending", value: "pending" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink">Solar Design Tool</h1>
        <p className="text-sm text-muted">
          Design rooftops to utility-scale plants — satellite tracing, 3D layout, string design, energy yield & SLD, saved into each project.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(({ label, value, Icon, tint }) => (
          <div key={label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className={`mb-2 flex h-9 w-9 items-center justify-center rounded-lg ${tint}`}>
              <Icon className="h-5 w-5" />
            </div>
            <p className="text-2xl font-extrabold text-ink">{value}</p>
            <p className="text-xs font-semibold text-muted">{label}</p>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                filter === f.value ? "bg-brand-gradient text-white" : "border border-slate-200 text-muted hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects…"
            className="w-56 rounded-full border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-green"
          />
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400"><LoaderIcon className="h-7 w-7 text-brand-green" /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <p className="text-sm font-semibold text-muted">No projects to design yet.</p>
          <Link href="/dashboard" className="btn-primary mt-4 inline-flex text-sm">Go to Projects</Link>
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((p) => {
            const designed = isDesigned(p);
            return (
              <div key={p._id} className="group flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-brand-green/40 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink">{p.projectName}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${designed ? "border-brand-green/25 bg-brand-green/10 text-brand-green" : "border-slate-200 bg-slate-100 text-slate-500"}`}>
                      {designed ? "Designed" : "Not designed"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                    <span className="flex items-center gap-1"><MapPinIcon className="h-3.5 w-3.5" /> {[p.city, p.state].filter(Boolean).join(", ") || "—"}</span>
                    <span>{capacityOf(p)} kW</span>
                    <span>{panelsOf(p)} panels</span>
                    <span>{p.propertyType}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/projects/${p._id}/engineering`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50"
                  >
                    <ZapIcon className="h-3.5 w-3.5" /> Engineering
                  </Link>
                  <Link
                    href={`/dashboard/projects/${p._id}/layout`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <LayoutIcon className="h-3.5 w-3.5" /> {designed ? "Open Designer" : "Start Design"} <ArrowRightIcon className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
