"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  getSurvey,
  rescheduleSurvey,
  cancelSurvey,
  syncSurveyToProject,
  markReportGenerated,
  surveyStatusColor,
  formatSurveyDate,
  type SiteSurvey,
} from "@/lib/surveyApi";
import SurveyForm from "@/components/dashboard/survey/SurveyForm";
import {
  ArrowLeftIcon,
  LoaderIcon,
  CalendarIcon,
  UsersIcon,
  PrinterIcon,
  MailIcon,
  ShareIcon,
  RefreshIcon,
  XIcon,
  CheckCircleIcon,
  ClockIcon,
} from "@/components/dashboard/icons";

export default function SurveyDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [survey, setSurvey] = useState<SiteSurvey | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        setLoading(true);
        setSurvey(await getSurvey(id));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load survey");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center py-24 text-slate-400">
        <LoaderIcon className="h-8 w-8 text-brand-green" />
      </div>
    );
  }
  if (error || !survey) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        {error || "Survey not found"}
      </div>
    );
  }

  const reschedule = async () => {
    const date = window.prompt("New date (YYYY-MM-DD):", survey.scheduledDate?.slice(0, 10) || "");
    if (date === null) return;
    const time = window.prompt("New time (HH:mm):", survey.scheduledTime || "") || "";
    setBusy(true);
    try {
      setSurvey(await rescheduleSurvey(id, { scheduledDate: date || null, scheduledTime: time }));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    const reason = window.prompt("Reason for cancellation (optional):", "");
    if (reason === null) return;
    setBusy(true);
    try {
      setSurvey(await cancelSurvey(id, reason));
    } finally {
      setBusy(false);
    }
  };

  const sync = async () => {
    setBusy(true);
    try {
      setSurvey(await syncSurveyToProject(id));
      alert("Survey data synced to the project. Design, Proposal, BOQ & Finance now open pre-filled.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  };

  const printReport = async () => {
    try {
      await markReportGenerated(id);
      setSurvey((s) => (s ? { ...s, reportGeneratedAt: new Date().toISOString() } : s));
    } catch {
      /* non-blocking */
    }
    window.print();
  };

  const reportSummary = [
    `Site Survey Report ${survey.code}`,
    `Customer: ${survey.customer.name}`,
    `Status: ${survey.status}`,
    `Project Type: ${survey.site.projectType} · Roof: ${survey.site.roofType}`,
    survey.roofMeasurements.availableArea ? `Available roof area: ${survey.roofMeasurements.availableArea} m²` : "",
    survey.electrical.billAmount ? `Monthly bill: ₹${survey.electrical.billAmount}` : "",
  ].filter(Boolean).join("\n");

  const whatsappHref = `https://wa.me/${(survey.customer.mobile || "").replace(/\D/g, "")}?text=${encodeURIComponent(reportSummary)}`;
  const mailHref = `mailto:${survey.customer.email}?subject=${encodeURIComponent(`Site Survey Report ${survey.code}`)}&body=${encodeURIComponent(reportSummary)}`;

  const canModify = !["Completed", "Cancelled", "Skipped"].includes(survey.status);

  return (
    <div className="space-y-6 print:space-y-3">
      <div className="print:hidden">
        <Link href="/dashboard/surveys" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeftIcon className="h-4 w-4" /> Back to surveys
        </Link>
      </div>

      {/* Header + actions */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-ink">{survey.customer.name || "Site Survey"}</h1>
              <span className="font-mono text-xs text-slate-400">{survey.code}</span>
              <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${surveyStatusColor(survey.status)}`}>
                {survey.status}
              </span>
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-muted">
              <span className="flex items-center gap-1.5"><CalendarIcon className="h-4 w-4" /> {formatSurveyDate(survey.scheduledDate)} {survey.scheduledTime}</span>
              <span className="flex items-center gap-1.5"><UsersIcon className="h-4 w-4" /> {survey.assignedEngineer || "Unassigned"}</span>
              {survey.durationMinutes ? <span className="flex items-center gap-1.5"><ClockIcon className="h-4 w-4" /> {survey.durationMinutes} min</span> : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            {canModify && (
              <>
                <button onClick={reschedule} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
                  <RefreshIcon className="h-3.5 w-3.5" /> Reschedule
                </button>
                <button onClick={cancel} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:border-rose-200 hover:text-rose-600">
                  <XIcon className="h-3.5 w-3.5" /> Cancel
                </button>
              </>
            )}
            {survey.status === "Completed" && survey.projectId && (
              <button onClick={sync} disabled={busy}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ${
                  survey.syncedToProjectAt ? "border border-brand-green/30 bg-brand-green/10 text-brand-green" : "bg-brand-gradient text-white"
                }`}>
                <CheckCircleIcon className="h-3.5 w-3.5" /> {survey.syncedToProjectAt ? "Synced to Project" : "Sync to Project"}
              </button>
            )}
            <button onClick={printReport} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
              <PrinterIcon className="h-3.5 w-3.5" /> Print / PDF
            </button>
            <a href={whatsappHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
              <ShareIcon className="h-3.5 w-3.5" /> WhatsApp
            </a>
            <a href={mailHref} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
              <MailIcon className="h-3.5 w-3.5" /> Email
            </a>
          </div>
        </div>
        {survey.cancelReason && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">Cancelled: {survey.cancelReason}</p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        {/* Form / report body */}
        <div>
          <SurveyForm survey={survey} onChange={setSurvey} onCompleted={setSurvey} />
        </div>

        {/* Timeline */}
        <aside className="print:hidden">
          <div className="sticky top-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <h3 className="mb-4 font-bold text-ink">Survey Timeline</h3>
            {survey.timeline.length === 0 ? (
              <p className="text-sm text-slate-400">No events yet.</p>
            ) : (
              <ol className="relative space-y-4 border-l border-slate-200 pl-4">
                {survey.timeline.map((t, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-brand-green ring-4 ring-white" />
                    <p className="text-sm font-semibold text-ink">{t.event}</p>
                    {t.note && <p className="text-xs text-muted">{t.note}</p>}
                    <p className="text-[11px] text-slate-400">
                      {new Date(t.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
