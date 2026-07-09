"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, ShieldCheck, Download } from "lucide-react";
import { adminApi, downloadExport, relativeTime, type AuditEntry } from "@/lib/adminApi";

const CATEGORIES = ["", "auth", "security", "user", "billing", "campaign", "system"];

const catCls: Record<string, string> = {
  security: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  auth: "border-brand-blue/30 bg-brand-blue/10 text-brand-blue",
  billing: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  campaign: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  user: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  system: "border-white/15 bg-white/5 text-slate-300",
};

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLogs(await adminApi.audit({ search: search || undefined, category: category || undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load logs");
    } finally {
      setLoading(false);
    }
  }, [search, category]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
            <ShieldCheck className="h-6 w-6 text-brand-green" /> Audit Logs
          </h1>
          <p className="text-sm text-slate-400">Every important action — append-only, never deleted</p>
        </div>
        <button
          onClick={() => void downloadExport("audit")}
          className="flex items-center gap-1.5 self-start rounded-xl border border-white/10 px-3.5 py-2 text-sm font-bold text-slate-200 hover:border-white/30"
        >
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, actor, target…"
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-brand-green"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm capitalize text-white outline-none focus:border-brand-green"
        >
          {CATEGORIES.map((c) => (
            <option key={c || "all"} value={c} className="bg-ink-2">{c || "All categories"}</option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading logs…</div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No audit entries match.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">When</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Target</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {logs.map((l) => (
                  <tr key={l._id} className="transition hover:bg-white/[0.03]">
                    <td className="px-4 py-3 text-xs text-slate-400" title={new Date(l.at).toLocaleString()}>{relativeTime(l.at)}</td>
                    <td className="px-4 py-3">
                      <p className="text-white">{l.actorEmail || "system"}</p>
                      <p className="text-[10px] text-slate-500">{l.actorRole}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-200">{l.action}</td>
                    <td className="px-4 py-3 text-slate-300">{l.targetLabel || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${catCls[l.category] || catCls.system}`}>
                        {l.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{l.ip || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
