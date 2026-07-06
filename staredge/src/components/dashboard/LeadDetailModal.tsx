"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  addLeadActivity,
  updateLeadStatus,
  convertLead,
  leadStatusColor,
  leadStatusLabel,
  priorityBadge,
  LEAD_STATUSES,
  COMM_TYPES,
  type Lead,
  type LeadStatus,
} from "@/lib/leadsApi";
import { formatCurrency } from "@/lib/dashboardApi";
import { formatRelativeTime } from "@/lib/pipeline";
import Select from "@/components/dashboard/Select";
import {
  XIcon,
  PhoneIcon,
  MailIcon,
  MapPinIcon,
  UserIcon,
  CheckCircleIcon,
  EditIcon,
  ArrowRightIcon,
  PlusIcon,
  LoaderIcon,
  ClockIcon,
  BuildingIcon,
  SunIcon,
} from "@/components/dashboard/icons";

type Props = {
  lead: Lead | null;
  onClose: () => void;
  onChanged: (lead?: Lead) => void;
  onEdit: (lead: Lead) => void;
};

export default function LeadDetailModal({ lead, onClose, onChanged, onEdit }: Props) {
  const [data, setData] = useState<Lead | null>(lead);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Follow-up form
  const [fu, setFu] = useState({ commType: "Call", title: "", note: "", nextAction: "", nextFollowUpAt: "" });

  // Convert flow
  const [converting, setConverting] = useState(false);
  const [conv, setConv] = useState({ projectManager: "", expectedStartDate: "", expectedCompletionDate: "" });
  const [convertedCode, setConvertedCode] = useState<string | null>(null);
  const [convertedProjectId, setConvertedProjectId] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setData(lead);
      setConverting(false);
      setConvertedCode(null);
      setConvertedProjectId(null);
      setError(null);
      setFu({ commType: "Call", title: "", note: "", nextAction: "", nextFollowUpAt: "" });
    })();
  }, [lead]);

  if (!data) return null;

  const isConverted = data.status === "Converted" || Boolean(data.convertedProjectId);
  const field =
    "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
  const label = "mb-1 block text-xs font-bold uppercase tracking-wide text-muted";

  const changeStatus = async (status: LeadStatus) => {
    if (status === data.status) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await updateLeadStatus(data._id, status);
      setData(updated);
      onChanged(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setBusy(false);
    }
  };

  const logFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fu.title.trim() && !fu.note.trim()) {
      setError("Add a title or note for the follow-up");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await addLeadActivity(data._id, {
        commType: fu.commType as Lead["activities"][number]["commType"],
        title: fu.title,
        note: fu.note,
        nextAction: fu.nextAction,
        nextFollowUpAt: fu.nextFollowUpAt || null,
      });
      setData(updated);
      onChanged(updated);
      setFu({ commType: "Call", title: "", note: "", nextAction: "", nextFollowUpAt: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log follow-up");
    } finally {
      setBusy(false);
    }
  };

  const doConvert = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await convertLead(data._id, conv);
      setData(res.data.lead);
      setConvertedCode(res.data.project.code || res.data.lead.convertedProjectCode);
      setConvertedProjectId(res.data.project._id);
      setConverting(false);
      onChanged(res.data.lead);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed");
    } finally {
      setBusy(false);
    }
  };

  const timeline = [...data.activities].sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
  );

  const detailRows: { icon: typeof PhoneIcon; text: string }[] = [
    { icon: PhoneIcon, text: [data.mobile, data.altMobile].filter(Boolean).join(" · ") || "No phone" },
    { icon: MailIcon, text: data.email || "No email" },
    { icon: MapPinIcon, text: [data.address, data.city, data.state, data.pincode].filter(Boolean).join(", ") || "No address" },
    { icon: UserIcon, text: data.assignedTo ? `Assigned to ${data.assignedTo}` : "Unassigned" },
    { icon: BuildingIcon, text: `${data.customerType} · ${data.roofType} roof · ${data.timeline}` },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-xl flex-col overflow-hidden bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-extrabold text-ink">{data.customerName}</h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${leadStatusColor(data.status)}`}>
                {leadStatusLabel(data.status)}
              </span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${priorityBadge(data.priority)}`}>
                {data.priority}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {data.companyName || data.source} · {data.systemSizeKw || 0} kW ·{" "}
              {data.expectedValue > 0 ? formatCurrency(data.expectedValue) : "No value"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {!isConverted && (
              <button onClick={() => onEdit(data)} title="Edit" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-ink">
                <EditIcon className="h-4 w-4" />
              </button>
            )}
            <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-ink">
              <XIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-6 py-5">
          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
          )}

          {/* Converted banner */}
          {isConverted && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <CheckCircleIcon className="h-5 w-5" />
                Converted to project {convertedCode || data.convertedProjectCode}
              </div>
              {(convertedProjectId || data.convertedProjectId) && (
                <Link
                  href={`/dashboard/projects/${convertedProjectId || data.convertedProjectId}`}
                  className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Open project <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}

          {/* Details */}
          <div className="mb-5 space-y-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
            {detailRows.map((r, i) => (
              <div key={i} className="flex items-center gap-2 text-sm text-ink">
                <r.icon className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="min-w-0 break-words">{r.text}</span>
              </div>
            ))}
            {data.notes && <p className="border-t border-slate-200 pt-2 text-sm text-muted">{data.notes}</p>}
          </div>

          {/* Status + convert */}
          {!isConverted && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <div className="w-44">
                <Select
                  value={data.status}
                  onChange={(v) => void changeStatus(v as LeadStatus)}
                  options={LEAD_STATUSES.filter((s) => s !== "Converted")}
                  ariaLabel="Lead status"
                  disabled={busy}
                />
              </div>
              <button
                onClick={() => setConverting((c) => !c)}
                className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-105"
              >
                <SunIcon className="h-4 w-4" /> Convert to project
              </button>
            </div>
          )}

          {/* Convert confirmation panel */}
          {converting && !isConverted && (
            <div className="mb-5 rounded-2xl border border-brand-green/30 bg-brand-green/5 p-4">
              <h3 className="text-sm font-extrabold text-ink">Convert to project</h3>
              <p className="mb-3 mt-1 text-xs text-muted">
                Convert at any stage — you don&apos;t need to win the deal first. This creates a
                linked project so you can start the Design Tool, Proposal Engine, BOQ, Finance,
                Shadow &amp; Generation reports and Documents right away. Customer info, address,
                system size, notes, attachments, the assigned owner and the full follow-up history
                move across. The lead stays visible for history.
              </p>
              <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
                <div><span className="text-muted">Customer</span><p className="font-bold text-ink">{data.customerName}</p></div>
                <div><span className="text-muted">System size</span><p className="font-bold text-ink">{data.systemSizeKw || 0} kW</p></div>
                <div><span className="text-muted">Project value</span><p className="font-bold text-brand-green">{formatCurrency(data.expectedValue)}</p></div>
                <div><span className="text-muted">Type</span><p className="font-bold text-ink">{data.customerType}</p></div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={label}>Project manager</label>
                  <input value={conv.projectManager} onChange={(e) => setConv((c) => ({ ...c, projectManager: e.target.value }))} className={field} />
                </div>
                <div>
                  <label className={label}>Start date</label>
                  <input type="date" value={conv.expectedStartDate} onChange={(e) => setConv((c) => ({ ...c, expectedStartDate: e.target.value }))} className={field} />
                </div>
                <div>
                  <label className={label}>Completion</label>
                  <input type="date" value={conv.expectedCompletionDate} onChange={(e) => setConv((c) => ({ ...c, expectedCompletionDate: e.target.value }))} className={field} />
                </div>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button onClick={() => setConverting(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-muted hover:bg-white">Cancel</button>
                <button onClick={() => void doConvert()} disabled={busy} className="flex items-center gap-2 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
                  {busy && <LoaderIcon className="h-4 w-4" />} Create project
                </button>
              </div>
            </div>
          )}

          {/* Log follow-up */}
          {!isConverted && (
            <form onSubmit={logFollowUp} className="mb-5 rounded-2xl border border-slate-100 p-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
                <PlusIcon className="h-4 w-4 text-brand-green" /> Log follow-up
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={label}>Type</label>
                  <Select value={fu.commType} onChange={(v) => setFu((f) => ({ ...f, commType: v }))} options={COMM_TYPES.filter((c) => c !== "System")} ariaLabel="Communication type" />
                </div>
                <div>
                  <label className={label}>Next follow-up date</label>
                  <input type="date" value={fu.nextFollowUpAt} onChange={(e) => setFu((f) => ({ ...f, nextFollowUpAt: e.target.value }))} className={field} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Summary</label>
                  <input value={fu.title} onChange={(e) => setFu((f) => ({ ...f, title: e.target.value }))} className={field} placeholder="e.g. Called customer, shared quotation" />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Notes</label>
                  <textarea value={fu.note} onChange={(e) => setFu((f) => ({ ...f, note: e.target.value }))} className={`${field} min-h-[60px]`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Next action</label>
                  <input value={fu.nextAction} onChange={(e) => setFu((f) => ({ ...f, nextAction: e.target.value }))} className={field} placeholder="e.g. Send revised proposal" />
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
                  {busy && <LoaderIcon className="h-4 w-4" />} Add to timeline
                </button>
              </div>
            </form>
          )}

          {/* Timeline */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-ink">
              <ClockIcon className="h-4 w-4 text-brand-green" /> Activity timeline
            </h3>
            <ol className="relative space-y-4 border-l border-slate-200 pl-5">
              {timeline.map((a, i) => (
                <li key={a._id || i} className="relative">
                  <span className={`absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white ${a.system ? "bg-slate-300" : "bg-brand-green"}`} />
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-ink">
                      {a.title || a.commType}
                      {!a.system && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">{a.commType}</span>}
                    </p>
                    <span className="shrink-0 text-[11px] text-slate-400">{formatRelativeTime(a.at)}</span>
                  </div>
                  {a.note && <p className="mt-0.5 text-sm text-muted">{a.note}</p>}
                  {a.nextAction && <p className="mt-0.5 text-xs font-medium text-brand-blue">Next: {a.nextAction}</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
