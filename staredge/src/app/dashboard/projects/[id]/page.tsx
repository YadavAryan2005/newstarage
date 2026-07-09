"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  getProject,
  getWorkspace,
  updateProjectStage,
  formatCurrency,
  type Project,
  type ProjectStage,
  type WorkspaceSummary,
} from "@/lib/dashboardApi";
import {
  listSurveys,
  skipSurvey,
  surveyStatusColor,
  type SiteSurvey,
} from "@/lib/surveyApi";
import {
  PROJECT_STAGES,
  stageMeta,
  stageProgress,
  priorityBadge,
  dueDateInfo,
} from "@/lib/pipeline";
import Select from "@/components/dashboard/Select";
import ScheduleSurveyModal from "@/components/dashboard/survey/ScheduleSurveyModal";
import {
  ArrowLeftIcon,
  MapPinIcon,
  UserIcon,
  PhoneIcon,
  CalculatorIcon,
  TrendingUpIcon,
  LayoutIcon,
  CheckCircleIcon,
  ArrowRightIcon,
  SparklesIcon,
  LoaderIcon,
  FileTextIcon,
  ClockIcon,
  ClipboardIcon,
  ZapIcon,
} from "@/components/dashboard/icons";

// Ordered to match the PRD workflow: Site Survey → Design → Proposal → BOQ →
// Financial Analysis → Quotation. The Site Survey (step 1) renders as its own
// section above these; the design tools follow in sequence.
const TOOLS = [
  {
    id: "layout",
    step: 2,
    title: "Layout Design",
    description: "Satellite roof tracing + 3D panel layout studio.",
    Icon: LayoutIcon,
    gradient: "from-violet-500 to-purple-600",
    ready: true,
  },
  {
    id: "boq",
    step: 4,
    title: "BOQ Generator",
    description: "Bill of quantities with material breakdown and costing.",
    Icon: CalculatorIcon,
    gradient: "from-emerald-500 to-teal-600",
    ready: true,
  },
  {
    id: "finance",
    step: 5,
    title: "Financial Analysis",
    description: "ROI, payback, savings and cashflow for the client.",
    Icon: TrendingUpIcon,
    gradient: "from-blue-500 to-indigo-600",
    ready: true,
  },
] as const;

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [project, setProject] = useState<Project | null>(null);
  const [summary, setSummary] = useState<WorkspaceSummary | null>(null);
  const [survey, setSurvey] = useState<SiteSurvey | null>(null);
  const [surveyModalOpen, setSurveyModalOpen] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        setLoading(true);
        const [p, ws, surveys] = await Promise.all([
          getProject(id),
          getWorkspace(id),
          listSurveys({ projectId: id }).catch(() => [] as SiteSurvey[]),
        ]);
        setProject(p);
        setSummary(ws.summary);
        setSurvey(surveys[0] || null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load project");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
        <p className="text-sm font-semibold">Loading project...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        {error || "Project not found"}
      </div>
    );
  }

  const changeStage = async (stage: ProjectStage) => {
    setProject((prev) => (prev ? { ...prev, stage } : prev));
    try {
      const updated = await updateProjectStage(id, stage);
      setProject((prev) => (prev ? { ...prev, ...updated } : prev));
    } catch {
      setError("Failed to update stage");
    }
  };

  const handleSkipSurvey = async () => {
    if (!window.confirm("Skip the site survey and continue straight to design?")) return;
    setSkipping(true);
    try {
      const s = await skipSurvey(id);
      setSurvey(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not skip survey");
    } finally {
      setSkipping(false);
    }
  };

  const toolMeta = (toolId: string) => {
    if (toolId === "boq")
      return {
        complete: summary?.boq.complete,
        detail: summary?.boq.complete
          ? formatCurrency(summary.boq.totalAmount || 0)
          : "Generate BOQ",
      };
    if (toolId === "finance")
      return {
        complete: summary?.finance.complete,
        detail: summary?.finance.complete ? "Analysis ready" : "Run analysis",
      };
    return {
      complete: summary?.layout.complete,
      detail: summary?.layout.complete
        ? `${summary.layout.panelCount || 0} panels`
        : "Design layout",
    };
  };

  const toolsComplete = [summary?.boq.complete, summary?.finance.complete, summary?.layout.complete].filter(
    Boolean
  ).length;

  const progress = stageProgress(project);
  const dueInfo = dueDateInfo(project.dueDate);

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to projects
      </Link>

      {/* Project header */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-ink">{project.projectName}</h1>
              <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${priorityBadge(project.priority)}`}>
                {project.priority} priority
              </span>
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-muted">
              <span className="flex items-center gap-1.5">
                <MapPinIcon className="h-4 w-4" /> {[project.city, project.state].filter(Boolean).join(", ") || "—"}
              </span>
              <span className="flex items-center gap-1.5">
                <UserIcon className="h-4 w-4" /> {project.contactName}
                {project.companyName ? ` · ${project.companyName}` : ""}
              </span>
              <span className="flex items-center gap-1.5">
                <PhoneIcon className="h-4 w-4" /> {project.contactPhone || "—"}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <UserIcon className="h-3.5 w-3.5" /> PM: <span className="font-semibold text-ink">{project.projectManager || "Unassigned"}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <UserIcon className="h-3.5 w-3.5" /> Sales: <span className="font-semibold text-ink">{project.salesExecutive || project.assignedTo || "Unassigned"}</span>
              </span>
              {(project.pendingTasks ?? 0) > 0 && (
                <span className="flex items-center gap-1.5">
                  <ClipboardIcon className="h-3.5 w-3.5" /> {project.pendingTasks} pending task{project.pendingTasks === 1 ? "" : "s"}
                </span>
              )}
              {dueInfo && (
                <span className={`flex items-center gap-1.5 ${dueInfo.tone}`}>
                  <ClockIcon className="h-3.5 w-3.5" /> Due {dueInfo.label}
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center md:gap-4">
            <div className="rounded-xl bg-slate-50 px-4 py-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Capacity</p>
              <p className="font-extrabold text-ink">{project.capacityKw} kW</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Type</p>
              <p className="font-extrabold text-ink">{project.propertyType}</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Value</p>
              <p className="font-extrabold text-ink">
                {project.quotedAmount ? formatCurrency(project.quotedAmount) : "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Stage + progress */}
        <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${stageMeta(project.stage).dot}`} />
            <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Stage</span>
            <div className="w-52">
              <Select
                value={project.stage}
                onChange={(v) => void changeStage(v as ProjectStage)}
                options={PROJECT_STAGES.map((s) => s.stage)}
                ariaLabel="Project stage"
                className="border border-slate-200 px-2.5 py-1.5 text-sm font-semibold"
              />
            </div>
          </div>
          <div className="flex flex-1 items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-sm font-extrabold text-ink">{progress}%</span>
          </div>
        </div>
      </div>

      {/* Design workspace banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-ink via-ink-2 to-ink p-6 text-white shadow-lg md:p-8">
        <div className="absolute right-0 top-0 h-64 w-64 -translate-y-1/2 translate-x-1/3 rounded-full bg-brand-green/20 blur-3xl" />
        <div className="relative z-10">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-green">
            <SparklesIcon className="h-4 w-4" /> EPC Design Workspace
          </div>
          <h2 className="mb-2 text-2xl font-extrabold md:text-3xl">{project.projectName}</h2>
          <p className="max-w-xl text-sm text-slate-300">
            Complete BOQ, financial analysis, and layout for this project. Saved work flows
            automatically into your quotation and proposal.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-bold">
              {project.capacityKw} kW · {project.propertyType}
            </span>
            <span className="rounded-full border border-brand-green/30 bg-brand-green/20 px-3 py-1 text-xs font-bold text-[#7dffc4]">
              {toolsComplete}/3 tools complete
            </span>
          </div>
        </div>
      </div>

      {/* Step 1 — Site Survey (optional, feeds every downstream tool) */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-cyan-600 text-white">
              <ClipboardIcon className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">STEP 1</span>
                <h3 className="font-bold text-ink">Site Survey</h3>
                {survey && (
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${surveyStatusColor(survey.status)}`}>
                    {survey.status}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Capture roof, electrical & structural data on site — it auto-fills design, BOQ, finance & proposal.
                Optional: skip if you already have complete project info.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {!survey && (
              <>
                <button onClick={() => setSurveyModalOpen(true)} className="btn-primary text-xs">
                  <ClipboardIcon className="h-3.5 w-3.5" /> Schedule Survey
                </button>
                <button onClick={handleSkipSurvey} disabled={skipping}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-muted hover:bg-slate-50 disabled:opacity-60">
                  {skipping ? <LoaderIcon className="h-3.5 w-3.5" /> : null} Skip Survey
                </button>
              </>
            )}
            {survey && survey.status !== "Skipped" && (
              <Link href={`/dashboard/surveys/${survey._id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-4 py-2 text-xs font-semibold text-white">
                {survey.status === "Completed" ? "View Survey" : "Continue Survey"} <ArrowRightIcon className="h-3 w-3" />
              </Link>
            )}
            {survey?.status === "Skipped" && (
              <button onClick={() => setSurveyModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-muted hover:bg-slate-50">
                <ClipboardIcon className="h-3.5 w-3.5" /> Schedule Anyway
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Design tools — steps 2, 4, 5 of the workflow */}
      <div className="grid gap-4 md:grid-cols-3">
        {TOOLS.map((tool) => {
          const meta = toolMeta(tool.id);
          const card = (
            <div
              className={`group h-full rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-all ${
                tool.ready ? "hover:border-brand-green/40 hover:shadow-md" : "opacity-70"
              }`}
            >
              <div
                className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${tool.gradient} text-white`}
              >
                <tool.Icon className="h-6 w-6" />
              </div>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">STEP {tool.step}</span>
                  <h3 className="font-bold text-ink">{tool.title}</h3>
                </div>
                {meta.complete ? <CheckCircleIcon className="h-5 w-5 shrink-0 text-brand-green" /> : null}
              </div>
              <p className="mb-3 text-xs text-muted">{tool.description}</p>
              {tool.ready ? (
                <>
                  <p className="text-sm font-bold text-brand-green">{meta.detail}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-slate-400 group-hover:text-brand-green">
                    Open tool <ArrowRightIcon className="h-3 w-3" />
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-400">
                  Coming next
                </span>
              )}
            </div>
          );

          return tool.ready ? (
            <Link key={tool.id} href={`/dashboard/projects/${id}/${tool.id}`}>
              {card}
            </Link>
          ) : (
            <div key={tool.id}>{card}</div>
          );
        })}
      </div>

      {/* Engineering & Reports — string design, energy yield, SLD, PDF reports */}
      <Link
        href={`/dashboard/projects/${id}/engineering`}
        className="group flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-all hover:border-brand-green/40 hover:shadow-md sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white">
            <ZapIcon className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-ink">Engineering & Reports</h3>
            <p className="text-xs text-muted">
              String design, energy simulation (global PVGIS data), shadow analysis, SLD & bankable PDF reports.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 group-hover:text-brand-green">
          Open <ArrowRightIcon className="h-3 w-3" />
        </span>
      </Link>

      {/* Quotation — the deliverable derived from BOQ */}
      <Link
        href={`/dashboard/projects/${id}/quotation`}
        className="group flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-all hover:border-brand-green/40 hover:shadow-md sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 text-white">
            <FileTextIcon className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">STEP 6</span>
              <h3 className="font-bold text-ink">Quotation</h3>
              {summary?.quotation.complete ? (
                <CheckCircleIcon className="h-5 w-5 text-brand-green" />
              ) : null}
            </div>
            <p className="text-xs text-muted">
              Auto-built from your BOQ — edit line items, GST and totals, then send to proposal.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase text-slate-400">Total</p>
            <p className="text-lg font-extrabold text-brand-green">
              {summary?.quotation.total ? formatCurrency(summary.quotation.total) : "—"}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 group-hover:text-brand-green">
            Open <ArrowRightIcon className="h-3 w-3" />
          </span>
        </div>
      </Link>

      <ScheduleSurveyModal
        open={surveyModalOpen}
        onClose={() => setSurveyModalOpen(false)}
        projectId={id}
        prefill={{
          name: project.contactName,
          mobile: project.contactPhone,
          email: project.contactEmail,
          address: project.address,
          companyName: project.companyName,
        }}
        onScheduled={async () => {
          const surveys = await listSurveys({ projectId: id }).catch(() => [] as SiteSurvey[]);
          setSurvey(surveys[0] || null);
        }}
      />
    </div>
  );
}
