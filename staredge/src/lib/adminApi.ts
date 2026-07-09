// API client for the Staredge Super Admin console. Talks to /api/admin/*,
// which is guarded server-side by authenticate + requireAdmin.
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

export type DateRange = "today" | "week" | "month" | "year" | "all";
export type Plan = "free" | "trial" | "pro" | "enterprise";
export type AccountStatus = "active" | "suspended";

export interface AdminOverview {
  range: DateRange;
  totalCompanies: number;
  totalUsers: number;
  activeToday: number;
  onlineNow: number;
  freeUsers: number;
  trialUsers: number;
  paidUsers: number;
  planCounts: Record<Plan, number>;
  mrr: number;
  arr: number;
  platformRevenue: number;
  tenantIncome: number;
  totalProposals: number;
  totalDesigns: number;
  totalBoqs: number;
  totalFinanceAnalyses: number;
  totalProjects: number;
  totalLeads: number;
  totalTasks: number;
  loanApplications: number;
  installedCapacityMw: number;
  co2OffsetTonnes: number;
}

export interface Series {
  name: string;
  count: number;
  value: number;
}
export interface Labelled {
  label: string;
  count: number;
}
export interface FunnelStage {
  stage: string;
  value: number;
}

export interface AdminAnalytics {
  registrations: Series[];
  proposalsSeries: Series[];
  projectsSeries: Series[];
  leadsSeries: Series[];
  leadSources: Labelled[];
  leadStatuses: Labelled[];
  projectStages: Labelled[];
  designScale: Labelled[];
  funnel: FunnelStage[];
}

export interface ActivityItem {
  type: string;
  icon: string;
  title: string;
  actor: string;
  at: string;
}

export interface StateActivity {
  state: string;
  companies: number;
  projects: number;
  kw: number;
}
export interface CityActivity {
  city: string;
  projects: number;
  kw: number;
  activeUsers: number;
}
export interface AdminGeo {
  byState: StateActivity[];
  cities: CityActivity[];
}

export interface Company {
  _id: string;
  companyName: string;
  email: string;
  phone?: string;
  city?: string;
  state?: string;
  epcType?: string;
  plan: Plan;
  accountStatus: AccountStatus;
  verificationStatus?: string;
  createdAt: string;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  projects: number;
  capacityKw: number;
  pipelineValue: number;
  proposals: number;
  designs: number;
  leads: number;
  revenue: number;
}

export interface AdminUser {
  _id: string;
  companyName?: string;
  name?: string;
  email: string;
  phone?: string;
  city?: string;
  state?: string;
  plan: Plan;
  accountStatus: AccountStatus;
  verificationStatus?: string;
  createdAt: string;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  credits?: { proposal: number; design: number; ai: number };
  limits?: { storageMb: number; teamMembers: number; apiMonthly: number };
}

export interface PlatformHealth {
  api: string;
  database: string;
  databaseState: string;
  uptimeSeconds: number;
  memoryUsedMb: number;
  node: string;
}

// --- Email Campaign & Communication Center ----------------------------------

export type CampaignType =
  | "Product Update"
  | "New Feature Announcement"
  | "Release Notes"
  | "Newsletter"
  | "Webinar Invitation"
  | "Demo Invitation"
  | "Maintenance Notification"
  | "Promotional Offer"
  | "Subscription Renewal Reminder"
  | "Educational Content"
  | "Customer Success Story";

export type CampaignStatus = "draft" | "scheduled" | "sending" | "sent" | "failed";

export interface Audience {
  segment: string;
  plan?: string;
  state?: string;
  city?: string;
  activity?: string;
  minProjects?: number;
  registeredWithinDays?: number;
}

export interface CampaignStats {
  recipients: number;
  sent: number;
  delivered: number;
  failed: number;
  opened: number;
  clicked: number;
  bounced: number;
  unsubscribed: number;
  spam: number;
}

export interface Campaign {
  _id: string;
  name: string;
  type: CampaignType;
  subject: string;
  previewText?: string;
  htmlContent: string;
  senderName?: string;
  audience: Audience;
  status: CampaignStatus;
  scheduledAt?: string | null;
  sentAt?: string | null;
  lastError?: string;
  stats: CampaignStats;
  createdAt: string;
  updatedAt: string;
}

export interface Segment {
  key: string;
  label: string;
  count: number;
}
export interface SegmentsData {
  segments: Segment[];
  states: string[];
  cities: string[];
}

export interface EmailTemplate {
  id: string;
  name: string;
  type: CampaignType;
  subject: string;
  html: string;
}

export interface EmailStatus {
  configured: boolean;
  senderEmail: string | null;
  account: { email?: string; company?: string; plan?: string; credits?: number } | null;
}

export type CampaignInput = Partial<
  Pick<Campaign, "name" | "type" | "subject" | "previewText" | "htmlContent" | "senderName" | "audience">
>;

// --- Intelligence & Operations ----------------------------------------------

export interface FeatureUsage {
  key: string;
  label: string;
  unit: string;
  companies: number;
  total: number;
  thisMonth: number;
}

