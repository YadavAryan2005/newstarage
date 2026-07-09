"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  listBoqs,
  createBoq,
  deleteBoq,
  boqStatusColor,
  formatBoqCurrency,
  type Boq,
} from "@/lib/boqApi";
import BoqEditor from "@/components/dashboard/boq/BoqEditor";
import {
  CalculatorIcon,
  PlusIcon,
  LoaderIcon,
  SparklesIcon,
  ArrowRightIcon,
  TrashIcon,
  CheckCircleIcon,
} from "@/components/dashboard/icons";

// Project BOQ tab (PRD §16): the project's current + previous BOQs with approval
// status and version history. Selecting one opens the full editor inline so it
// stays within the project workspace instead of redirecting away.
export default function ProjectBoqTab() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [boqs, setBoqs] = useState<Boq[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    const rows = await listBoqs({ projectId: id });
    setBoqs(rows);
    return rows;
  };

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const rows = await listBoqs({ projectId: id });
        if (active) setBoqs(rows);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const generate = async () => {
    setBusy(true);
    try {
      const boq = await createBoq({ projectId: id, generate: true });
      await reload();
      setSelected(boq._id);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (boqId: string) => {
    if (!window.confirm("Delete this BOQ?")) return;
    await deleteBoq(boqId);
    setBoqs((b) => b.filter((x) => x._id !== boqId));
  };

  if (selected) {
    return <BoqEditor boqId={selected} onBack={() => { setSelected(null); void reload(); }} />;
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-slate-400"><LoaderIcon className="h-7 w-7 text-brand-green" /></div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-extrabold text-ink">Bill of Quantity</h2>
          <p className="text-sm text-muted">Auto-generate from the design, then edit, approve & sync across the project.</p>
        </div>
        <button onClick={generate} disabled={busy} className="btn-primary self-start text-sm sm:self-auto">
          {busy ? <LoaderIcon className="h-4 w-4" /> : <SparklesIcon className="h-4 w-4" />} Generate BOQ
        </button>
      </div>

      {boqs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
            <CalculatorIcon className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-extrabold text-ink">No BOQ yet</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            Generate a fully-costed bill of quantity straight from this project&apos;s design — quantities,
            categories and pricing are filled in automatically.
          </p>
          <button onClick={generate} disabled={busy} className="btn-primary mt-5 text-sm">
            {busy ? <LoaderIcon className="h-4 w-4" /> : <SparklesIcon className="h-4 w-4" />} Generate BOQ
          </button>
        </div>
      ) : (
        <div className="grid gap-3">
          {boqs.map((b) => (
            <div key={b._id} className="group flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-brand-green/40 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
              <button onClick={() => setSelected(b._id)} className="min-w-0 flex-1 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-ink">{b.title}</span>
                  <span className="font-mono text-[11px] text-slate-400">{b.code}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${boqStatusColor(b.status)}`}>{b.status}</span>
                  {b.syncedAt && <span className="inline-flex items-center gap-1 rounded-full bg-brand-green/10 px-2 py-0.5 text-[10px] font-bold text-brand-green"><CheckCircleIcon className="h-3 w-3" /> Synced</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                  <span>{b.items.length} items</span>
                  <span>Grand {formatBoqCurrency(b.totals.grandTotal)}</span>
                  <span>{b.versions?.length || 0} versions</span>
                </div>
              </button>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Selling</p>
                  <p className="font-extrabold text-brand-green">{formatBoqCurrency(b.totals.sellingPrice)}</p>
                </div>
                <button onClick={() => remove(b._id)} className="rounded-lg p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-500" aria-label="Delete">
                  <TrashIcon className="h-4 w-4" />
                </button>
                <button onClick={() => setSelected(b._id)} className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 group-hover:text-brand-green">
                  Open <ArrowRightIcon className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
          <button onClick={generate} disabled={busy} className="inline-flex items-center gap-1.5 self-start rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-muted hover:border-brand-green/40 hover:text-brand-green">
            <PlusIcon className="h-4 w-4" /> New BOQ version
          </button>
        </div>
      )}
    </div>
  );
}
