"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  getBoq,
  saveBoq,
  duplicateBoq,
  setBoqStatus,
  syncBoq,
  shareBoq,
  unshareBoq,
  saveBoqVersion,
  restoreBoqVersion,
  computeBoqTotals,
  boqStatusColor,
  formatBoqCurrency,
  boqToCsv,
  newBoqItem,
  BOQ_CATEGORIES,
  BOQ_STATUSES,
  type Boq,
  type BoqCategory,
  type BoqLineItem,
} from "@/lib/boqApi";
import BoqDocument from "./BoqDocument";
import Select from "@/components/dashboard/Select";
import BoqBrandSelector from "@/components/dashboard/BoqBrandSelector";
import {
  ArrowLeftIcon,
  SaveIcon,
  LoaderIcon,
  PlusIcon,
  TrashIcon,
  DownloadIcon,
  PrinterIcon,
  ShareIcon,
  RefreshIcon,
  CheckCircleIcon,
  FileTextIcon,
} from "@/components/dashboard/icons";

const CELL = "rounded-lg border border-slate-200 px-2 py-1.5 text-sm focus:border-brand-green focus:outline-none";

export default function BoqEditor({ boqId, onBack }: { boqId: string; onBack?: () => void }) {
  const [boq, setBoq] = useState<Boq | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const dirty = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const b = await getBoq(boqId);
        if (!active) return;
        setBoq(b);
        if (b.shareToken) setShareUrl(`${window.location.origin}/boq/shared/${b.shareToken}`);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load BOQ");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [boqId]);

  // Live totals for the current (possibly unsaved) edit.
  const totals = useMemo(
    () => (boq ? computeBoqTotals(boq.items, boq.charges, boq.margin, boq.inputs.systemSizeKw) : null),
    [boq]
  );

  // Debounced autosave whenever the document changes after a user edit.
  const scheduleSave = (next: Boq) => {
    dirty.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void persist(next), 1200);
  };

  const persist = async (b?: Boq) => {
    const doc = b || boq;
    if (!doc) return;
    setSaveState("saving");
    try {
      const saved = await saveBoq(doc._id, {
        title: doc.title,
        items: doc.items,
        charges: doc.charges,
        margin: doc.margin,
        notes: doc.notes,
        inputs: doc.inputs,
        templateType: doc.templateType,
      });
      dirty.current = false;
      // Keep server-computed totals but preserve in-flight edits are already flushed.
      setBoq((cur) => (cur ? { ...cur, totals: saved.totals, updatedAt: saved.updatedAt } : saved));
      setSaveState("saved");
      setTimeout(() => setSaveState("idle"), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
      setSaveState("idle");
    }
  };

  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-slate-400">
        <LoaderIcon className="h-8 w-8 text-brand-green" />
      </div>
    );
  }
  if (error && !boq) {
    return <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>;
  }
  if (!boq || !totals) return null;

  const readOnly = boq.status === "Approved" || boq.status === "Final";

  const update = (patch: Partial<Boq>) => {
    setBoq((cur) => {
      if (!cur) return cur;
      const next = { ...cur, ...patch };
      scheduleSave(next);
      return next;
    });
  };
  const updateItem = (idx: number, patch: Partial<BoqLineItem>) => {
    setBoq((cur) => {
      if (!cur) return cur;
      const items = cur.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
      const next = { ...cur, items };
      scheduleSave(next);
      return next;
    });
  };
  const addItem = (category: BoqCategory = "Miscellaneous") => update({ items: [...boq.items, newBoqItem(category)] });
  const removeItem = (idx: number) => update({ items: boq.items.filter((_, i) => i !== idx) });

  const changeStatus = async (status: string) => {
    setBusy(true);
    try {
      const updated = await setBoqStatus(boq._id, status as Boq["status"]);
      setBoq(updated);
    } finally {
      setBusy(false);
    }
  };

  const doShare = async () => {
    setBusy(true);
    try {
      const { shareToken } = await shareBoq(boq._id);
      const url = `${window.location.origin}/boq/shared/${shareToken}`;
      setShareUrl(url);
      await navigator.clipboard?.writeText(url).catch(() => {});
      setBoq((c) => (c ? { ...c, shareToken } : c));
    } finally {
      setBusy(false);
    }
  };
  const doUnshare = async () => {
    setBusy(true);
    try {
      await unshareBoq(boq._id);
      setShareUrl(null);
      setBoq((c) => (c ? { ...c, shareToken: null } : c));
    } finally {
      setBusy(false);
    }
  };

  const doDuplicate = async () => {
    setBusy(true);
    try {
      const copy = await duplicateBoq(boq._id);
      window.location.href = `/dashboard/boq/${copy._id}`;
    } finally {
      setBusy(false);
    }
  };

  const doSync = async () => {
    setBusy(true);
    try {
      const updated = await syncBoq(boq._id);
      setBoq(updated);
      alert("BOQ synced — Finance, Quotation & project value updated.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const blob = new Blob([boqToCsv(boq)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${boq.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveVersionNow = async () => {
    setBusy(true);
    try {
      await persist();
      const name = window.prompt("Version name:", `Version ${(boq.versions?.length || 0) + 1}`);
      if (name === null) return;
      await saveBoqVersion(boq._id, { name });
      setBoq(await getBoq(boq._id));
    } finally {
      setBusy(false);
    }
  };
  const restore = async (versionId: string) => {
    if (!window.confirm("Restore this version? Current unsaved edits will be replaced.")) return;
    setBusy(true);
    try {
      setBoq(await restoreBoqVersion(boq._id, versionId));
    } finally {
      setBusy(false);
    }
  };

  if (preview) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between print:hidden">
          <button onClick={() => setPreview(false)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
            <ArrowLeftIcon className="h-4 w-4" /> Back to editor
          </button>
          <button onClick={() => window.print()} className="btn-primary text-sm">
            <PrinterIcon className="h-4 w-4" /> Print / Save PDF
          </button>
        </div>
        <BoqDocument boq={{ ...boq, totals }} />
      </div>
    );
  }

  const distribution = totals.materialCost > 0
    ? [...boq.items.reduce((m, it) => {
        const v = (it.quantity || 0) * (it.unitPrice || 0);
        m.set(it.category, (m.get(it.category) || 0) + v);
        return m;
      }, new Map<string, number>()).entries()].map(([category, value]) => ({ category, value })).sort((a, b) => b.value - a.value).slice(0, 6)
    : [];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {onBack && (
              <button onClick={onBack} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
                <ArrowLeftIcon className="h-4 w-4" />
              </button>
            )}
            <input
              value={boq.title}
              disabled={readOnly}
              onChange={(e) => update({ title: e.target.value })}
              className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-lg font-extrabold text-ink focus:border-slate-200 focus:bg-white focus:outline-none"
            />
            <span className="hidden shrink-0 font-mono text-xs text-slate-400 sm:inline">{boq.code}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">
              {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved ✓" : ""}
            </span>
            <div className="w-40">
              <Select
                value={boq.status}
                onChange={(v) => void changeStatus(v)}
                options={BOQ_STATUSES as unknown as string[]}
                ariaLabel="BOQ status"
                className={`border px-2.5 py-1.5 text-xs font-bold ${boqStatusColor(boq.status)}`}
              />
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void persist()} disabled={readOnly} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50 disabled:opacity-50">
            <SaveIcon className="h-3.5 w-3.5" /> Save
          </button>
          <button onClick={saveVersionNow} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
            <FileTextIcon className="h-3.5 w-3.5" /> Save Version
          </button>
          <button onClick={doDuplicate} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
            Duplicate
          </button>
          <button onClick={() => setPreview(true)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
            <PrinterIcon className="h-3.5 w-3.5" /> Print / PDF
          </button>
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
            <DownloadIcon className="h-3.5 w-3.5" /> Excel / CSV
          </button>
          {boq.shareToken ? (
            <button onClick={doUnshare} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-brand-green/30 bg-brand-green/10 px-3.5 py-2 text-xs font-semibold text-brand-green">
              <ShareIcon className="h-3.5 w-3.5" /> Link Active
            </button>
          ) : (
            <button onClick={doShare} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
              <ShareIcon className="h-3.5 w-3.5" /> Share Link
            </button>
          )}
          {boq.projectId && (
            <button onClick={doSync} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-3.5 py-2 text-xs font-semibold text-white">
              <RefreshIcon className="h-3.5 w-3.5" /> Sync to Project
            </button>
          )}
        </div>
        {shareUrl && (
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
            <span className="truncate text-slate-500">{shareUrl}</span>
            <button onClick={() => navigator.clipboard?.writeText(shareUrl)} className="shrink-0 font-bold text-brand-green">Copy</button>
          </div>
        )}
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {readOnly && (
        <div className="rounded-xl border border-brand-green/25 bg-brand-green/5 px-4 py-2.5 text-sm text-brand-green">
          This BOQ is {boq.status}. Set it back to Draft to edit.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        {/* Items + charges + margin */}
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold text-ink">Material List</h3>
              <p className="text-sm font-extrabold text-brand-green">{formatBoqCurrency(totals.materialCost)}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-500">
                    <th className="pb-2 font-bold">Category / Item</th>
                    <th className="pb-2 font-bold">Brand</th>
                    <th className="pb-2 text-center font-bold">Qty</th>
                    <th className="pb-2 font-bold">Unit</th>
                    <th className="pb-2 text-right font-bold">Rate</th>
                    <th className="pb-2 text-right font-bold">Disc%</th>
                    <th className="pb-2 text-right font-bold">GST%</th>
                    <th className="pb-2 text-right font-bold">Amount</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {boq.items.map((it, idx) => {
                    const amount = Math.round(it.quantity * it.unitPrice * (1 - (it.discountPct || 0) / 100));
                    return (
                      <tr key={it._id || idx} className="align-top">
                        <td className="py-2 pr-2">
                          <input value={it.name} disabled={readOnly} onChange={(e) => updateItem(idx, { name: e.target.value })}
                            className={`${CELL} mb-1 w-full font-semibold text-ink`} />
                          <div className="w-40">
                            <Select value={it.category} onChange={(v) => updateItem(idx, { category: v as BoqCategory })}
                              options={BOQ_CATEGORIES as unknown as string[]} ariaLabel="Category"
                              className="border border-slate-200 px-2 py-1 text-[11px] text-slate-500" disabled={readOnly} />
                          </div>
                        </td>
                        <td className="py-2 pr-2">
                          {readOnly ? (
                            <p className="w-44 text-sm font-semibold text-ink">{it.brand || "—"}</p>
                          ) : (
                            <BoqBrandSelector
                              category={it.category}
                              value={it.brand || ""}
                              onChange={(v) => updateItem(idx, { brand: v })}
                            />
                          )}
                        </td>
                        <td className="py-2 text-center">
                          <input type="number" value={it.quantity} disabled={readOnly} onChange={(e) => updateItem(idx, { quantity: parseFloat(e.target.value) || 0 })} className={`${CELL} w-16 text-center`} />
                        </td>
                        <td className="py-2">
                          <input value={it.unit} disabled={readOnly} onChange={(e) => updateItem(idx, { unit: e.target.value })} className={`${CELL} w-16`} />
                        </td>
                        <td className="py-2 text-right">
                          <input type="number" value={it.unitPrice} disabled={readOnly} onChange={(e) => updateItem(idx, { unitPrice: parseFloat(e.target.value) || 0 })} className={`${CELL} w-24 text-right`} />
                        </td>
                        <td className="py-2 text-right">
                          <input type="number" value={it.discountPct} disabled={readOnly} onChange={(e) => updateItem(idx, { discountPct: parseFloat(e.target.value) || 0 })} className={`${CELL} w-16 text-right`} />
                        </td>
                        <td className="py-2 text-right">
                          <input type="number" value={it.gstPct} disabled={readOnly} onChange={(e) => updateItem(idx, { gstPct: parseFloat(e.target.value) || 0 })} className={`${CELL} w-16 text-right`} />
                        </td>
                        <td className="whitespace-nowrap py-2 text-right font-extrabold text-ink">{formatBoqCurrency(amount)}</td>
                        <td className="py-2 pl-1 text-right">
                          {!readOnly && (
                            <button onClick={() => removeItem(idx)} className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500" aria-label="Remove">
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!readOnly && (
              <button onClick={() => addItem()} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-brand-green/20 bg-brand-green/10 px-4 py-2.5 text-sm font-bold text-brand-green hover:bg-brand-green/15">
                <PlusIcon className="h-4 w-4" /> Add Item
              </button>
            )}
          </div>

          {/* Charges + margin */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <h3 className="mb-3 font-bold text-ink">Additional Charges</h3>
              <div className="space-y-2.5">
                {([["labour", "Labour & Installation"], ["transportation", "Transportation / Freight"], ["misc", "Miscellaneous"]] as const).map(([k, label]) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-muted">{label}</label>
                    <input type="number" disabled={readOnly} value={boq.charges[k]} onChange={(e) => update({ charges: { ...boq.charges, [k]: parseFloat(e.target.value) || 0 } })} className={`${CELL} w-28 text-right`} />
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-muted">Charges GST %</label>
                  <input type="number" disabled={readOnly} value={boq.charges.gstPct} onChange={(e) => update({ charges: { ...boq.charges, gstPct: parseFloat(e.target.value) || 0 } })} className={`${CELL} w-28 text-right`} />
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <h3 className="mb-3 font-bold text-ink">Margin & Selling Price</h3>
              <div className="mb-3 flex gap-2">
                <button disabled={readOnly} onClick={() => update({ margin: { ...boq.margin, mode: "percent" } })} className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-bold ${boq.margin.mode === "percent" ? "border-brand-green bg-brand-green/10 text-brand-green" : "border-slate-200 text-slate-500"}`}>% Percent</button>
                <button disabled={readOnly} onClick={() => update({ margin: { ...boq.margin, mode: "amount" } })} className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-bold ${boq.margin.mode === "amount" ? "border-brand-green bg-brand-green/10 text-brand-green" : "border-slate-200 text-slate-500"}`}>₹ Amount</button>
              </div>
              <input type="number" disabled={readOnly} value={boq.margin.value} onChange={(e) => update({ margin: { ...boq.margin, value: parseFloat(e.target.value) || 0 } })} className={`${CELL} w-full text-right`} />
              <div className="mt-3 flex justify-between text-sm">
                <span className="font-semibold text-muted">Selling Price</span>
                <span className="font-extrabold text-brand-green">{formatBoqCurrency(totals.sellingPrice)}</span>
              </div>
              <div className="mt-1 flex justify-between text-xs">
                <span className="text-slate-400">Est. Profit</span>
                <span className="font-bold text-ink">{formatBoqCurrency(totals.profit)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <h3 className="mb-2 font-bold text-ink">Notes</h3>
            <textarea disabled={readOnly} value={boq.notes} onChange={(e) => update({ notes: e.target.value })} rows={2}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-green focus:outline-none" placeholder="Terms, exclusions, remarks…" />
          </div>
        </div>

        {/* Totals + analytics + versions */}
        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <h3 className="mb-3 font-bold text-ink">Cost Summary</h3>
            <dl className="space-y-1.5 text-sm">
              <SumRow label="Material" value={formatBoqCurrency(totals.materialCost)} />
              {totals.discountTotal > 0 && <SumRow label="Discount" value={`− ${formatBoqCurrency(totals.discountTotal)}`} />}
              {totals.chargesTotal > 0 && <SumRow label="Charges" value={formatBoqCurrency(totals.chargesTotal)} />}
              <SumRow label="Taxable" value={formatBoqCurrency(totals.taxableAmount)} />
              <SumRow label="GST" value={formatBoqCurrency(totals.gstTotal)} />
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-extrabold text-ink">
                <dt>Grand Total</dt><dd>{formatBoqCurrency(totals.grandTotal)}</dd>
              </div>
              <SumRow label="Cost / kW" value={formatBoqCurrency(totals.costPerKw)} />
            </dl>
          </div>

          {distribution.length > 0 && (
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h3 className="mb-3 font-bold text-ink">Material Distribution</h3>
              <div className="space-y-2">
                {distribution.map((d) => (
                  <div key={d.category}>
                    <div className="flex justify-between text-[11px] font-semibold text-muted">
                      <span className="truncate">{d.category}</span>
                      <span>{Math.round((d.value / totals.materialCost) * 100)}%</span>
                    </div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${(d.value / totals.materialCost) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {boq.versions && boq.versions.length > 0 && (
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h3 className="mb-3 font-bold text-ink">Version History</h3>
              <ul className="space-y-2">
                {boq.versions.slice().reverse().map((v) => (
                  <li key={v._id} className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{v.name}</p>
                      <p className="text-[11px] text-slate-400">{formatBoqCurrency(v.totals?.grandTotal || 0)} · {new Date(v.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
                    </div>
                    {!readOnly && (
                      <button onClick={() => restore(v._id)} className="shrink-0 text-xs font-bold text-brand-green hover:underline">Restore</button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <h3 className="mb-2 font-bold text-ink">Approval</h3>
            <p className="mb-3 text-xs text-muted">Approving syncs cost & selling price into Finance, Quotation and the project value.</p>
            {boq.status !== "Approved" && boq.status !== "Final" ? (
              <button onClick={() => void changeStatus("Approved")} disabled={busy} className="btn-primary w-full text-sm">
                <CheckCircleIcon className="h-4 w-4" /> Approve BOQ
              </button>
            ) : (
              <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-green"><CheckCircleIcon className="h-4 w-4" /> Approved{boq.syncedAt ? " & synced" : ""}</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function SumRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-slate-500">
      <dt>{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  );
}
