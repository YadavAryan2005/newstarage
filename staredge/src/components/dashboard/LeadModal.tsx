"use client";

import { useEffect, useState } from "react";
import {
  createLead,
  updateLead,
  CUSTOMER_TYPES,
  ROOF_TYPES,
  TIMELINES,
  LEAD_SOURCES,
  PRIORITIES,
  type Lead,
  type LeadInput,
} from "@/lib/leadsApi";
import { XIcon, LoaderIcon } from "@/components/dashboard/icons";
import Select from "@/components/dashboard/Select";

type Props = {
  open: boolean;
  lead?: Lead | null;
  onClose: () => void;
  onSaved: () => void;
};

const emptyForm: LeadInput = {
  customerName: "",
  companyName: "",
  mobile: "",
  altMobile: "",
  email: "",
  gstNumber: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  mapsLink: "",
  customerType: "Residential",
  systemSizeKw: 0,
  monthlyBill: 0,
  roofType: "RCC",
  timeline: "Just Exploring",
  source: "Website",
  assignedTo: "",
  priority: "Medium",
  expectedValue: 0,
  expectedCloseDate: "",
  notes: "",
  campaignName: "",
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  costPerLead: 0,
};

function toDateInput(value?: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

export default function LeadModal({ open, lead, onClose, onSaved }: Props) {
  const [form, setForm] = useState<LeadInput>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setError(null);
      if (lead) {
        setForm({
          customerName: lead.customerName,
          companyName: lead.companyName,
          mobile: lead.mobile,
          altMobile: lead.altMobile,
          email: lead.email,
          gstNumber: lead.gstNumber,
          address: lead.address,
          city: lead.city,
          state: lead.state,
          pincode: lead.pincode,
          mapsLink: lead.mapsLink,
          customerType: lead.customerType,
          systemSizeKw: lead.systemSizeKw,
          monthlyBill: lead.monthlyBill,
          roofType: lead.roofType,
          timeline: lead.timeline,
          source: lead.source,
          assignedTo: lead.assignedTo,
          priority: lead.priority,
          expectedValue: lead.expectedValue,
          expectedCloseDate: toDateInput(lead.expectedCloseDate),
          notes: lead.notes,
          campaignName: lead.campaignName,
          utmSource: lead.utmSource,
          utmMedium: lead.utmMedium,
          utmCampaign: lead.utmCampaign,
          costPerLead: lead.costPerLead,
        });
      } else {
        setForm(emptyForm);
      }
    })();
  }, [open, lead]);

  if (!open) return null;

  const set = <K extends keyof LeadInput>(key: K, value: LeadInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName?.trim()) {
      setError("Customer name is required");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      if (lead) await updateLead(lead._id, form);
      else await createLead(form);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save lead");
    } finally {
      setSaving(false);
    }
  };

  const field =
    "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
  const label = "mb-1 block text-xs font-bold uppercase tracking-wide text-muted";
  const section = "text-sm font-extrabold text-ink";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <h2 className="text-lg font-extrabold text-ink">{lead ? "Edit lead" : "New lead"}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-6 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Basic */}
          <div className="space-y-3">
            <p className={section}>Basic information</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={label}>Customer name *</label>
                <input value={form.customerName} onChange={(e) => set("customerName", e.target.value)} className={field} placeholder="e.g. Rahul Sharma" autoFocus />
              </div>
              <div>
                <label className={label}>Company (optional)</label>
                <input value={form.companyName} onChange={(e) => set("companyName", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>GST number (optional)</label>
                <input value={form.gstNumber} onChange={(e) => set("gstNumber", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>Mobile</label>
                <input value={form.mobile} onChange={(e) => set("mobile", e.target.value)} className={field} placeholder="+91…" />
              </div>
              <div>
                <label className={label}>Alternate number</label>
                <input value={form.altMobile} onChange={(e) => set("altMobile", e.target.value)} className={field} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Email</label>
                <input value={form.email} onChange={(e) => set("email", e.target.value)} className={field} />
              </div>
            </div>
          </div>

          {/* Address */}
          <div className="space-y-3">
            <p className={section}>Address</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={label}>Full address</label>
                <input value={form.address} onChange={(e) => set("address", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>City</label>
                <input value={form.city} onChange={(e) => set("city", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>State</label>
                <input value={form.state} onChange={(e) => set("state", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>Pincode</label>
                <input value={form.pincode} onChange={(e) => set("pincode", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>Google Maps link</label>
                <input value={form.mapsLink} onChange={(e) => set("mapsLink", e.target.value)} className={field} placeholder="https://maps…" />
              </div>
            </div>
          </div>

          {/* Project */}
          <div className="space-y-3">
            <p className={section}>Project information</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={label}>Customer type</label>
                <Select value={form.customerType || ""} onChange={(v) => set("customerType", v as LeadInput["customerType"])} options={CUSTOMER_TYPES} ariaLabel="Customer type" />
              </div>
              <div>
                <label className={label}>Roof type</label>
                <Select value={form.roofType || ""} onChange={(v) => set("roofType", v as LeadInput["roofType"])} options={ROOF_TYPES} ariaLabel="Roof type" />
              </div>
              <div>
                <label className={label}>Estimated system size (kW)</label>
                <input type="number" min={0} value={form.systemSizeKw ?? 0} onChange={(e) => set("systemSizeKw", Number(e.target.value))} className={field} />
              </div>
              <div>
                <label className={label}>Monthly electricity bill (₹)</label>
                <input type="number" min={0} value={form.monthlyBill ?? 0} onChange={(e) => set("monthlyBill", Number(e.target.value))} className={field} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Installation timeline</label>
                <Select value={form.timeline || ""} onChange={(v) => set("timeline", v as LeadInput["timeline"])} options={TIMELINES} ariaLabel="Timeline" />
              </div>
            </div>
          </div>

          {/* Source & internal */}
          <div className="space-y-3">
            <p className={section}>Source &amp; internal</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={label}>Lead source</label>
                <Select value={form.source || ""} onChange={(v) => set("source", v as LeadInput["source"])} options={LEAD_SOURCES} ariaLabel="Lead source" />
              </div>
              <div>
                <label className={label}>Priority</label>
                <Select value={form.priority || ""} onChange={(v) => set("priority", v as LeadInput["priority"])} options={PRIORITIES} ariaLabel="Priority" />
              </div>
              <div>
                <label className={label}>Assigned sales person</label>
                <input value={form.assignedTo} onChange={(e) => set("assignedTo", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>Expected project value (₹)</label>
                <input type="number" min={0} value={form.expectedValue ?? 0} onChange={(e) => set("expectedValue", Number(e.target.value))} className={field} />
              </div>
              <div>
                <label className={label}>Expected closing date</label>
                <input type="date" value={form.expectedCloseDate || ""} onChange={(e) => set("expectedCloseDate", e.target.value)} className={field} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Notes</label>
                <textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} className={`${field} min-h-[72px]`} />
              </div>
            </div>
          </div>

          {/* Attribution */}
          <div className="space-y-3">
            <p className={section}>Marketing attribution <span className="font-medium normal-case text-muted">(optional)</span></p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={label}>Campaign name</label>
                <input value={form.campaignName} onChange={(e) => set("campaignName", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>Cost per lead (₹)</label>
                <input type="number" min={0} value={form.costPerLead ?? 0} onChange={(e) => set("costPerLead", Number(e.target.value))} className={field} />
              </div>
              <div>
                <label className={label}>UTM source</label>
                <input value={form.utmSource} onChange={(e) => set("utmSource", e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>UTM medium</label>
                <input value={form.utmMedium} onChange={(e) => set("utmMedium", e.target.value)} className={field} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>UTM campaign</label>
                <input value={form.utmCampaign} onChange={(e) => set("utmCampaign", e.target.value)} className={field} />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-muted hover:bg-slate-50">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
            >
              {saving && <LoaderIcon className="h-4 w-4" />}
              {lead ? "Save changes" : "Create lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
