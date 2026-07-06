"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listLeads,
  getLeadStats,
  updateLeadStatus,
  deleteLead,
  leadStatusColor,
  leadStatusLabel,
  priorityBadge,
  LEAD_STATUSES,
  type Lead,
  type LeadStats,
  type LeadStatus,
  type LeadFilters,
} from "@/lib/leadsApi";
import { formatCurrency } from "@/lib/dashboardApi";
import LeadPipelineBoard from "@/components/dashboard/LeadPipelineBoard";
import LeadModal from "@/components/dashboard/LeadModal";
import LeadDetailModal from "@/components/dashboard/LeadDetailModal";
import Select from "@/components/dashboard/Select";
import {
  UsersIcon,
  PlusIcon,
  SearchIcon,
  KanbanIcon,
  ListIcon,
  DashboardIcon,
  LoaderIcon,
  EditIcon,
  TrashIcon,
  EyeIcon,
  ZapIcon,
  CheckCircleIcon,
  TrendingUpIcon,
  CalendarIcon,
  ActivityIcon,
} from "@/components/dashboard/icons";

type View = "board" | "list" | "analytics";
type Quick = "" | "hot" | "followups" | "recent" | "converted" | "lost";

const VIEW_TOGGLES: { id: View; label: string; Icon: typeof KanbanIcon }[] = [
  { id: "board", label: "Kanban board", Icon: KanbanIcon },
  { id: "list", label: "Table view", Icon: ListIcon },
  { id: "analytics", label: "Analytics", Icon: DashboardIcon },
];

