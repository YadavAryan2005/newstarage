"use client";

import { useEffect, useState } from "react";
import { updateProject, type CreateProjectPayload, type Project } from "@/lib/dashboardApi";
import { PROJECT_STAGES } from "@/lib/pipeline";
import { LoaderIcon } from "./icons";

// dueDate arrives as ISO; the <input type="date"> needs a yyyy-MM-dd value.
function toDateInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

const FIELD =
  "w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
const LABEL = "mb-1.5 block text-xs font-bold text-muted";

export default function EditProjectModal({
  project,
  onClose,
  onSaved,
}: {
  project: Project | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<CreateProjectPayload>({ projectName: "", contactName: "" });

  useEffect(() => {
    if (!project) return;
    void (async () => {
      setForm({
        projectName: project.projectName,
        contactName: project.contactName,
        contactPhone: project.contactPhone,
        contactEmail: project.contactEmail,
        companyName: project.companyName,
        city: project.city,
        state: project.state,
        propertyType: project.propertyType,
        capacityKw: project.capacityKw,
        monthlyBill: project.monthlyBill,
        priority: project.priority,
        stage: project.stage,
        quotedAmount: project.quotedAmount ?? null,
        projectManager: project.projectManager,
        salesExecutive: project.salesExecutive,
        dueDate: toDateInput(project.dueDate),
      });
      setError(null);
    })();
  }, [project]);

  if (!project) return null;

  const set = (k: keyof CreateProjectPayload, v: string | number | null) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.projectName?.trim() || !form.contactName?.trim()) {
      setError("Project name and contact name are required.");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await updateProject(project._id, form);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update project");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-ink">Edit Project</h3>
            <p className="text-sm text-muted">Update the details for {project.projectName}.</p>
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
            <label className={LABEL}>Project Name *</label>
            <input className={FIELD} value={form.projectName} onChange={(e) => set("projectName", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Contact Name *</label>
            <input className={FIELD} value={form.contactName} onChange={(e) => set("contactName", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Phone</label>
            <input className={FIELD} value={form.contactPhone ?? ""} onChange={(e) => set("contactPhone", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Email</label>
            <input className={FIELD} value={form.contactEmail ?? ""} onChange={(e) => set("contactEmail", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Company Name</label>
            <input className={FIELD} value={form.companyName ?? ""} onChange={(e) => set("companyName", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Property Type</label>
            <select className={FIELD} value={form.propertyType} onChange={(e) => set("propertyType", e.target.value)}>
              <option>Residential</option>
              <option>Commercial</option>
              <option>Industrial</option>
              <option>Ground Mounted</option>
            </select>
          </div>
          <div>
            <label className={LABEL}>City</label>
            <input className={FIELD} value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>State</label>
            <input className={FIELD} value={form.state ?? ""} onChange={(e) => set("state", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>System Size (kW)</label>
            <input
              type="number"
              step="0.1"
              className={FIELD}
              value={form.capacityKw ?? 0}
              onChange={(e) => set("capacityKw", parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className={LABEL}>Monthly Bill (₹)</label>
            <input className={FIELD} value={form.monthlyBill ?? ""} onChange={(e) => set("monthlyBill", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Stage</label>
            <select className={FIELD} value={form.stage} onChange={(e) => set("stage", e.target.value)}>
              {PROJECT_STAGES.map((s) => (
                <option key={s.stage}>{s.stage}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL}>Priority</label>
            <select className={FIELD} value={form.priority} onChange={(e) => set("priority", e.target.value)}>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
              <option>Urgent</option>
            </select>
          </div>
          <div>
            <label className={LABEL}>Project Value (₹)</label>
            <input
              type="number"
              className={FIELD}
              value={form.quotedAmount ?? ""}
              onChange={(e) => set("quotedAmount", e.target.value ? parseFloat(e.target.value) : null)}
            />
          </div>
          <div>
            <label className={LABEL}>Target / Due Date</label>
            <input type="date" className={FIELD} value={form.dueDate || ""} onChange={(e) => set("dueDate", e.target.value || null)} />
          </div>
          <div>
            <label className={LABEL}>Project Manager</label>
            <input className={FIELD} value={form.projectManager ?? ""} onChange={(e) => set("projectManager", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Sales Executive</label>
            <input className={FIELD} value={form.salesExecutive ?? ""} onChange={(e) => set("salesExecutive", e.target.value)} />
          </div>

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
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