export interface HealthCompany {
  _id: string;
  company: string;
  email: string;
  plan: Plan;
  projects: number;
  lastActiveAt?: string | null;
  score: number;
  band: "healthy" | "at-risk" | "critical";
  reasons: string[];
}
export interface CustomerSuccess {
  summary: { total: number; healthy: number; atRisk: number; critical: number; avgScore: number };
  atRisk: HealthCompany[];
}

export interface Insight {
  id: string;
  tone: "info" | "success" | "warning";
  title: string;
  detail: string;
  action?: string;
}

export interface AssistantAnswer {
  question: string;
  answer: string;
  rows?: { label: string; value: string }[];
}

export interface AuditEntry {
  _id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  category: string;
  targetType: string;
  targetLabel: string;
  meta: Record<string, unknown>;
  ip: string;
  at: string;
}

export interface Performance {
  api: string;
  database: string;
  databaseState: string;
  uptimeSeconds: number;
  cpuCores: number;
  loadAvg1: number;
  loadPct: number;
  memTotalMb: number;
  memUsedMb: number;
  memUsedPct: number;
  processMemMb: number;
  node: string;
  platform: string;
}

export interface Maintenance {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  maintenanceUntil?: string | null;
}

export interface Announcement {
  _id: string;
  title: string;
  body: string;
  type: "info" | "success" | "warning" | "release" | "maintenance";
  audience: { segment: string; state: string };
  showBanner: boolean;
  showBell: boolean;
  active: boolean;
  pinned: boolean;
  ctaLabel?: string;
  ctaHref?: string;
  publishedAt: string;
  expiresAt?: string | null;
  createdAt: string;
}
export type AnnouncementInput = Partial<
  Pick<Announcement, "title" | "body" | "type" | "audience" | "showBanner" | "showBell" | "active" | "pinned" | "ctaLabel" | "ctaHref" | "expiresAt">
>;

export interface ChangelogItem {
  text: string;
  tag: "new" | "improved" | "fixed";
}
export interface Release {
  _id: string;
  version: string;
  title: string;
  items: ChangelogItem[];
  releaseDate: string;
  published: boolean;
}
export type ReleaseInput = Partial<Pick<Release, "version" | "title" | "items" | "releaseDate" | "published">>;

export interface Credits {
  proposal: number;
  design: number;
  ai: number;
}
export interface Limits {
  storageMb: number;
  teamMembers: number;
  apiMonthly: number;
}

async function request<T>(path: string, options: RequestInit = {}, _retried = false): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...authHeaders(), ...(options.headers || {}) },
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
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return json as T;
}

const qs = (params: Record<string, string | undefined>) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) s.set(k, v);
  });
  const str = s.toString();
  return str ? `?${str}` : "";
};

