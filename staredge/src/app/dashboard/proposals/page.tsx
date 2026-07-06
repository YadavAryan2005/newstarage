"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  listProposals,
  getProposal,
  getProposalStats,
  deleteProposal,
  proposalStatusColor,
  PROPOSAL_STATUSES,
  type Proposal,
  type ProposalDetail,
  type ProposalStats,
  type ProposalFilters,
  type ProposalFormData,
  type ProjectScale,
} from "@/lib/proposalsApi";
import { listProjects, formatCurrency, type Project } from "@/lib/dashboardApi";
import Select from "@/components/dashboard/Select";
import ProposalEngine from "@/components/proposals/ProposalEngine";
import {
  FileTextIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  LoaderIcon,
  SunIcon,
  SearchIcon,
  BuildingIcon,
} from "@/components/dashboard/icons";

type EngineState =
  | { mode: "new"; existing?: null; prefill?: Partial<ProposalFormData>; projectId?: string | null }
  | { mode: "edit"; existing: ProposalDetail };

// Only keep defined values so they don't clobber the engine's own defaults.
function definedOnly<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v)) as Partial<T>;
}

function prefillFromProject(p: Project): Partial<ProposalFormData> {
  const scale: ProjectScale = (["Residential", "Commercial", "Industrial"] as const).includes(
    p.propertyType as ProjectScale
  )
    ? (p.propertyType as ProjectScale)
    : p.capacityKw > 100
      ? "Industrial"
      : p.capacityKw >= 20
        ? "Commercial"
        : "Residential";
  return definedOnly({
    clientName: p.contactName || p.projectName,
    clientLocation: [p.city, p.state].filter(Boolean).join(", "),
    systemSize: p.capacityKw || 10,
    projectScale: scale,
    monthlyBill: p.monthlyBill ? Number(p.monthlyBill) : undefined,
    costPerKw:
      p.quotedAmount && p.capacityKw ? Math.round(p.quotedAmount / p.capacityKw) : undefined,
  }) as Partial<ProposalFormData>;
}

export default function ProposalsPage() {
  const { user } = useAuth();
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [stats, setStats] = useState<ProposalStats | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [engine, setEngine] = useState<EngineState | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const filters: ProposalFilters = {};
      if (statusFilter) filters.status = statusFilter;
      if (search.trim()) filters.search = search.trim();
      const [p, s] = await Promise.all([listProposals(filters), getProposalStats()]);
      setProposals(p);
      setStats(s);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Is the backend running on port 5001?`
          : "Failed to load proposals"
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  // Projects are only needed for the "start from project" picker.
  useEffect(() => {
    void (async () => {
      try {
        setProjects(await listProjects());
      } catch {
        /* projects are optional */
      }
    })();
  }, []);

  const companyDefaults: Partial<ProposalFormData> = user
    ? (definedOnly({
        companyName: user.companyName,
        companyPhone: user.phone,
        companyEmail: user.email,
        companyAddress: [user.city, user.state].filter(Boolean).join(", "),
      }) as Partial<ProposalFormData>)
    : {};

  const openNew = () => setEngine({ mode: "new" });

  const openFromProject = async (projectId: string) => {
    const proj = projects.find((p) => p._id === projectId);
    if (!proj) return;
    setEngine({ mode: "new", prefill: prefillFromProject(proj), projectId });
  };

  const openEdit = async (id: string) => {
    try {
      const detail = await getProposal(id);
      setEngine({ mode: "edit", existing: detail });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to open proposal");
    }
  };

  const remove = async (id: string, name: string) => {
    if (!confirm(`Delete the proposal for "${name}"? This cannot be undone.`)) return;
    setProposals((prev) => prev.filter((p) => p._id !== id)); // optimistic
    try {
      await deleteProposal(id);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      void load();
    }
  };

  // ── Full-screen engine overlay ──
  if (engine) {
    return (
      <div className="fixed inset-0 z-[60] overflow-auto bg-white">
        <ProposalEngine
          existing={engine.mode === "edit" ? engine.existing : null}
          prefill={engine.mode === "new" ? engine.prefill : undefined}
          projectId={engine.mode === "new" ? engine.projectId ?? null : null}
          companyDefaults={companyDefaults}
          onClose={() => {
            setEngine(null);
            void load();
          }}
          onSaved={() => void load()}
        />
      </div>
    );
  }

  const statCards = [
    { label: "Total proposals", value: stats?.total ?? 0, tone: "text-ink" },
    { label: "Sent", value: stats?.sent ?? 0, tone: "text-brand-blue" },
    { label: "Accepted", value: stats?.accepted ?? 0, tone: "text-brand-green" },
    {
      label: "Pipeline value",
      value: formatCurrency(stats?.totalValue ?? 0),
      tone: "text-ink",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
            <FileTextIcon className="h-6 w-6 text-brand-green" /> Proposal Engine
          </h1>
          <p className="text-sm text-muted">
            Generate investor-grade 9-page solar proposals with live ROI, branding and PDF export.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          {projects.length > 0 && (
            <div className="w-52">
              <Select
                value=""
                onChange={(v) => v && void openFromProject(v)}
                options={[
                  { value: "", label: "Start from project…" },
                  ...projects.map((p) => ({ value: p._id, label: p.projectName })),
                ]}
                ariaLabel="Start from project"
              />
            </div>
          )}
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(24,100,198,0.65)] transition hover:brightness-105"
          >
            <PlusIcon className="h-4 w-4" /> New proposal
          </button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">{c.label}</p>
            <p className={`mt-1 text-2xl font-extrabold ${c.tone}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by client, location or proposal no."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[{ value: "", label: "All statuses" }, ...PROPOSAL_STATUSES]}
            ariaLabel="Filter by status"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <LoaderIcon className="h-7 w-7 text-brand-green" />
        </div>
      ) : proposals.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-green/10">
            <SunIcon className="h-7 w-7 text-brand-green" />
          </div>
          <h3 className="text-lg font-extrabold text-ink">No proposals yet</h3>
          <p className="mb-4 max-w-sm text-sm text-muted">
            Build your first professional solar proposal in under two minutes.
          </p>
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-105"
          >
            <PlusIcon className="h-4 w-4" /> New proposal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {proposals.map((p) => (
            <div
              key={p._id}
              className="group flex flex-col rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-brand-green/30 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-base font-extrabold text-ink">{p.clientName}</p>
                  <p className="truncate text-xs text-muted">
                    {p.proposalNo || "—"} · {p.clientLocation || "No location"}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${proposalStatusColor(
                    p.status
                  )}`}
                >
                  {p.status}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Size</p>
                  <p className="text-sm font-bold text-ink">{p.systemCapacityKw} kW</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Scale</p>
                  <p className="text-sm font-bold text-ink">{p.projectScale}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Value</p>
                  <p className="text-sm font-bold text-brand-green">
                    {formatCurrency(p.quotedAmount)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                <BuildingIcon className="h-3.5 w-3.5" />
                {p.panelBrand || "—"} · {p.inverterBrand || "—"}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  onClick={() => void openEdit(p._id)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-ink transition hover:border-brand-green/40 hover:text-brand-green"
                >
                  <EditIcon className="h-3.5 w-3.5" /> Open
                </button>
                <button
                  onClick={() => void remove(p._id, p.clientName)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50"
                >
                  <TrashIcon className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
