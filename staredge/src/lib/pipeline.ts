// Sales pipeline + execution stages and the analytics helpers the dashboard
// derives from a list of projects. Mirrors the mainstaredge EPC dashboard, but
// typed against this app's `Project` shape.
import {
  formatCurrency,
  type ExecutionStatus,
  type InteractionStatus,
  type Project,
  type ProjectPriority,
  type ProjectStage,
  type ProjectType,
} from "./dashboardApi";

// Sales pipeline — the ordered stages a lead moves through. `Lost` is a terminal
// column rendered separately.
export const SALES_PIPELINE: { apiStatus: InteractionStatus; label: string }[] = [
  { apiStatus: "New", label: "New Lead" },
  { apiStatus: "Contacted", label: "Site Survey" },
  { apiStatus: "Proposal Sent", label: "Proposal Sent" },
  { apiStatus: "Won", label: "Confirmed" },
];

export const EXECUTION_STAGES: Exclude<ExecutionStatus, "N/A">[] = [
  "Design & Approval",
  "Procuring Materials",
  "Installation in Progress",
  "Testing & Commissioning",
  "Completed & Handover",
];

export const PROPERTY_TYPES = ["Residential", "Commercial", "Industrial", "Ground Mounted"] as const;

// Colour chip for the property-type badge on pipeline cards (matches the image).
export function propertyBadge(type: ProjectType): string {
  switch (type) {
    case "Commercial":
      return "bg-brand-blue/10 text-brand-blue";
    case "Industrial":
      return "bg-violet-100 text-violet-700";
    case "Ground Mounted":
      return "bg-emerald-100 text-emerald-700";
    default:
      return "bg-amber-100 text-amber-700";
  }
}

// --- Solar EPC execution pipeline (the Project Kanban board) ----------------

export interface StageMeta {
  stage: ProjectStage;
  label: string;
  dot: string; // tailwind bg-* for the column header dot & progress bar
  accent: string; // tailwind text/border tint for headers
}

// The 11 ordered execution stages a live project moves through. `dot` colours
// walk the spectrum so the board reads left→right as a progress gradient.
export const PROJECT_STAGES: StageMeta[] = [
  { stage: "New Project", label: "New Project", dot: "bg-slate-400", accent: "text-slate-600" },
  { stage: "Site Survey", label: "Site Survey", dot: "bg-sky-500", accent: "text-sky-600" },
  { stage: "Design in Progress", label: "Design in Progress", dot: "bg-indigo-500", accent: "text-indigo-600" },
  { stage: "Proposal Sent", label: "Proposal Sent", dot: "bg-violet-500", accent: "text-violet-600" },
  { stage: "Customer Approval", label: "Customer Approval", dot: "bg-fuchsia-500", accent: "text-fuchsia-600" },
  { stage: "BOQ Preparation", label: "BOQ Preparation", dot: "bg-amber-500", accent: "text-amber-600" },
  { stage: "Material Procurement", label: "Material Procurement", dot: "bg-orange-500", accent: "text-orange-600" },
  { stage: "Installation", label: "Installation", dot: "bg-cyan-500", accent: "text-cyan-600" },
  { stage: "Testing & Commissioning", label: "Testing & Commissioning", dot: "bg-teal-500", accent: "text-teal-600" },
  { stage: "Net Metering", label: "Net Metering", dot: "bg-lime-500", accent: "text-lime-600" },
  { stage: "Project Completed", label: "Project Completed", dot: "bg-brand-green", accent: "text-brand-green" },
];

export const PROJECT_STAGE_NAMES = PROJECT_STAGES.map((s) => s.stage);
const STAGE_META_BY_NAME = new Map(PROJECT_STAGES.map((s) => [s.stage, s]));

export function stageMeta(stage: ProjectStage): StageMeta {
  return STAGE_META_BY_NAME.get(stage) || PROJECT_STAGES[0];
}

// Derive completion % from stage position (server sends `progressPct`, this is
// the client fallback so cards render correctly before/without that field).
export function stageProgress(p: Project): number {
  if (typeof p.progressPct === "number") return p.progressPct;
  const idx = PROJECT_STAGE_NAMES.indexOf(p.stage);
  if (idx < 0) return 0;
  return Math.round((idx / (PROJECT_STAGE_NAMES.length - 1)) * 100);
}

export const PROJECT_PRIORITIES: ProjectPriority[] = ["Low", "Medium", "High", "Urgent"];

