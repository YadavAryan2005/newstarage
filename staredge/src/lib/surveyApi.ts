// API client for the Site Survey Module, talking to staredgebackend /api/surveys.
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

// ── Enumerations (keep in sync with staredgebackend/src/models/SiteSurvey.js) ──
export const SURVEY_STATUSES = [
  "Scheduled",
  "In Progress",
  "Completed",
  "Skipped",
  "Cancelled",
] as const;
export type SurveyStatus = (typeof SURVEY_STATUSES)[number];

export const SURVEY_PROJECT_TYPES = [
  "Residential",
  "Commercial",
  "Industrial",
  "Ground Mounted",
] as const;
export const SURVEY_ROOF_TYPES = ["RCC", "Metal Sheet", "Tile Roof", "Ground"] as const;
export const SURVEY_PHASES = ["Single Phase", "Three Phase"] as const;
export const ROOF_ACCESSIBILITY = ["Easy", "Moderate", "Difficult"] as const;
export const ROOF_CONDITIONS = ["Excellent", "Good", "Fair", "Poor"] as const;
export const MEDIA_CATEGORIES = [
  "Roof",
  "Front Elevation",
  "Meter",
  "Electrical Panel",
  "Surrounding Area",
  "Drone",
  "Video",
  "Other",
] as const;
export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export const OBSTACLE_TYPES = [
  "Water Tank",
  "Chimney",
  "Lift Room",
  "AC Outdoor Unit",
  "Tree",
  "Skylight",
  "Other",
] as const;

// ── Types ───────────────────────────────────────────────────────────────────
export interface SurveyMedia {
  _id?: string;
  name: string;
  url: string;
  type: "image" | "video";
  category: MediaCategory;
  uploadedAt?: string;
}

export interface SurveyObstacle {
  _id?: string;
  type: string;
  quantity: number;
  size: string;
  location: string;
}

export interface ChecklistItem {
  key: string;
  label: string;
  mandatory: boolean;
  done: boolean;
}

export interface Signature {
  name: string;
  dataUrl: string;
  signedAt?: string | null;
}

export interface TimelineEvent {
  event: string;
  note?: string;
  at: string;
}

export interface SiteSurvey {
  _id: string;
  ownerId: string;
  code: string;
  projectId?: string | null;
  leadId?: string | null;
  taskId?: string | null;
  status: SurveyStatus;

  scheduledDate?: string | null;
  scheduledTime?: string;
  assignedEngineer?: string;
  customerNotified?: boolean;
  cancelReason?: string;

  customer: {
    name: string;
    mobile: string;
    email: string;
    companyName: string;
    address: string;
  };
  gps: { latitude: number | null; longitude: number | null; capturedAt?: string | null };
  site: {
    projectType: (typeof SURVEY_PROJECT_TYPES)[number];
    roofType: (typeof SURVEY_ROOF_TYPES)[number];
    roofHeight: number | null;
    numberOfFloors: number | null;
    roofAccessibility: (typeof ROOF_ACCESSIBILITY)[number];
  };
  electrical: {
    connectedLoad: number | null;
    monthlyConsumption: number | null;
    billAmount: number | null;
    meterNumber: string;
    discom: string;
    connectionType: string;
    phase: (typeof SURVEY_PHASES)[number];
    sanctionedLoad: number | null;
  };
  roofMeasurements: {
    length: number | null;
    width: number | null;
    totalArea: number | null;
    availableArea: number | null;
    tilt: number | null;
    azimuth: number | null;
  };
  obstacles: SurveyObstacle[];
  structural: {
    roofCondition: (typeof ROOF_CONDITIONS)[number];
    roofAge: number | null;
    cracksPresent: boolean;
    waterproofing: string;
    loadBearing: string;
    remarks: string;
  };
  existingElectrical: {
    mainDistributionBoard: string;
    acdbLocation: string;
    dcdbLocation: string;
    inverterArea: string;
    earthingAvailable: boolean;
    lightningProtection: boolean;
    cableRoute: string;
  };
  media: SurveyMedia[];
  notes: {
    engineerRemarks: string;
    customerRequirements: string;
    specialInstructions: string;
  };
  checklist: ChecklistItem[];
  signatures: { customer: Signature; engineer: Signature };
  timeline: TimelineEvent[];

  startedAt?: string | null;
  submittedAt?: string | null;
  completedAt?: string | null;
  reportGeneratedAt?: string | null;
  syncedToProjectAt?: string | null;
  durationMinutes?: number | null;

  createdAt: string;
  updatedAt: string;
}

export interface SurveyStats {
  total: number;
  pending: number;
  completed: number;
  today: number;
  upcoming: number;
  cancelled: number;
  skipped: number;
  engineers: string[];
  avgSurveyTime: number;
  completionRate: number;
  byEngineer: { engineer: string; assigned: number; completed: number }[];
}

