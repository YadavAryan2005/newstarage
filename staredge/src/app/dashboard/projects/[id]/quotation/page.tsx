"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  getProject,
  getWorkspace,
  saveWorkspace,
  buildQuotationFromBoq,
  formatCurrency,
  type Project,
  type ProjectWorkspace,
  type QuotationLineItem,
} from "@/lib/dashboardApi";
import type { BoqInputs, BoqItem } from "@/lib/boq";
import { calculateBoq } from "@/lib/boq";
import {
  ArrowLeftIcon,
  SaveIcon,
  RefreshIcon,
  FileTextIcon,
  PlusIcon,
  TrashIcon,
  LoaderIcon,
} from "@/components/dashboard/icons";

const GST_RATE = 0.138;

function totalsFor(items: QuotationLineItem[]) {
  const subtotal = items.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const gst = Math.round(subtotal * GST_RATE);
  return { subtotal, gst, total: subtotal + gst };
}

export default function QuotationPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [workspace, setWorkspace] = useState<ProjectWorkspace | null>(null);
  const [lineItems, setLineItems] = useState<QuotationLineItem[]>([]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        setLoading(true);
        const [p, ws] = await Promise.all([getProject(id), getWorkspace(id)]);
        setProject(p);
        setWorkspace(ws.data);
        setLineItems(ws.data.quotation?.lineItems || []);
        setNotes(ws.data.quotation?.notes || "");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading || !project) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
        <p className="text-sm font-semibold">Loading quotation...</p>
      </div>
    );
  }

  const { subtotal, gst, total } = totalsFor(lineItems);
  const hasBoq = Boolean(workspace?.boq?.items?.length || workspace?.boq?.inputs);

  const updateLine = (lineId: string, field: keyof QuotationLineItem, value: string | number) => {
    setLineItems((prev) =>
      prev.map((row) => {
        if (row.id !== lineId) return row;
        const updated = { ...row, [field]: value };
        if (field === "quantity" || field === "rate") {
          updated.amount = (Number(updated.quantity) || 0) * (Number(updated.rate) || 0);
        }
        return updated;
      })
    );
    setSavedAt(null);
  };

  const addLine = () => {
    setLineItems((prev) => [
      ...prev,
      { id: `line-${Date.now()}`, description: "New item", quantity: 1, unit: "Nos", rate: 0, amount: 0 },
    ]);
    setSavedAt(null);
  };

  const removeLine = (lineId: string) => {
    setLineItems((prev) => prev.filter((r) => r.id !== lineId));
    setSavedAt(null);
  };

  const syncFromBoq = () => {
    if (!workspace?.boq?.inputs) return;
    const inputs = workspace.boq.inputs as BoqInputs;
    const items: BoqItem[] = workspace.boq.items?.length ? workspace.boq.items : calculateBoq(inputs);
    const built = buildQuotationFromBoq(inputs, items);
    setLineItems(built.lineItems);
    setSavedAt(null);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const t = totalsFor(lineItems);
      await saveWorkspace(id, {
        quotation: { lineItems, ...t, notes, updatedAt: new Date().toISOString() },
      });
      setSavedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <button
          onClick={() => router.push(`/dashboard/projects/${id}`)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeftIcon className="h-4 w-4" /> Back to {project.contactName}
        </button>
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <FileTextIcon className="h-5 w-5 text-brand-green" /> Project Quotation
        </h2>
        <div className="flex items-center gap-2">
          {savedAt && <span className="text-xs font-semibold text-brand-green">Saved {savedAt}</span>}
          <button
            onClick={syncFromBoq}
            disabled={!hasBoq}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-ink hover:bg-slate-50 disabled:opacity-50"
            title={hasBoq ? "Rebuild from BOQ" : "Complete the BOQ first"}
          >
            <RefreshIcon className="h-4 w-4" /> Sync from BOQ
          </button>
          <button
            onClick={handleSave}
            disabled={saving || lineItems.length === 0}
            className="btn-primary text-sm disabled:opacity-50"
          >
            {saving ? <LoaderIcon className="h-4 w-4" /> : <SaveIcon className="h-4 w-4" />}
            Save Quotation
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <p className="text-sm text-muted">
        Pulled from your BOQ. Edit line items and totals, add custom rows, then save — the total
        flows into the project value and proposal.
      </p>

      {lineItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 p-12 text-center text-muted">
          <p className="font-semibold text-ink">No quotation yet</p>
          <p className="mt-2 text-sm">
            {hasBoq
              ? 'Click "Sync from BOQ" to build your quotation from the saved material list.'
              : "Complete the BOQ tool first, then come back to build the quotation."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left font-bold">Description</th>
                  <th className="w-20 px-4 py-3 text-right font-bold">Qty</th>
                  <th className="w-20 px-4 py-3 text-left font-bold">Unit</th>
                  <th className="w-28 px-4 py-3 text-right font-bold">Rate (₹)</th>
                  <th className="w-32 px-4 py-3 text-right font-bold">Amount</th>
                  <th className="w-10 px-2 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {lineItems.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <input
                        className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 font-medium text-ink focus:border-slate-200 focus:bg-white focus:outline-none"
                        value={row.description}
                        onChange={(e) => updateLine(row.id, "description", e.target.value)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-right focus:border-brand-green focus:outline-none"
                        value={row.quantity}
                        onChange={(e) => updateLine(row.id, "quantity", Number(e.target.value))}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs focus:border-brand-green focus:outline-none"
                        value={row.unit}
                        onChange={(e) => updateLine(row.id, "unit", e.target.value)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-right focus:border-brand-green focus:outline-none"
                        value={row.rate}
                        onChange={(e) => updateLine(row.id, "rate", Number(e.target.value))}
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-ink">{formatCurrency(row.amount)}</td>
                    <td className="px-2 py-3 text-right">
                      <button
                        onClick={() => removeLine(row.id)}
                        className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500"
                        aria-label="Remove line"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
            <button
              onClick={addLine}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-green/20 bg-brand-green/10 px-4 py-2 text-sm font-bold text-brand-green hover:bg-brand-green/15"
            >
              <PlusIcon className="h-4 w-4" /> Add Line
            </button>
          </div>

          <div className="space-y-2 border-t border-slate-100 bg-slate-50/70 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Subtotal</span>
              <span className="font-bold text-ink">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">GST (13.8%)</span>
              <span className="font-bold text-ink">{formatCurrency(gst)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
              <span className="font-extrabold text-ink">Total</span>
              <span className="font-extrabold text-brand-green">{formatCurrency(total)}</span>
            </div>
          </div>
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-bold uppercase text-muted">Notes / Terms</label>
        <textarea
          rows={3}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            setSavedAt(null);
          }}
          placeholder="Payment terms, validity, exclusions..."
        />
      </div>
    </div>
  );
}