export const adminApi = {
  overview: (range: DateRange = "all") =>
    request<{ data: AdminOverview }>(`/admin/overview${qs({ range })}`).then((r) => r.data),
  analytics: () => request<{ data: AdminAnalytics }>("/admin/analytics").then((r) => r.data),
  activity: (limit = 30) =>
    request<{ data: ActivityItem[] }>(`/admin/activity${qs({ limit: String(limit) })}`).then((r) => r.data),
  geo: () => request<{ data: AdminGeo }>("/admin/geo").then((r) => r.data),
  health: () => request<{ data: PlatformHealth }>("/admin/health").then((r) => r.data),

  companies: (filters: { search?: string; plan?: string; status?: string } = {}) =>
    request<{ data: Company[] }>(`/admin/companies${qs(filters)}`).then((r) => r.data),
  company: (id: string) =>
    request<{ data: { company: AdminUser; counts: Record<string, number>; recentProjects: unknown[] } }>(
      `/admin/companies/${id}`
    ).then((r) => r.data),

  users: (filters: { search?: string; plan?: string; status?: string } = {}) =>
    request<{ data: AdminUser[] }>(`/admin/users${qs(filters)}`).then((r) => r.data),
  updateUser: (id: string, patch: { plan?: Plan; accountStatus?: AccountStatus; verificationStatus?: string }) =>
    request<{ data: AdminUser }>(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) }).then(
      (r) => r.data
    ),
  resetPassword: (id: string, password?: string) =>
    request<{ tempPassword: string }>(`/admin/users/${id}/reset-password`, {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  deleteUser: (id: string) => request<{ success: boolean }>(`/admin/users/${id}`, { method: "DELETE" }),

  // --- Email Campaign & Communication Center --------------------------------
  emailStatus: () => request<{ data: EmailStatus }>("/admin/email/status").then((r) => r.data),
  segments: () => request<{ data: SegmentsData }>("/admin/email/segments").then((r) => r.data),
  previewSegment: (audience: Audience) =>
    request<{ data: { count: number; sample: { email: string; name: string }[] } }>("/admin/email/segment-preview", {
      method: "POST",
      body: JSON.stringify({ audience }),
    }).then((r) => r.data),
  templates: () => request<{ data: EmailTemplate[] }>("/admin/email/templates").then((r) => r.data),

  campaigns: () => request<{ data: Campaign[] }>("/admin/campaigns").then((r) => r.data),
  campaign: (id: string) => request<{ data: Campaign }>(`/admin/campaigns/${id}`).then((r) => r.data),
  createCampaign: (input: CampaignInput) =>
    request<{ data: Campaign }>("/admin/campaigns", { method: "POST", body: JSON.stringify(input) }).then((r) => r.data),
  updateCampaign: (id: string, input: CampaignInput) =>
    request<{ data: Campaign }>(`/admin/campaigns/${id}`, { method: "PUT", body: JSON.stringify(input) }).then(
      (r) => r.data
    ),
  duplicateCampaign: (id: string) =>
    request<{ data: Campaign }>(`/admin/campaigns/${id}/duplicate`, { method: "POST" }).then((r) => r.data),
  deleteCampaign: (id: string) => request<{ success: boolean }>(`/admin/campaigns/${id}`, { method: "DELETE" }),
  sendTest: (id: string, email: string) =>
    request<{ success: boolean; message: string }>(`/admin/campaigns/${id}/test`, {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  sendCampaign: (id: string, payload: { mode: "now" | "schedule"; scheduledAt?: string }) =>
    request<{ data: Campaign; message: string }>(`/admin/campaigns/${id}/send`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // --- Intelligence & Operations --------------------------------------------
  featureUsage: () => request<{ data: { features: FeatureUsage[] } }>("/admin/feature-usage").then((r) => r.data.features),
  customerSuccess: () => request<{ data: CustomerSuccess }>("/admin/customer-success").then((r) => r.data),
  insights: () => request<{ data: { insights: Insight[] } }>("/admin/insights").then((r) => r.data.insights),
  assistant: (question: string) =>
    request<{ data: AssistantAnswer }>("/admin/assistant", { method: "POST", body: JSON.stringify({ question }) }).then((r) => r.data),
  audit: (filters: { category?: string; search?: string } = {}) =>
    request<{ data: AuditEntry[] }>(`/admin/audit${qs(filters)}`).then((r) => r.data),
  performance: () => request<{ data: Performance }>("/admin/performance").then((r) => r.data),
  maintenance: () => request<{ data: Maintenance }>("/admin/maintenance").then((r) => r.data),
  setMaintenance: (payload: Partial<Maintenance>) =>
    request<{ data: Maintenance }>("/admin/maintenance", { method: "PUT", body: JSON.stringify(payload) }).then((r) => r.data),
  updateCredits: (id: string, payload: { credits?: Partial<Credits>; limits?: Partial<Limits> }) =>
    request<{ data: { credits: Credits; limits: Limits } }>(`/admin/companies/${id}/credits`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }).then((r) => r.data),
  exportUrl: (type: string) => `${BASE_URL}/admin/export/${type}`,

  // Announcements
  announcements: () => request<{ data: Announcement[] }>("/admin/announcements").then((r) => r.data),
  createAnnouncement: (input: AnnouncementInput) =>
    request<{ data: Announcement }>("/admin/announcements", { method: "POST", body: JSON.stringify(input) }).then((r) => r.data),
  updateAnnouncement: (id: string, input: AnnouncementInput) =>
    request<{ data: Announcement }>(`/admin/announcements/${id}`, { method: "PUT", body: JSON.stringify(input) }).then((r) => r.data),
  deleteAnnouncement: (id: string) => request<{ success: boolean }>(`/admin/announcements/${id}`, { method: "DELETE" }),

  // Changelog
  releases: () => request<{ data: Release[] }>("/admin/changelog").then((r) => r.data),
  createRelease: (input: ReleaseInput) =>
    request<{ data: Release }>("/admin/changelog", { method: "POST", body: JSON.stringify(input) }).then((r) => r.data),
  updateRelease: (id: string, input: ReleaseInput) =>
    request<{ data: Release }>(`/admin/changelog/${id}`, { method: "PUT", body: JSON.stringify(input) }).then((r) => r.data),
  deleteRelease: (id: string) => request<{ success: boolean }>(`/admin/changelog/${id}`, { method: "DELETE" }),
};

// Trigger a CSV download for an export type (attaches the auth header).
export async function downloadExport(type: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/admin/export/${type}`, { headers: { ...authHeaders() }, credentials: "include" });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `staredge-${type}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// --- Formatting helpers shared across admin views ---------------------------

export function formatCompact(n: number): string {
  if (!n) return "0";
  if (n >= 10000000) return `${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `${(n / 100000).toFixed(2)} L`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

export function formatMoney(n: number): string {
  if (!n) return "₹0";
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export function planBadge(plan: Plan): string {
  switch (plan) {
    case "enterprise":
      return "bg-violet-100 text-violet-700 border-violet-200";
    case "pro":
      return "bg-brand-green/10 text-brand-green border-brand-green/25";
    case "trial":
      return "bg-amber-100 text-amber-700 border-amber-200";
    default:
      return "bg-slate-100 text-slate-500 border-slate-200";
  }
}

export function relativeTime(iso?: string | null): string {
  if (!iso) return "never";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "never";
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
