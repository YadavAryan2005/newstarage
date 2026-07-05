"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InteractionStatus, Project } from "@/lib/dashboardApi";
import { SALES_PIPELINE, propertyBadge, projectCode } from "@/lib/pipeline";

// Kanban pipeline board — the primary Manage Projects view, styled to mirror the
// reference dashboard: a bold stage label with a running "<kW> kW (<count>)"
// summary per column, and compact cards. Cards are dragged between columns to
// move a project through the sales pipeline (native HTML5 drag-and-drop, no deps).
type Column = { apiStatus: InteractionStatus; label: string };

const COLUMNS: Column[] = [...SALES_PIPELINE, { apiStatus: "Lost", label: "Lost" }];

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "2-digit", year: "numeric" });
}

export default function PipelineBoard({
  projects,
  onStatusChange,
}: {
  projects: Project[];
  onStatusChange: (id: string, status: InteractionStatus) => void;
}) {
  const router = useRouter();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<InteractionStatus | null>(null);

  const drop = (status: InteractionStatus) => {
    if (dragId) {
      const current = projects.find((p) => p._id === dragId);
      if (current && current.interactionStatus !== status) onStatusChange(dragId, status);
    }
    setDragId(null);
    setOverCol(null);
  };

  return (
    <div className="flex h-full gap-4 overflow-x-auto pb-1">
      {COLUMNS.map((col) => {
        const items = projects.filter((p) => p.interactionStatus === col.apiStatus);
        const totalKw = items.reduce((sum, p) => sum + (p.capacityKw || 0), 0);
        const isOver = overCol === col.apiStatus;
        return (
          <section
            key={col.apiStatus}
            onDragOver={(e) => {
              e.preventDefault();
              if (overCol !== col.apiStatus) setOverCol(col.apiStatus);
            }}
            onDrop={() => drop(col.apiStatus)}
            className={`flex h-full w-[288px] min-w-[288px] flex-col rounded-2xl border bg-slate-50/70 transition-colors ${
              isOver ? "border-brand-green bg-brand-green/5" : "border-slate-200"
            }`}
          >
            {/* Column header */}
            <header className="flex items-center justify-between gap-2 rounded-t-2xl border-b border-slate-200 bg-white px-4 py-3">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink">
                <span className="h-2 w-2 rounded-full bg-brand-gradient" />
                {col.label}
              </h3>
              <span className="whitespace-nowrap text-xs font-semibold text-slate-400">
                {totalKw.toFixed(1)} kW ({items.length})
              </span>
            </header>

            {/* Cards */}
            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {items.length === 0 ? (
                <p className="px-1 py-6 text-center text-xs text-slate-400">
                  {isOver ? "Drop here" : "No projects"}
                </p>
              ) : (
                items.map((p) => (
                  <article
                    key={p._id}
                    draggable
                    onDragStart={() => setDragId(p._id)}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCol(null);
                    }}
                    role="button"
                    tabIndex={0}
                    onClick={() => router.push(`/dashboard/projects/${p._id}`)}
                    onKeyDown={(e) => e.key === "Enter" && router.push(`/dashboard/projects/${p._id}`)}
                    className={`cursor-pointer rounded-xl border border-slate-100 bg-white p-3.5 shadow-sm transition-all hover:border-brand-green/40 ${
                      dragId === p._id ? "opacity-40" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-1 text-sm font-bold text-ink">{p.projectName}</p>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-[10px] font-medium text-slate-400">{formatDate(p.createdAt)}</span>
                        <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${propertyBadge(p.propertyType)}`}>
                          {p.propertyType}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-50 pt-2.5">
                      <span className="font-mono text-[11px] font-semibold text-slate-400">{projectCode(p._id)}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-500">
                          SLT
                        </span>
                        <span className="text-sm font-extrabold text-ink">{p.capacityKw} kW</span>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