const QUICK_FILTERS: { id: Quick; label: string }[] = [
  { id: "", label: "All leads" },
  { id: "hot", label: "Hot" },
  { id: "followups", label: "Follow-ups due" },
  { id: "recent", label: "Recently added" },
  { id: "converted", label: "Converted" },
  { id: "lost", label: "Lost" },
];

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<LeadStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("board");
  const [quick, setQuick] = useState<Quick>("");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editLead, setEditLead] = useState<Lead | null>(null);
  const [detailLead, setDetailLead] = useState<Lead | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const filters: LeadFilters = {};
      if (quick) filters.filter = quick;
      const [l, s] = await Promise.all([listLeads(filters), getLeadStats()]);
      setLeads(l);
      setStats(s);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Is the backend running on port 5001?`
          : "Failed to load leads"
      );
    } finally {
      setLoading(false);
    }
  }, [quick]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter(
      (l) =>
        l.customerName.toLowerCase().includes(q) ||
        l.mobile.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q) ||
        (l.companyName || "").toLowerCase().includes(q)
    );
  }, [leads, query]);

  const openNew = () => {
    setEditLead(null);
    setModalOpen(true);
  };

  const openEdit = (lead: Lead) => {
    setDetailLead(null);
    setEditLead(lead);
    setModalOpen(true);
  };

  const setQuickFilter = (id: Quick) => {
    setQuick(id);
    // Converted/Lost don't have Kanban columns — show them in the table.
    if ((id === "converted" || id === "lost") && view === "board") setView("list");
  };

  const changeStatus = async (id: string, status: LeadStatus) => {
    setLeads((prev) => prev.map((l) => (l._id === id ? { ...l, status } : l)));
    try {
      await updateLeadStatus(id, status);
      void load();
    } catch {
      setError("Failed to update status");
      void load();
    }
  };

  const remove = async (lead: Lead) => {
    if (!confirm(`Delete lead "${lead.customerName}"? This cannot be undone.`)) return;
    setLeads((prev) => prev.filter((l) => l._id !== lead._id));
    try {
      await deleteLead(lead._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete lead");
    } finally {
      void load();
    }
  };

  const summary = [
    { label: "Total leads", value: String(stats?.total ?? 0), Icon: UsersIcon, tint: "text-brand-blue bg-brand-blue/10" },
    { label: "New leads", value: String(stats?.newLeads ?? 0), Icon: PlusIcon, tint: "text-blue-600 bg-blue-50" },
    { label: "Follow-ups today", value: String(stats?.followUpsDueToday ?? 0), Icon: CalendarIcon, tint: "text-amber-600 bg-amber-50" },
    { label: "Quotations sent", value: String(stats?.quotationsSent ?? 0), Icon: ActivityIcon, tint: "text-violet-600 bg-violet-50" },
    { label: "Won", value: String(stats?.won ?? 0), Icon: CheckCircleIcon, tint: "text-brand-green bg-brand-green/10" },
    { label: "Lost", value: String(stats?.lost ?? 0), Icon: TrashIcon, tint: "text-rose-600 bg-rose-50" },
    { label: "Conversion rate", value: `${stats?.conversionRate ?? 0}%`, Icon: TrendingUpIcon, tint: "text-emerald-600 bg-emerald-50" },
    { label: "Avg deal size", value: formatCurrency(stats?.avgDealSize ?? 0), Icon: ZapIcon, tint: "text-orange-600 bg-orange-50" },
  ];

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header */}
      <div className="flex shrink-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
            <UsersIcon className="h-6 w-6 text-brand-green" /> Leads
          </h1>
          <p className="text-sm text-muted">Capture, nurture and convert every enquiry into a project.</p>
        </div>
        <button
          onClick={openNew}
          className="flex items-center gap-1.5 self-start rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(24,100,198,0.65)] transition hover:brightness-105"
        >
          <PlusIcon className="h-4 w-4" /> New lead
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        {summary.map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm">
            <div className={`mb-2 inline-flex rounded-lg p-1.5 ${s.tint}`}>
              <s.Icon className="h-4 w-4" />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{s.label}</p>
            <p className="text-lg font-extrabold text-ink">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.id || "all"}
              onClick={() => setQuickFilter(f.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                quick === f.id
                  ? "border-brand-green bg-brand-green/10 text-brand-green"
                  : "border-slate-200 bg-white text-muted hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-56">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search leads..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
            />
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            {VIEW_TOGGLES.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setView(id)}
                title={label}
                aria-label={label}
                className={`rounded-lg p-2 transition ${
                  view === id ? "bg-brand-gradient text-white shadow-sm" : "text-slate-400 hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      {loading ? (
        <div className="flex flex-1 flex-col items-center justify-center py-24 text-slate-400">
          <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
          <p className="text-sm font-semibold">Loading leads...</p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          {/* KANBAN */}
          {view === "board" &&
            (filtered.length === 0 ? (
              <EmptyState onNew={openNew} />
            ) : (
              <LeadPipelineBoard leads={filtered} onStatusChange={changeStatus} onOpen={setDetailLead} />
            ))}

          {/* TABLE */}
          {view === "list" && (
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              {filtered.length === 0 ? (
                <div className="px-6 py-16 text-center text-muted">No leads match your filters.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-slate-50 text-muted">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Customer</th>
                        <th className="px-5 py-3 font-semibold">Location</th>
                        <th className="px-5 py-3 font-semibold">Size / Value</th>
                        <th className="px-5 py-3 font-semibold">Source</th>
                        <th className="px-5 py-3 font-semibold">Priority</th>
                        <th className="px-5 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((l) => (
                        <tr key={l._id} className="group hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <button onClick={() => setDetailLead(l)} className="text-left">
                              <p className="font-bold text-ink hover:text-brand-green">{l.customerName}</p>
                              <p className="text-xs text-muted">{l.companyName || l.mobile || "—"}</p>
                            </button>
                          </td>
                          <td className="px-5 py-4">
                            <p>{l.city || "—"}</p>
                            <p className="text-xs text-slate-400">{l.state}</p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-semibold">{l.systemSizeKw || 0} kW</p>
                            <p className="text-xs text-brand-green">{l.expectedValue > 0 ? formatCurrency(l.expectedValue) : "—"}</p>
                          </td>
                          <td className="px-5 py-4 text-xs">{l.source}</td>
                          <td className="px-5 py-4">
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${priorityBadge(l.priority)}`}>{l.priority}</span>
                          </td>
                          <td className="px-5 py-4">
                            {l.status === "Converted" ? (
                              <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${leadStatusColor(l.status)}`}>{leadStatusLabel(l.status)}</span>
                            ) : (
                              <div className="w-36">
                                <Select
                                  value={l.status}
                                  onChange={(v) => void changeStatus(l._id, v as LeadStatus)}
                                  options={LEAD_STATUSES.filter((s) => s !== "Converted")}
                                  ariaLabel="Status"
                                  className={`border px-2 py-1 text-xs font-bold ${leadStatusColor(l.status)}`}
                                />
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-1">
                              <button onClick={() => setDetailLead(l)} title="Open" className="rounded-lg p-2 text-slate-400 hover:bg-brand-green/10 hover:text-brand-green">
                                <EyeIcon className="h-4 w-4" />
                              </button>
                              <button onClick={() => openEdit(l)} title="Edit" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-ink">
                                <EditIcon className="h-4 w-4" />
                              </button>
                              <button onClick={() => remove(l)} title="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ANALYTICS */}
          {view === "analytics" && stats && <LeadAnalytics stats={stats} />}
        </div>
      )}

      <LeadModal
        open={modalOpen}
        lead={editLead}
        onClose={() => {
          setModalOpen(false);
          setEditLead(null);
        }}
        onSaved={load}
      />
      <LeadDetailModal
        lead={detailLead}
        onClose={() => setDetailLead(null)}
        onChanged={() => void load()}
        onEdit={openEdit}
      />
    </div>
  );
}

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-green/10">
        <UsersIcon className="h-7 w-7 text-brand-green" />
      </div>
      <h3 className="text-lg font-extrabold text-ink">No leads here yet</h3>
      <p className="mb-4 max-w-sm text-sm text-muted">Capture your first enquiry and track it through the pipeline.</p>
      <button onClick={onNew} className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-105">
        <PlusIcon className="h-4 w-4" /> New lead
      </button>
    </div>
  );
}

