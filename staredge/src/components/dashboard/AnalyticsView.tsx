"use client";

import { useMemo } from "react";
import type { Project } from "@/lib/dashboardApi";
import {
  buildExecutionStageStats,
  buildMonthlyRevenueSeries,
  buildPipelineStageStats,
  formatCurrency,
  sumPipelineMetrics,
} from "@/lib/pipeline";

// Analytics tab — lightweight, dependency-free charts (CSS bars) in the app
// theme. Mirrors the mainstaredge EPC analytics without pulling in recharts.
export default function AnalyticsView({ projects }: { projects: Project[] }) {
  const metrics = useMemo(() => sumPipelineMetrics(projects), [projects]);
  const byMonth = useMemo(() => buildMonthlyRevenueSeries(projects), [projects]);
  const stageStats = useMemo(() => buildPipelineStageStats(projects), [projects]);
  const executionStats = useMemo(() => buildExecutionStageStats(projects), [projects]);

  const wonCount = projects.filter((p) => p.interactionStatus === "Won").length;
  const lostCount = projects.filter((p) => p.interactionStatus === "Lost").length;
  const maxRevenue = Math.max(1, ...byMonth.map((m) => m.revenue));

  const cards = [
    { label: "Total projects", value: String(projects.length) },
    { label: "Quoted value", value: formatCurrency(metrics.quotedTotal) },
    { label: "Estimated value", value: formatCurrency(metrics.estimatedTotal) },
    { label: "Won / Lost", value: `${wonCount} / ${lostCount}` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{c.label}</p>
            <p className="mt-1 text-lg font-extrabold text-ink">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pipeline value by month */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <h3 className="font-bold text-ink">Pipeline value by month</h3>
          <p className="mb-5 text-xs text-muted">Projects grouped by created date (last 6 months)</p>
          <div className="flex h-52 items-end justify-between gap-3">
            {byMonth.map((m) => (
              <div key={m.name} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-lg bg-brand-gradient transition-all"
                    style={{ height: `${Math.max(4, (m.revenue / maxRevenue) * 100)}%` }}
                    title={formatCurrency(m.revenue)}
                  />
                </div>
                <span className="text-[11px] font-semibold text-muted">{m.name}</span>
                <span className="text-[10px] text-slate-400">{m.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* By pipeline stage */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <h3 className="mb-5 font-bold text-ink">By pipeline stage</h3>
          <div className="space-y-4">
            {stageStats.map((s) => (
              <div key={s.apiStatus} className="flex items-center gap-3">
                <span className="w-28 shrink-0 truncate text-sm text-muted" title={s.label}>
                  {s.label}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-green" style={{ width: `${s.pct}%` }} />
                </div>
                <span className="w-24 shrink-0 text-right text-xs font-bold text-ink">
                  {s.count} · {formatCurrency(s.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {wonCount > 0 && (
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <h3 className="mb-4 font-bold text-ink">Won projects — execution stage</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {executionStats.map((s) => (
              <div
                key={s.label}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
              >
                <span className="text-sm text-muted">{s.label}</span>
                <span className="text-lg font-extrabold text-brand-green">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
