"use client";

import { useEffect, useState } from "react";
import { createVendor, updateVendor, type Vendor } from "@/lib/financeApi";
import { XIcon, LoaderIcon } from "@/components/dashboard/icons";

type Props = {
  open: boolean;
  vendor?: Vendor | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function VendorModal({ open, vendor, onClose, onSaved }: Props) {
  const [form, setForm] = useState<Partial<Vendor>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setError(null);
      setForm(vendor ? { ...vendor } : { openingBalance: 0 });
    })();
  }, [open, vendor]);

  if (!open) return null;

  const set = <K extends keyof Vendor>(key: K, value: Vendor[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName?.trim()) {
      setError("Company name is required");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const payload = { ...form, openingBalance: Number(form.openingBalance || 0) };
      if (vendor) await updateVendor(vendor._id, payload);
      else await createVendor(payload);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save vendor");
    } finally {
      setSaving(false);
    }
  };

  const field = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
  const label = "mb-1 block text-xs font-bold uppercase tracking-wide text-muted";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-extrabold text-ink">{vendor ? "Edit vendor" : "New vendor"}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"><XIcon className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4 p-6">
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
          <div>
            <label className={label}>Company name</label>
            <input value={form.companyName || ""} onChange={(e) => set("companyName", e.target.value)} className={field} autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={label}>GST number</label><input value={form.gstNumber || ""} onChange={(e) => set("gstNumber", e.target.value)} className={field} /></div>
            <div><label className={label}>Contact person</label><input value={form.contactPerson || ""} onChange={(e) => set("contactPerson", e.target.value)} className={field} /></div>
            <div><label className={label}>Phone</label><input value={form.phone || ""} onChange={(e) => set("phone", e.target.value)} className={field} /></div>
            <div><label className={label}>Email</label><input value={form.email || ""} onChange={(e) => set("email", e.target.value)} className={field} /></div>
            <div><label className={label}>Payment terms</label><input value={form.paymentTerms || ""} onChange={(e) => set("paymentTerms", e.target.value)} className={field} placeholder="e.g. Net 30" /></div>
            <div><label className={label}>Opening balance (₹)</label><input type="number" value={form.openingBalance ?? 0} onChange={(e) => set("openingBalance", Number(e.target.value))} className={field} /></div>
          </div>
          <div><label className={label}>Address</label><textarea value={form.address || ""} onChange={(e) => set("address", e.target.value)} className={`${field} min-h-[60px]`} /></div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-muted hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60">
              {saving && <LoaderIcon className="h-4 w-4" />}{vendor ? "Save" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
