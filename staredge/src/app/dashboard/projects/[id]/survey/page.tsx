"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getProject, type Project } from "@/lib/dashboardApi";
import {
  listSurveys,
  skipSurvey,
  syncSurveyToProject,
  markReportGenerated,
  surveyStatusColor,
  formatSurveyDate,
  type SiteSurvey,
} from "@/lib/surveyApi";
import SurveyForm from "@/components/dashboard/survey/SurveyForm";
import ScheduleSurveyModal from "@/components/dashboard/survey/ScheduleSurveyModal";
import {
  LoaderIcon,
  ClipboardIcon,
  CalendarIcon,
  UsersIcon,
  ClockIcon,
  PrinterIcon,
  CheckCircleIcon,
} from "@/components/dashboard/icons";

export default function ProjectSurveyTab() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [project, setProject] = useState<Project | null>(null);
  const [survey, setSurvey] = useState<SiteSurvey | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [p, surveys] = await Promise.all([
          getProject(id),
          listSurveys({ projectId: id }).catch(() => [] as SiteSurvey[]),
        ]);
        if (!active) return;
        setProject(p);
        setSurvey(surveys[0] || null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const reload = async () => {
    const surveys = await listSurveys({ projectId: id }).catch(() => [] as SiteSurvey[]);
    setSurvey(surveys[0] || null);
  };

  const skip = async () => {
    if (!window.confirm("Skip the site survey and continue straight to design?")) return;
    setBusy(true);
    try {
      setSurvey(await skipSurvey(id));
    } finally {
      setBusy(false);
    }
  };

  const sync = async () => {
    setBusy(true);
    try {
      setSurvey(await syncSurveyToProject(survey!._id));
      alert("Survey data synced. Design, BOQ & Finance now open pre-filled.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  };

  const printReport = async () => {
    try {
      await markReportGenerated(survey!._id);
    } catch {
      /* non-blocking */
    }
    window.print();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-slate-400">
        <LoaderIcon className="h-8 w-8 text-brand-green" />
      </div>
    );
  }

  // No survey yet, or previously skipped — offer schedule / skip.
  if (!survey || survey.status === "Skipped") {
    return (
      <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-600 text-white">
          <ClipboardIcon className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-extrabold text-ink">
          {survey?.status === "Skipped" ? "Site survey was skipped" : "No site survey yet"}
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">
          Capture roof, electrical & structural data on site — it auto-fills the design, BOQ, finance
          and proposal tools. Optional: skip if you already have complete project info.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button onClick={() => setScheduleOpen(true)} className="btn-primary text-sm">
            <ClipboardIcon className="h-4 w-4" /> Schedule Survey
          </button>
          {survey?.status !== "Skipped" && (
            <button
              onClick={skip}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-muted hover:bg-slate-50 disabled:opacity-60"
            >
              {busy ? <LoaderIcon className="h-4 w-4" /> : null} Skip Survey
            </button>
          )}
        </div>

        <ScheduleSurveyModal
          open={scheduleOpen}
          onClose={() => setScheduleOpen(false)}
          projectId={id}
          prefill={{
            name: project?.contactName,
            mobile: project?.contactPhone,
            email: project?.contactEmail,
            address: project?.address,
            companyName: project?.companyName,
          }}
          onScheduled={reload}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Survey header */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-ink">Site Survey</h2>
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
            {survey.status === "Completed" && (
              <button
                onClick={sync}
                disabled={busy}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ${
                  survey.syncedToProjectAt
                    ? "border border-brand-green/30 bg-brand-green/10 text-brand-green"
                    : "bg-brand-gradient text-white"
                }`}
              >
                <CheckCircleIcon className="h-3.5 w-3.5" /> {survey.syncedToProjectAt ? "Synced to Project" : "Sync to Project"}
              </button>
            )}
            <button onClick={printReport} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
              <PrinterIcon className="h-3.5 w-3.5" /> Print / PDF
            </button>
          </div>
        </div>
      </div>

      {/* The full survey form (read-only once completed) */}
      <SurveyForm survey={survey} onChange={setSurvey} onCompleted={setSurvey} />

      {/* Timeline */}
      {survey.timeline.length > 0 && (
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm print:hidden">
          <h3 className="mb-4 font-bold text-ink">Survey Timeline</h3>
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
        </div>
      )}
    </div>
  );
}
