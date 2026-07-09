"use client";

import { useState } from "react";
import { scheduleSurvey, type ScheduleSurveyPayload } from "@/lib/surveyApi";
import { LoaderIcon } from "@/components/dashboard/icons";

const FIELD =
  "w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
const LABEL = "mb-1.5 block text-xs font-bold text-muted";

// Schedule a new site survey (PRD §2). When `projectId`/`prefill` are supplied
// (from the project detail page) the customer fields open pre-populated.
export default function ScheduleSurveyModal({
  open,
  onClose,
  onScheduled,
  projectId,
  prefill,
}: {
  open: boolean;
  onClose: () => void;
  onScheduled: (surveyId: string) => void;
  projectId?: string;
  prefill?: Partial<ScheduleSurveyPayload["customer"]>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    customerName: prefill?.name || "",
    mobile: prefill?.mobile || "",
    email: prefill?.email || "",
    address: prefill?.address || "",
    assignedEngineer: "",
    scheduledDate: "",
    scheduledTime: "",
    customerNotified: false,
  });

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim()) {
      setError("Customer name is required.");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const survey = await scheduleSurvey({
        projectId,
        assignedEngineer: form.assignedEngineer,
        scheduledDate: form.scheduledDate || null,
        scheduledTime: form.scheduledTime,
        customerNotified: form.customerNotified,
        customer: {
          name: form.customerName,
          mobile: form.mobile,
          email: form.email,
          address: form.address,
          companyName: prefill?.companyName || "",
        },
      });
      onScheduled(survey._id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule survey");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-ink">Schedule Site Survey</h3>
            <p className="text-sm text-muted">Assign an engineer and set a date & time.</p>
          </div>
          <button onClick={onClose} className="text-2xl leading-none text-slate-400 hover:text-ink">
            &times;
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className={LABEL}>Customer Name *</label>
            <input
              className={FIELD}
              value={form.customerName}
              onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
              placeholder="e.g. Rahul Mehta"
            />
          </div>
          <div>
            <label className={LABEL}>Mobile</label>
            <input
              className={FIELD}
              value={form.mobile}
              onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
              placeholder="9820012345"
            />
          </div>
          <div>
            <label className={LABEL}>Email</label>
            <input
              className={FIELD}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="name@example.com"
            />
          </div>
          <div className="md:col-span-2">
            <label className={LABEL}>Installation Address</label>
            <input
              className={FIELD}
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Site address"
            />
          </div>
          <div>
            <label className={LABEL}>Survey Engineer</label>
            <input
              className={FIELD}
              value={form.assignedEngineer}
              onChange={(e) => setForm((f) => ({ ...f, assignedEngineer: e.target.value }))}
              placeholder="e.g. Suresh Kumar"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Date</label>
              <input
                type="date"
                className={FIELD}
                value={form.scheduledDate}
                onChange={(e) => setForm((f) => ({ ...f, scheduledDate: e.target.value }))}
              />
            </div>
            <div>
              <label className={LABEL}>Time</label>
              <input
                type="time"
                className={FIELD}
                value={form.scheduledTime}
                onChange={(e) => setForm((f) => ({ ...f, scheduledTime: e.target.value }))}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-muted md:col-span-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-green"
              checked={form.customerNotified}
              onChange={(e) => setForm((f) => ({ ...f, customerNotified: e.target.checked }))}
            />
            Send customer notification
          </label>

          <div className="mt-2 flex justify-end gap-3 md:col-span-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-muted hover:bg-slate-50"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-60">
              {saving ? <LoaderIcon className="h-4 w-4" /> : null}
              Schedule Survey
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