export interface ScheduleSurveyPayload {
  projectId?: string;
  leadId?: string;
  assignedEngineer?: string;
  scheduledDate?: string | null;
  scheduledTime?: string;
  customerNotified?: boolean;
  customer?: Partial<SiteSurvey["customer"]>;
  site?: Partial<SiteSurvey["site"]>;
}

// ── Request helper (mirrors dashboardApi) ─────────────────────────────────────
async function request<T>(path: string, options: RequestInit = {}, _retried = false): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(options.headers || {}),
    },
    credentials: "include",
    cache: "no-store",
  });

  if (res.status === 401 && !_retried) {
    const refreshed = await tryRefreshToken();
    if (refreshed) return request<T>(path, options, true);
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const err = new Error(json.message || `Request failed (${res.status})`);
    (err as Error & { status?: number; missing?: string[] }).status = res.status;
    (err as Error & { missing?: string[] }).missing = json.missing;
    throw err;
  }
  return json as T;
}

// ── Endpoints ─────────────────────────────────────────────────────────────────
export function listSurveys(params?: {
  status?: SurveyStatus;
  engineer?: string;
  range?: "today" | "upcoming";
  projectId?: string;
}) {
  const q = new URLSearchParams();
  if (params?.status) q.set("status", params.status);
  if (params?.engineer) q.set("engineer", params.engineer);
  if (params?.range) q.set("range", params.range);
  if (params?.projectId) q.set("projectId", params.projectId);
  const qs = q.toString();
  return request<{ success: boolean; data: SiteSurvey[] }>(`/surveys${qs ? `?${qs}` : ""}`).then(
    (r) => r.data
  );
}

export function getSurvey(id: string) {
  return request<{ success: boolean; data: SiteSurvey }>(`/surveys/${id}`).then((r) => r.data);
}

export function getSurveyStats() {
  return request<{ success: boolean; data: SurveyStats }>("/surveys/stats").then((r) => r.data);
}

export function scheduleSurvey(payload: ScheduleSurveyPayload) {
  return request<{ success: boolean; data: SiteSurvey }>("/surveys", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

// Autosave; pass `_start: false` to save without flipping Scheduled → In Progress.
export function saveSurvey(id: string, patch: Partial<SiteSurvey> & { _start?: boolean }) {
  return request<{ success: boolean; data: SiteSurvey }>(`/surveys/${id}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  }).then((r) => r.data);
}

export function completeSurvey(id: string) {
  return request<{ success: boolean; data: SiteSurvey }>(`/surveys/${id}/complete`, {
    method: "POST",
  }).then((r) => r.data);
}

export function syncSurveyToProject(id: string) {
  return request<{ success: boolean; data: { survey: SiteSurvey } }>(`/surveys/${id}/sync`, {
    method: "POST",
  }).then((r) => r.data.survey);
}

export function rescheduleSurvey(
  id: string,
  payload: { scheduledDate?: string | null; scheduledTime?: string; assignedEngineer?: string }
) {
  return request<{ success: boolean; data: SiteSurvey }>(`/surveys/${id}/reschedule`, {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function cancelSurvey(id: string, reason?: string) {
  return request<{ success: boolean; data: SiteSurvey }>(`/surveys/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  }).then((r) => r.data);
}

export function skipSurvey(projectId: string, reason?: string) {
  return request<{ success: boolean; data: SiteSurvey }>("/surveys/skip", {
    method: "POST",
    body: JSON.stringify({ projectId, reason }),
  }).then((r) => r.data);
}

export function markReportGenerated(id: string) {
  return request<{ success: boolean; data: SiteSurvey }>(`/surveys/${id}/report`, {
    method: "POST",
  }).then((r) => r.data);
}

export function deleteSurvey(id: string) {
  return request<{ success: boolean }>(`/surveys/${id}`, { method: "DELETE" });
}

// ── UI helpers ────────────────────────────────────────────────────────────────
export function surveyStatusColor(status: SurveyStatus): string {
  switch (status) {
    case "Completed":
      return "bg-brand-green/10 text-brand-green border-brand-green/25";
    case "In Progress":
      return "bg-brand-blue/10 text-brand-blue border-brand-blue/25";
    case "Scheduled":
      return "bg-amber-50 text-amber-600 border-amber-200";
    case "Skipped":
      return "bg-slate-100 text-slate-500 border-slate-200";
    case "Cancelled":
      return "bg-rose-50 text-rose-600 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

// Mandatory items still outstanding — drives the "cannot complete yet" gate.
export function missingMandatory(survey: SiteSurvey): string[] {
  return (survey.checklist || []).filter((c) => c.mandatory && !c.done).map((c) => c.label);
}

export function formatSurveyDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
