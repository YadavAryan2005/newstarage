"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  listBoqs,
  getBoqStats,
  createBoq,
  deleteBoq,
  boqStatusColor,
  formatBoqCurrency,
  BOQ_STATUSES,
  type Boq,
  type BoqStats,
  type BoqStatus,
} from "@/lib/boqApi";
import {
  CalculatorIcon,
  FileTextIcon,
  CheckCircleIcon,
  ShareIcon,
  PlusIcon,
  LoaderIcon,
  SearchIcon,
  ArrowRightIcon,
  TrashIcon,
  ListIcon,
  GridIcon,
} from "@/components/dashboard/icons";

const FILTERS: { label: string; value: BoqStatus | "All" }[] = [
  { label: "All", value: "All" },
  ...BOQ_STATUSES.map((s) => ({ label: s, value: s })),
];

export default function BoqDashboardPage() {
  const router = useRouter();
  const [boqs, setBoqs] = useState<Boq[]>([]);
  const [stats, setStats] = useState<BoqStats | null>(null);
  const [filter, setFilter] = useState<BoqStatus | "All">("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "value">("recent");
  const [view, setView] = useState<"list" | "table">("list");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [rows, s] = await Promise.all([
          listBoqs({ status: filter === "All" ? undefined : filter, q: search || undefined, sort }),
          getBoqStats(),
        ]);
        if (!active) return;
        setBoqs(rows);
        setStats(s);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [filter, search, sort]);

  const createManual = async () => {
    setCreating(true);
    try {
      const boq = await createBoq({
        generate: true,
        title: "New BOQ",
        inputs: { systemSizeKw: 5, moduleWattage: 545, roofType: "RCC", inverterPhase: "Single Phase" },
      });
      router.push(`/dashboard/boq/${boq._id}`);
    } finally {
      setCreating(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this BOQ?")) return;
    await deleteBoq(id);
    setBoqs((b) => b.filter((x) => x._id !== id));
  };

  const cards = [
    { label: "Total BOQs", value: stats?.total ?? 0, Icon: CalculatorIcon, tint: "text-brand-blue bg-brand-blue/10" },
    { label: "Draft", value: stats?.draft ?? 0, Icon: FileTextIcon, tint: "text-slate-600 bg-slate-100" },
    { label: "Approved", value: (stats?.approved ?? 0) + (stats?.final ?? 0), Icon: CheckCircleIcon, tint: "text-brand-green bg-brand-green/10" },
    { label: "Shared", value: stats?.shared ?? 0, Icon: ShareIcon, tint: "text-indigo-600 bg-indigo-50" },
    { label: "Projects", value: stats?.projectCount ?? 0, Icon: GridIcon, tint: "text-amber-600 bg-amber-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Bill of Quantity</h1>
          <p className="text-sm text-muted">Generate, cost, approve and share BOQs — synced across the platform.</p>
        </div>
        <button onClick={createManual} disabled={creating} className="btn-primary self-start text-sm sm:self-auto">
          {creating ? <LoaderIcon className="h-4 w-4" /> : <PlusIcon className="h-4 w-4" />} New BOQ
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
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

      {/* Analytics */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase text-slate-400">Total Material Cost</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">{formatBoqCurrency(stats.analytics.materialCost)}</p>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase text-slate-400">Procurement Value</p>
            <p className="mt-1 text-2xl font-extrabold text-brand-green">{formatBoqCurrency(stats.analytics.procurementCost)}</p>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase text-slate-400">Avg Cost / kW</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">{formatBoqCurrency(stats.analytics.avgCostPerKw)}</p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button key={f.value} onClick={() => setFilter(f.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                filter === f.value ? "bg-brand-gradient text-white" : "border border-slate-200 text-muted hover:bg-slate-50"
              }`}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search BOQs…"
              className="w-48 rounded-full border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-green" />
          </div>
          <button onClick={() => setSort((s) => (s === "recent" ? "value" : "recent"))}
            className="rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
            Sort: {sort === "recent" ? "Recent" : "Value"}
          </button>
          <button onClick={() => setView((v) => (v === "list" ? "table" : "list"))}
            className="rounded-full border border-slate-200 p-2 text-muted hover:bg-slate-50" aria-label="Toggle view">
            {view === "list" ? <ListIcon className="h-4 w-4" /> : <GridIcon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400"><LoaderIcon className="h-7 w-7 text-brand-green" /></div>
      ) : boqs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <p className="text-sm font-semibold text-muted">No BOQs yet.</p>
          <button onClick={createManual} className="btn-primary mt-4 text-sm"><PlusIcon className="h-4 w-4" /> Create your first BOQ</button>
        </div>
      ) : view === "table" ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase text-slate-500">
                <th className="p-3 font-bold">Code</th><th className="p-3 font-bold">Title</th>
                <th className="p-3 font-bold">Status</th><th className="p-3 text-right font-bold">Grand Total</th>
                <th className="p-3 text-right font-bold">Selling</th><th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {boqs.map((b) => (
                <tr key={b._id} className="hover:bg-slate-50/60">
                  <td className="p-3 font-mono text-xs text-slate-400">{b.code}</td>
                  <td className="p-3 font-semibold text-ink">{b.title}</td>
                  <td className="p-3"><span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${boqStatusColor(b.status)}`}>{b.status}</span></td>
                  <td className="p-3 text-right font-bold">{formatBoqCurrency(b.totals.grandTotal)}</td>
                  <td className="p-3 text-right font-bold text-brand-green">{formatBoqCurrency(b.totals.sellingPrice)}</td>
                  <td className="p-3 text-right"><Link href={`/dashboard/boq/${b._id}`} className="text-xs font-bold text-brand-green hover:underline">Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-3">
          {boqs.map((b) => (
            <div key={b._id} className="group flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-brand-green/40 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
              <Link href={`/dashboard/boq/${b._id}`} className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-ink">{b.title}</span>
                  <span className="font-mono text-[11px] text-slate-400">{b.code}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${boqStatusColor(b.status)}`}>{b.status}</span>
                  {b.shareToken && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">Shared</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                  <span>{b.inputs.systemSizeKw} kW</span>
                  <span>{b.items.length} items</span>
                  <span>Cost/kW {formatBoqCurrency(b.totals.costPerKw)}</span>
                  <span>{b.source}</span>
                </div>
              </Link>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Selling</p>
                  <p className="font-extrabold text-brand-green">{formatBoqCurrency(b.totals.sellingPrice)}</p>
                </div>
                <button onClick={() => remove(b._id)} className="rounded-lg p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-500" aria-label="Delete">
                  <TrashIcon className="h-4 w-4" />
                </button>
                <Link href={`/dashboard/boq/${b._id}`} className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 group-hover:text-brand-green">
                  Open <ArrowRightIcon className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
