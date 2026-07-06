"use client";

import { useState } from "react";
import {
  LEAD_STAGES,
  STAGE_LABELS,
  priorityBadge,
  type Lead,
  type LeadStatus,
} from "@/lib/leadsApi";
import { formatCurrency } from "@/lib/dashboardApi";
import { UserIcon, ClockIcon, ZapIcon } from "@/components/dashboard/icons";

// Kanban board mirroring the Projects pipeline: bold stage header with a
// "<value> · <count>" summary, compact draggable cards (native HTML5 DnD, no
// deps). Dragging a card to another column moves the lead through the pipeline
// and persists via onStatusChange. "Lost" is a terminal column.
type Column = { status: LeadStatus; label: string };

const COLUMNS: Column[] = [
  ...LEAD_STAGES.map((s) => ({ status: s as LeadStatus, label: STAGE_LABELS[s] })),
  { status: "Lost", label: "Lost" },
];

function fmtDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function isFollowupDue(iso: string | null): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() <= Date.now();
}

export default function LeadPipelineBoard({
  leads,
  onStatusChange,
  onOpen,
}: {
  leads: Lead[];
  onStatusChange: (id: string, status: LeadStatus) => void;
  onOpen: (lead: Lead) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<LeadStatus | null>(null);

  const drop = (status: LeadStatus) => {
    if (dragId) {
      const current = leads.find((l) => l._id === dragId);
      if (current && current.status !== status) onStatusChange(dragId, status);
    }
    setDragId(null);
    setOverCol(null);
  };

  return (
    <div className="flex h-full gap-4 overflow-x-auto pb-1">
      {COLUMNS.map((col) => {
        const items = leads.filter((l) => l.status === col.status);
        const totalValue = items.reduce((sum, l) => sum + (l.expectedValue || 0), 0);
        const isOver = overCol === col.status;
        return (
          <section
            key={col.status}
            onDragOver={(e) => {
              e.preventDefault();
              if (overCol !== col.status) setOverCol(col.status);
            }}
            onDrop={() => drop(col.status)}
            className={`flex h-full w-[300px] min-w-[300px] flex-col rounded-2xl border bg-slate-50/70 transition-colors ${
              isOver ? "border-brand-green bg-brand-green/5" : "border-slate-200"
            }`}
          >
            <header className="flex items-center justify-between gap-2 rounded-t-2xl border-b border-slate-200 bg-white px-4 py-3">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink">
                <span className="h-2 w-2 rounded-full bg-brand-gradient" />
                {col.label}
              </h3>
              <span className="whitespace-nowrap text-xs font-semibold text-slate-400">
                {formatCurrency(totalValue)} · {items.length}
              </span>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {items.length === 0 ? (
                <p className="px-1 py-6 text-center text-xs text-slate-400">
                  {isOver ? "Drop here" : "No leads"}
                </p>
              ) : (
                items.map((l) => (
                  <article
                    key={l._id}
                    draggable
                    onDragStart={() => setDragId(l._id)}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCol(null);
                    }}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpen(l)}
                    onKeyDown={(e) => e.key === "Enter" && onOpen(l)}
                    className={`cursor-pointer rounded-xl border border-slate-100 bg-white p-3.5 shadow-sm transition-all hover:border-brand-green/40 ${
                      dragId === l._id ? "opacity-40" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-1 text-sm font-bold text-ink">{l.customerName}</p>
                      <span
                        className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${priorityBadge(l.priority)}`}
                      >
                        {l.priority === "Hot" && <ZapIcon className="mr-0.5 inline h-2.5 w-2.5" />}
                        {l.priority}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted">
                      <span className="font-semibold text-ink">{l.systemSizeKw || 0} kW</span>
                      {l.expectedValue > 0 && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-brand-green">
                            {formatCurrency(l.expectedValue)}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-50 pt-2.5 text-[11px]">
                      <span className="flex items-center gap-1 text-slate-400">
                        <UserIcon className="h-3 w-3" />
                        {l.assignedTo || "Unassigned"}
                      </span>
                      {l.nextFollowUpAt && (
                        <span
                          className={`flex items-center gap-1 ${
                            isFollowupDue(l.nextFollowUpAt) ? "font-bold text-rose-600" : "text-slate-400"
                          }`}
                        >
                          <ClockIcon className="h-3 w-3" /> {fmtDate(l.nextFollowUpAt)}
                        </span>
                      )}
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