function LeadAnalytics({ stats }: { stats: LeadStats }) {
  const funnel = [
    { label: "Total", value: stats.total, tone: "bg-brand-blue" },
    { label: "Quotations sent", value: stats.quotationsSent, tone: "bg-violet-500" },
    { label: "Won", value: stats.won, tone: "bg-brand-green" },
    { label: "Converted", value: stats.converted, tone: "bg-emerald-500" },
    { label: "Lost", value: stats.lost, tone: "bg-rose-500" },
  ];
  const funnelMax = Math.max(1, ...funnel.map((f) => f.value));
  const sourceMax = Math.max(1, ...stats.bySource.map((s) => s.count));

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Funnel */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <h3 className="mb-4 font-bold text-ink">Conversion funnel</h3>
        <div className="space-y-3">
          {funnel.map((f) => (
            <div key={f.label}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-medium text-muted">{f.label}</span>
                <span className="font-bold text-ink">{f.value}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${f.tone}`} style={{ width: `${(f.value / funnelMax) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted">
          Conversion rate <span className="font-bold text-brand-green">{stats.conversionRate}%</span> · Avg deal{" "}
          <span className="font-bold text-ink">{formatCurrency(stats.avgDealSize)}</span> · Pipeline{" "}
          <span className="font-bold text-ink">{formatCurrency(stats.pipelineValue)}</span>
        </p>
      </div>

      {/* Source breakdown */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <h3 className="mb-4 font-bold text-ink">Lead sources</h3>
        {stats.bySource.length === 0 ? (
          <p className="text-sm text-muted">No source data yet.</p>
        ) : (
          <div className="space-y-3">
            {stats.bySource.map((s) => (
              <div key={s.source}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium text-muted">{s.source}</span>
                  <span className="text-xs text-slate-400">
                    {s.count} · {s.converted} won · {formatCurrency(s.value)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${(s.count / sourceMax) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Team performance */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm lg:col-span-2">
        <h3 className="mb-4 font-bold text-ink">Team performance</h3>
        {stats.byAssignee.length === 0 ? (
          <p className="text-sm text-muted">Assign leads to sales people to see their performance here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="bg-slate-50 text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Sales person</th>
                  <th className="px-4 py-2.5 font-semibold">Assigned</th>
                  <th className="px-4 py-2.5 font-semibold">Converted</th>
                  <th className="px-4 py-2.5 font-semibold">Conversion</th>
                  <th className="px-4 py-2.5 font-semibold">Value closed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.byAssignee.map((a) => (
                  <tr key={a.assignedTo}>
                    <td className="px-4 py-3 font-bold text-ink">{a.assignedTo}</td>
                    <td className="px-4 py-3">{a.assigned}</td>
                    <td className="px-4 py-3">{a.converted}</td>
                    <td className="px-4 py-3">{a.assigned > 0 ? Math.round((a.converted / a.assigned) * 100) : 0}%</td>
                    <td className="px-4 py-3 font-semibold text-brand-green">{formatCurrency(a.value)}</td>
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
