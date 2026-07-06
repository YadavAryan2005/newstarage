"use client";

import { useEffect, useState } from "react";
import {
  createTransaction,
  updateTransaction,
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_MODES,
  type Transaction,
  type TransactionInput,
  type TxType,
  type Vendor,
} from "@/lib/financeApi";
import type { Project } from "@/lib/dashboardApi";
import { XIcon, LoaderIcon } from "@/components/dashboard/icons";
import Select from "@/components/dashboard/Select";

type Props = {
  open: boolean;
  type: TxType;
  tx?: Transaction | null;
  projects: Project[];
  vendors: Vendor[];
  onClose: () => void;
  onSaved: () => void;
};

function toDateInput(value?: string | null): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  return new Date(value).toISOString().slice(0, 10);
}

export default function TransactionModal({ open, type, tx, projects, vendors, onClose, onSaved }: Props) {
  const [form, setForm] = useState<TransactionInput>({ type, amount: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setError(null);
      if (tx) {
        setForm({
          type: tx.type,
          category: tx.category,
          amount: tx.amount,
          gstIncluded: tx.gstIncluded,
          gstAmount: tx.gstAmount,
          paymentMode: tx.paymentMode,
          date: toDateInput(tx.date),
          customerName: tx.customerName,
          partyName: tx.partyName,
          vendorId: tx.vendorId || "",
          projectId: tx.projectId || "",
          invoiceNumber: tx.invoiceNumber,
          remarks: tx.remarks,
        });
      } else {
        setForm({
          type,
          amount: 0,
          category: type === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
          paymentMode: "Bank Transfer",
          date: toDateInput(),
          gstIncluded: false,
        });
      }
    })();
  }, [open, tx, type]);

  if (!open) return null;

  const isIncome = form.type === "income";
  const categories = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const set = <K extends keyof TransactionInput>(key: K, value: TransactionInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      setError("Enter a valid amount");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const project = projects.find((p) => p._id === form.projectId);
      const payload: TransactionInput = {
        ...form,
        amount: Number(form.amount),
        gstAmount: Number(form.gstAmount || 0),
        projectRef: project?.projectName || "",
      };
      if (tx) await updateTransaction(tx._id, payload);
      else await createTransaction(payload);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save transaction");
    } finally {
      setSaving(false);
    }
  };

  const field = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
  const label = "mb-1 block text-xs font-bold uppercase tracking-wide text-muted";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-xl overflow-auto rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-extrabold text-ink">
            {tx ? "Edit" : "Record"} {isIncome ? "income" : "expense"}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink">
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-6">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>Category</label>
              <Select value={form.category || ""} onChange={(v) => set("category", v)} options={categories} ariaLabel="Category" />
            </div>
            <div>
              <label className={label}>Amount (₹)</label>
              <input type="number" min={0} value={form.amount || ""} onChange={(e) => set("amount", Number(e.target.value))} className={field} placeholder="0" autoFocus />
            </div>
            <div>
              <label className={label}>{isIncome ? "Customer name" : "Vendor / party"}</label>
              {isIncome ? (
                <input value={form.customerName || ""} onChange={(e) => set("customerName", e.target.value)} className={field} placeholder="Customer name" />
              ) : (
                <Select
                  value={form.vendorId || ""}
                  onChange={(v) => { const vend = vendors.find((x) => x._id === v); set("vendorId", v); set("partyName", vend?.companyName || ""); }}
                  options={[{ value: "", label: "— No vendor —" }, ...vendors.map((v) => ({ value: v._id, label: v.companyName }))]}
                  ariaLabel="Vendor"
                />
              )}
            </div>
            <div>
              <label className={label}>Payment mode</label>
              <Select value={form.paymentMode || ""} onChange={(v) => set("paymentMode", v)} options={PAYMENT_MODES} ariaLabel="Payment mode" />
            </div>
            <div>
              <label className={label}>Date</label>
              <input type="date" value={form.date} onChange={(e) => set("date", e.target.value)} className={field} />
            </div>
            <div>
              <label className={label}>Project (optional)</label>
              <Select
                value={form.projectId || ""}
                onChange={(v) => set("projectId", v)}
                options={[{ value: "", label: "— No project —" }, ...projects.map((p) => ({ value: p._id, label: p.projectName }))]}
                ariaLabel="Project"
              />
            </div>
            <div>
              <label className={label}>GST amount (₹)</label>
              <input type="number" min={0} value={form.gstAmount || ""} onChange={(e) => set("gstAmount", Number(e.target.value))} className={field} placeholder="0" />
            </div>
            <div>
              <label className={label}>Invoice no.</label>
              <input value={form.invoiceNumber || ""} onChange={(e) => set("invoiceNumber", e.target.value)} className={field} placeholder="Optional" />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={form.gstIncluded || false} onChange={(e) => set("gstIncluded", e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-green" />
            Amount is GST-inclusive
          </label>

          <div>
            <label className={label}>Remarks</label>
            <textarea value={form.remarks || ""} onChange={(e) => set("remarks", e.target.value)} className={`${field} min-h-[60px]`} placeholder="Optional notes" />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-muted hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60">
              {saving && <LoaderIcon className="h-4 w-4" />}
              {tx ? "Save" : "Record"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
