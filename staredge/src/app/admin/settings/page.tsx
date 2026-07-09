"use client";

import { useEffect, useState } from "react";
import { Power, Cpu, MemoryStick, Database, Clock } from "lucide-react";
import { adminApi, type Performance, type Maintenance } from "@/lib/adminApi";
import { CreditCard, FileText, Landmark, Store, Bell, Shield, Percent, KeyRound, Calendar, MapPin } from "lucide-react";

const SETTINGS = [
  { icon: CreditCard, title: "Subscription Plans", desc: "Configure tiers, pricing and limits." },
  { icon: FileText, title: "Proposal & Design Credits", desc: "Per-plan generation quotas." },
  { icon: Landmark, title: "Loan Partners", desc: "SIDBI, Aerem, Solfin, Ecofy and more." },
  { icon: Store, title: "Vendor Categories", desc: "Marketplace taxonomy." },
  { icon: Bell, title: "Notification & Email Templates", desc: "System + WhatsApp messaging." },
  { icon: Shield, title: "Roles & Permissions", desc: "Admin team access control." },
  { icon: Percent, title: "Taxes & GST", desc: "Default GST rates and slabs." },
  { icon: KeyRound, title: "API Keys", desc: "Payment gateway and integration keys." },
  { icon: Calendar, title: "Calendly Integration", desc: "Demo booking configuration." },
  { icon: MapPin, title: "Maps API", desc: "Geocoding & satellite imagery keys." },
];

export default function AdminSettingsPage() {
  const [perf, setPerf] = useState<Performance | null>(null);
  const [maint, setMaint] = useState<Maintenance | null>(null);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void adminApi.performance().then(setPerf).catch(() => {});
    void adminApi.maintenance().then(setMaint).catch(() => {});
    const iv = setInterval(() => void adminApi.performance().then(setPerf).catch(() => {}), 15000);
    return () => clearInterval(iv);
  }, []);

  const toggleMaintenance = async () => {
    if (!maint) return;
    const next = !maint.maintenanceMode;
    if (next && !confirm("Enable maintenance mode? Tenants will see a maintenance banner.")) return;
    setSaving(true);
    try {
      const updated = await adminApi.setMaintenance({ maintenanceMode: next, maintenanceMessage: maint.maintenanceMessage });
      setMaint(updated);
      setMsg(next ? "Maintenance mode ON" : "Maintenance mode OFF");
    } finally {
      setSaving(false);
    }
  };

  const meters = perf
    ? [
        { icon: Cpu, label: "CPU Load", value: `${perf.loadPct}%`, pct: perf.loadPct, sub: `${perf.loadAvg1} avg · ${perf.cpuCores} cores` },
        { icon: MemoryStick, label: "Memory", value: `${perf.memUsedPct}%`, pct: perf.memUsedPct, sub: `${perf.memUsedMb} / ${perf.memTotalMb} MB` },
        { icon: Database, label: "Database", value: perf.database, pct: perf.database === "healthy" ? 100 : 0, sub: perf.databaseState },
        { icon: Clock, label: "Uptime", value: `${Math.floor(perf.uptimeSeconds / 3600)}h ${Math.floor((perf.uptimeSeconds % 3600) / 60)}m`, pct: 100, sub: perf.node },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">System Settings & Performance</h1>
        <p className="text-sm text-slate-400">Platform health, maintenance mode, and configuration</p>
      </div>

      {/* Performance */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {meters.map((m) => (
          <div key={m.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="mb-2 flex items-center gap-2 text-slate-300">
              <m.icon className="h-4 w-4 text-brand-green" />
              <span className="text-xs font-bold uppercase tracking-wide">{m.label}</span>
            </div>
            <p className="text-xl font-extrabold capitalize text-white">{m.value}</p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
              <div className={`h-full rounded-full ${m.pct > 85 ? "bg-rose-500" : m.pct > 60 ? "bg-amber-500" : "bg-brand-gradient"}`} style={{ width: `${m.pct}%` }} />
            </div>
            <p className="mt-1.5 text-[10px] text-slate-500">{m.sub}</p>
          </div>
        ))}
        {!perf && <p className="text-sm text-slate-500">Loading performance…</p>}
      </div>

      {/* Maintenance mode */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${maint?.maintenanceMode ? "bg-rose-500/15 text-rose-400" : "bg-white/5 text-slate-400"}`}>
              <Power className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-white">Maintenance Mode</h3>
              <p className="text-xs text-slate-400">
                {maint?.maintenanceMode ? "Tenants currently see a maintenance banner." : "Show a maintenance banner across all tenant dashboards."}
              </p>
            </div>
          </div>
          <button
            onClick={() => void toggleMaintenance()}
            disabled={saving || !maint}
            className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${maint?.maintenanceMode ? "bg-rose-500" : "bg-white/15"}`}
            aria-label="Toggle maintenance mode"
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${maint?.maintenanceMode ? "left-6" : "left-1"}`} />
          </button>
        </div>
        {msg && <p className="mt-3 text-xs font-semibold text-brand-green">{msg}</p>}
      </div>

      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-sm text-amber-300">
        The configuration surfaces below are scaffolded. Each needs its own settings model & forms — build them out as the platform grows.
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SETTINGS.map((s) => (
          <div key={s.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-3 inline-flex rounded-xl bg-white/5 p-2.5 text-brand-green">
              <s.icon className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-white">{s.title}</h3>
            <p className="mt-1 text-sm text-slate-400">{s.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