// Priority badge — red urgency scale matching the leads module's convention.
export function priorityBadge(priority: ProjectPriority): string {
  switch (priority) {
    case "Urgent":
      return "bg-rose-100 text-rose-700 border-rose-200";
    case "High":
      return "bg-orange-100 text-orange-700 border-orange-200";
    case "Low":
      return "bg-slate-100 text-slate-500 border-slate-200";
    default:
      return "bg-amber-100 text-amber-700 border-amber-200";
  }
}

// Due-date urgency for the card chip: overdue → red, within a week → amber.
export function dueDateInfo(iso?: string | null): { label: string; tone: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const days = Math.ceil((d.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (days < 0) return { label, tone: "text-rose-600 font-bold" };
  if (days <= 7) return { label, tone: "text-amber-600 font-semibold" };
  return { label, tone: "text-slate-400" };
}

// A stable, human-friendly project code derived from the mongo id (TEST-#### style).
export function projectCode(id: string): string {
  const tail = id.slice(-4).toUpperCase();
  return `SE-${tail}`;
}

// Estimated value when there is no saved quotation yet (₹52k / kW is the app default).
export function estimatedValue(p: Project): number {
  return p.capacityKw * 52000;
}

export function projectValue(p: Project): number {
  return p.quotedAmount && p.quotedAmount > 0 ? p.quotedAmount : estimatedValue(p);
}

export interface PipelineMetrics {
  total: number;
  quotedTotal: number;
  estimatedTotal: number;
  withQuote: number;
  withoutQuote: number;
}

export function sumPipelineMetrics(projects: Project[]): PipelineMetrics {
  return projects.reduce<PipelineMetrics>(
    (acc, p) => {
      const quoted = p.quotedAmount && p.quotedAmount > 0;
      const value = projectValue(p);
      acc.total += value;
      if (quoted) {
        acc.quotedTotal += value;
        acc.withQuote += 1;
      } else {
        acc.estimatedTotal += value;
        acc.withoutQuote += 1;
      }
      return acc;
    },
    { total: 0, quotedTotal: 0, estimatedTotal: 0, withQuote: 0, withoutQuote: 0 }
  );
}

// --- Analytics series -------------------------------------------------------

export interface MonthPoint {
  name: string;
  revenue: number;
  count: number;
}

// Pipeline value grouped by created month, last 6 months (oldest → newest).
export function buildMonthlyRevenueSeries(projects: Project[]): MonthPoint[] {
  const now = new Date();
  const buckets: MonthPoint[] = [];
  const index = new Map<string, MonthPoint>();

  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const point: MonthPoint = {
      name: d.toLocaleString("en-US", { month: "short" }),
      revenue: 0,
      count: 0,
    };
    buckets.push(point);
    index.set(key, point);
  }

  for (const p of projects) {
    const d = new Date(p.createdAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const point = index.get(key);
    if (point) {
      point.revenue += projectValue(p);
      point.count += 1;
    }
  }
  return buckets;
}

export interface StageStat {
  apiStatus: string;
  label: string;
  count: number;
  value: number;
  pct: number;
}

export function buildPipelineStageStats(projects: Project[]): StageStat[] {
  const max = Math.max(1, ...SALES_PIPELINE.map((s) => projects.filter((p) => p.interactionStatus === s.apiStatus).length));
  return SALES_PIPELINE.map((s) => {
    const items = projects.filter((p) => p.interactionStatus === s.apiStatus);
    const value = items.reduce((sum, p) => sum + projectValue(p), 0);
    return {
      apiStatus: s.apiStatus,
      label: s.label,
      count: items.length,
      value,
      pct: (items.length / max) * 100,
    };
  });
}

export function buildExecutionStageStats(projects: Project[]): { label: string; count: number }[] {
  return EXECUTION_STAGES.map((stage) => ({
    label: stage,
    count: projects.filter((p) => p.projectStatus === stage).length,
  }));
}

// --- Recent activity feed ---------------------------------------------------

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  time: string;
}

export function buildRecentActivity(projects: Project[], limit = 6): ActivityItem[] {
  return [...projects]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, limit)
    .map((p) => ({
      id: p._id,
      title: p.projectName,
      description: `${p.interactionStatus} · ${p.capacityKw} kW · ${p.city || "—"}`,
      time: p.updatedAt,
    }));
}

export function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Re-export so views can pull everything pipeline-related from one module.
export { formatCurrency };
