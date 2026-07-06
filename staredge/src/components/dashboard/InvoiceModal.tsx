"use client";

import { useEffect, useMemo, useState } from "react";
import {
  createInvoice,
  updateInvoice,
  INVOICE_TYPES,
  type Invoice,
  type InvoiceInput,
  type InvoiceLineItem,
} from "@/lib/financeApi";
import { formatCurrency, type Project } from "@/lib/dashboardApi";
import { XIcon, LoaderIcon, PlusIcon, TrashIcon } from "@/components/dashboard/icons";
import Select from "@/components/dashboard/Select";

type Props = {
  open: boolean;
  invoice?: Invoice | null;
  projects: Project[];
  onClose: () => void;
  onSaved: () => void;
};

const blankItem = (): InvoiceLineItem => ({ description: "", quantity: 1, unit: "Nos", rate: 0, amount: 0 });

export default function InvoiceModal({ open, invoice, projects, onClose, onSaved }: Props) {
  const [form, setForm] = useState<InvoiceInput>({ customerName: "", lineItems: [blankItem()], gstRate: 18 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setError(null);
      if (invoice) {
        setForm({
          invoiceNumber: invoice.invoiceNumber,
          invoiceType: invoice.invoiceType,
          status: invoice.status,
          customerName: invoice.customerName,
          customerAddress: invoice.customerAddress,
          customerGst: invoice.customerGst,
          projectId: invoice.projectId || "",
          issueDate: invoice.issueDate?.slice(0, 10),
          dueDate: invoice.dueDate?.slice(0, 10) || "",
          lineItems: invoice.lineItems.length ? invoice.lineItems : [blankItem()],
          gstRate: invoice.gstRate,
          amountPaid: invoice.amountPaid,
          upiId: invoice.upiId,
          notes: invoice.notes,
        });
      } else {
        setForm({
          customerName: "",
          invoiceType: "GST",
          lineItems: [blankItem()],
          gstRate: 18,
          issueDate: new Date().toISOString().slice(0, 10),
          amountPaid: 0,
        });
      }
    })();
  }, [open, invoice]);

  const totals = useMemo(() => {
    const subtotal = (form.lineItems || []).reduce((s, it) => s + Number(it.quantity || 0) * Number(it.rate || 0), 0);
    const gst = Math.round((subtotal * Number(form.gstRate ?? 18)) / 100);
    return { subtotal, gst, total: subtotal + gst };
  }, [form.lineItems, form.gstRate]);

  if (!open) return null;

  const setItem = (idx: number, key: keyof InvoiceLineItem, value: string | number) => {
    setForm((f) => {
      const items = [...(f.lineItems || [])];
      items[idx] = { ...items[idx], [key]: value } as InvoiceLineItem;
      items[idx].amount = Number(items[idx].quantity || 0) * Number(items[idx].rate || 0);
      return { ...f, lineItems: items };
    });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim()) {
      setError("Customer name is required");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const project = projects.find((p) => p._id === form.projectId);
      const payload: InvoiceInput = { ...form, projectRef: project?.projectName || "" };
      if (invoice) await updateInvoice(invoice._id, payload);
      else await createInvoice(payload);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save invoice");
    } finally {
      setSaving(false);
    }
  };

  const field = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
  const label = "mb-1 block text-xs font-bold uppercase tracking-wide text-muted";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-extrabold text-ink">{invoice ? "Edit invoice" : "New invoice"}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"><XIcon className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4 p-6">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div><label className={label}>Customer name</label><input value={form.customerName} onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))} className={field} autoFocus /></div>
            <div><label className={label}>Customer GST</label><input value={form.customerGst || ""} onChange={(e) => setForm((f) => ({ ...f, customerGst: e.target.value }))} className={field} /></div>
            <div>
              <label className={label}>Invoice type</label>
              <Select value={form.invoiceType || ""} onChange={(v) => setForm((f) => ({ ...f, invoiceType: v }))} options={INVOICE_TYPES} ariaLabel="Invoice type" />
            </div>
            <div>
              <label className={label}>Project</label>
              <Select
                value={form.projectId || ""}
                onChange={(v) => setForm((f) => ({ ...f, projectId: v }))}
                options={[{ value: "", label: "— No project —" }, ...projects.map((p) => ({ value: p._id, label: p.projectName }))]}
                ariaLabel="Project"
              />
            </div>
            <div><label className={label}>Issue date</label><input type="date" value={form.issueDate || ""} onChange={(e) => setForm((f) => ({ ...f, issueDate: e.target.value }))} className={field} /></div>
            <div><label className={label}>Due date</label><input type="date" value={form.dueDate || ""} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))} className={field} /></div>
          </div>

          {/* Line items */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className={label + " mb-0"}>Line items</label>
              <button type="button" onClick={() => setForm((f) => ({ ...f, lineItems: [...(f.lineItems || []), blankItem()] }))} className="flex items-center gap-1 text-xs font-bold text-brand-green hover:underline">
                <PlusIcon className="h-3.5 w-3.5" /> Add row
              </button>
            </div>
            <div className="space-y-2">
              {(form.lineItems || []).map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <input value={it.description} onChange={(e) => setItem(idx, "description", e.target.value)} placeholder="Description" className={`${field} col-span-5`} />
                  <input type="number" value={it.quantity} onChange={(e) => setItem(idx, "quantity", Number(e.target.value))} placeholder="Qty" className={`${field} col-span-2`} />
                  <input type="number" value={it.rate} onChange={(e) => setItem(idx, "rate", Number(e.target.value))} placeholder="Rate" className={`${field} col-span-2`} />
                  <div className="col-span-2 truncate text-right text-sm font-semibold text-ink">{formatCurrency(it.amount)}</div>
                  <button type="button" onClick={() => setForm((f) => ({ ...f, lineItems: (f.lineItems || []).filter((_, i) => i !== idx) }))} className="col-span-1 rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className={label}>GST rate (%)</label><input type="number" value={form.gstRate ?? 18} onChange={(e) => setForm((f) => ({ ...f, gstRate: Number(e.target.value) }))} className={field} /></div>
            <div><label className={label}>Amount paid (₹)</label><input type="number" value={form.amountPaid ?? 0} onChange={(e) => setForm((f) => ({ ...f, amountPaid: Number(e.target.value) }))} className={field} /></div>
            <div><label className={label}>UPI ID (for QR)</label><input value={form.upiId || ""} onChange={(e) => setForm((f) => ({ ...f, upiId: e.target.value }))} className={field} placeholder="name@bank" /></div>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between py-0.5"><span className="text-muted">Subtotal</span><span className="font-semibold">{formatCurrency(totals.subtotal)}</span></div>
            <div className="flex justify-between py-0.5"><span className="text-muted">GST ({form.gstRate ?? 18}%)</span><span className="font-semibold">{formatCurrency(totals.gst)}</span></div>
            <div className="mt-1 flex justify-between border-t border-slate-200 pt-1.5 text-base"><span className="font-bold">Total</span><span className="font-extrabold text-brand-green">{formatCurrency(totals.total)}</span></div>
          </div>

          <div><label className={label}>Notes</label><textarea value={form.notes || ""} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className={`${field} min-h-[50px]`} /></div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-muted hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60">
              {saving && <LoaderIcon className="h-4 w-4" />}{invoice ? "Save" : "Create invoice"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
