"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Users, Building2, FolderKanban, FileText, IndianRupee, ShieldCheck } from "lucide-react";
import { downloadExport } from "@/lib/adminApi";

const EXPORTS = [
  { type: "companies", label: "Companies", desc: "All company profiles & plans", icon: Building2 },
  { type: "users", label: "Users", desc: "Accounts with activity", icon: Users },
  { type: "projects", label: "Projects", desc: "Every project across tenants", icon: FolderKanban },
  { type: "proposals", label: "Proposals", desc: "Generated proposals", icon: FileText },
  { type: "revenue", label: "Revenue", desc: "Income ledger entries", icon: IndianRupee },
  { type: "audit", label: "Audit Log", desc: "Admin action history", icon: ShieldCheck },
];

export default function ExportPage() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (type: string) => {
    setBusy(type);
    setError(null);
    try {
      await downloadExport(type);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
          <FileSpreadsheet className="h-6 w-6 text-brand-green" /> Data Export Center
        </h1>
        <p className="text-sm text-slate-400">Download platform data as CSV (opens in Excel / Google Sheets)</p>
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {EXPORTS.map((e) => (
          <button
            key={e.type}
            onClick={() => void run(e.type)}
            disabled={busy !== null}
            className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-left transition hover:border-brand-green/40 disabled:opacity-50"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 text-brand-green">
              <e.icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-white">{e.label}</p>
              <p className="text-xs text-slate-400">{e.desc}</p>
            </div>
            <Download className={`h-4 w-4 shrink-0 ${busy === e.type ? "animate-pulse text-brand-green" : "text-slate-500"}`} />
          </button>
        ))}
      </div>

      <p className="text-xs text-slate-500">PDF/Excel formatting can be layered on top — CSV is the universal baseline every tool imports.</p>
    </div>
  );
}
