// API client for the Lead Management module, talking to staredgebackend.
import { authHeaders, tryRefreshToken } from "./auth";
import type { Project } from "./dashboardApi";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

// Ordered sales-pipeline stages (drag-and-drop board columns).
export const LEAD_STAGES = ["New", "Contacted", "Survey", "Proposal", "Negotiation", "Won"] as const;
export const LEAD_STATUSES = [...LEAD_STAGES, "On Hold", "Lost", "Converted"] as const;
export const PRIORITIES = ["Low", "Medium", "High", "Hot"] as const;
export const CUSTOMER_TYPES = [
  "Residential", "Commercial", "Industrial", "Ground Mounted", "Institutional",
] as const;
export const ROOF_TYPES = ["RCC", "Metal Sheet", "Ground", "Carport"] as const;
export const TIMELINES = ["Immediate", "Within 1 Month", "Within 3 Months", "Just Exploring"] as const;
export const LEAD_SOURCES = [
  "Website", "Facebook Ads", "Google Ads", "Referral", "Existing Customer",
  "Dealer", "WhatsApp", "Cold Calling", "Exhibition/Event", "Organic Search", "Other",
] as const;
export const COMM_TYPES = ["Call", "WhatsApp", "Email", "Meeting", "Site Visit", "System"] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadStage = (typeof LEAD_STAGES)[number];
export type LeadPriority = (typeof PRIORITIES)[number];
export type CustomerType = (typeof CUSTOMER_TYPES)[number];
export type CommType = (typeof COMM_TYPES)[number];

// Stage label mapping for board column headers (business-friendly names).
export const STAGE_LABELS: Record<LeadStage, string> = {
  New: "New Lead",
  Contacted: "Contacted",
  Survey: "Site Survey",
  Proposal: "Proposal Sent",
  Negotiation: "Negotiation",
  Won: "Order Confirmed",
};

export interface LeadActivity {
  _id?: string;
  commType: CommType;
  title: string;
  note: string;
  nextAction: string;
  at: string;
  system: boolean;
  createdAt?: string;
}

export interface LeadAttachment {
  name: string;
  url: string;
  type: string;
}

export interface Lead {
  _id: string;
  ownerId: string;
  customerName: string;
  companyName: string;
  mobile: string;
  altMobile: string;
  email: string;
  gstNumber: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  mapsLink: string;
  customerType: CustomerType;
  systemSizeKw: number;
  monthlyBill: number;
  roofType: (typeof ROOF_TYPES)[number];
  timeline: (typeof TIMELINES)[number];
  source: (typeof LEAD_SOURCES)[number];
  assignedTo: string;
  priority: LeadPriority;
  expectedValue: number;
  expectedCloseDate: string | null;
  notes: string;
  // Marketing attribution (from integrations or manual entry)
  platform: string;
  campaignName: string;
  adSetName: string;
  adCreativeName: string;
  keyword: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  costPerLead: number;
  generatedAt: string | null;
  integrationId: string | null;
  externalId: string;
  status: LeadStatus;
  lastFollowUpAt: string | null;
  nextFollowUpAt: string | null;
  activities: LeadActivity[];
  attachments: LeadAttachment[];
  convertedProjectId: string | null;
  convertedProjectCode: string;
  convertedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadInput {
  customerName?: string;
  companyName?: string;
  mobile?: string;
  altMobile?: string;
  email?: string;
  gstNumber?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  mapsLink?: string;
  customerType?: CustomerType;
  systemSizeKw?: number;
  monthlyBill?: number;
  roofType?: (typeof ROOF_TYPES)[number];
  timeline?: (typeof TIMELINES)[number];
  source?: (typeof LEAD_SOURCES)[number];
  assignedTo?: string;
  priority?: LeadPriority;
  expectedValue?: number;
  expectedCloseDate?: string | null;
  notes?: string;
  platform?: string;
  campaignName?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  costPerLead?: number;
  status?: LeadStatus;
  nextFollowUpAt?: string | null;
}

export interface SourceStat {
  source: string;
  count: number;
  converted: number;
  value: number;
}
export interface AssigneeStat {
  assignedTo: string;
  assigned: number;
  converted: number;
  value: number;
}
export interface LeadStats {
  total: number;
  newLeads: number;
  followUpsDueToday: number;
  quotationsSent: number;
  won: number;
  lost: number;
  converted: number;
  conversionRate: number;
  avgDealSize: number;
  pipelineValue: number;
  bySource: SourceStat[];
  byAssignee: AssigneeStat[];
}

export interface ActivityInput {
  commType?: CommType;
  title?: string;
  note?: string;
  nextAction?: string;
  at?: string;
  nextFollowUpAt?: string | null;
}

export interface ConvertInput {
  projectManager?: string;
  expectedStartDate?: string;
  expectedCompletionDate?: string;
}

export type LeadFilters = {
  status?: string;
  priority?: string;
  source?: string;
  assignedTo?: string;
  filter?: "hot" | "converted" | "lost" | "onhold" | "followups" | "recent";
  search?: string;
};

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

export function listLeads(filters: LeadFilters = {}) {
  const qs = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v) as [string, string][]
  ).toString();
  return request<{ success: boolean; data: Lead[] }>(`/leads${qs ? `?${qs}` : ""}`).then((r) => r.data);
}

export function getLeadStats() {
  return request<{ success: boolean; data: LeadStats }>("/leads/stats").then((r) => r.data);
}

export function getLead(id: string) {
  return request<{ success: boolean; data: Lead }>(`/leads/${id}`).then((r) => r.data);
}

export function createLead(payload: LeadInput) {
  return request<{ success: boolean; data: Lead }>("/leads", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateLead(id: string, payload: LeadInput) {
  return request<{ success: boolean; data: Lead }>(`/leads/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateLeadStatus(id: string, status: LeadStatus) {
  return request<{ success: boolean; data: Lead }>(`/leads/${id}/status`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  }).then((r) => r.data);
}

export function addLeadActivity(id: string, payload: ActivityInput) {
  return request<{ success: boolean; data: Lead }>(`/leads/${id}/activities`, {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function convertLead(id: string, payload: ConvertInput = {}) {
  return request<{ success: boolean; data: { lead: Lead; project: Project }; message: string }>(
    `/leads/${id}/convert`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export function deleteLead(id: string) {
  return request<{ success: boolean }>(`/leads/${id}`, { method: "DELETE" });
}

// ── Badge colours (match the finance/tasks pill convention) ──
export function leadStatusColor(status: string): string {
  switch (status) {
    case "Won":
      return "bg-brand-green/10 text-brand-green border-brand-green/25";
    case "Converted":
      return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "Negotiation":
      return "bg-brand-blue/10 text-brand-blue border-brand-blue/25";
    case "Proposal":
      return "bg-violet-50 text-violet-700 border-violet-200";
    case "Survey":
      return "bg-cyan-50 text-cyan-700 border-cyan-200";
    case "Contacted":
      return "bg-amber-50 text-amber-600 border-amber-200";
    case "Lost":
      return "bg-rose-50 text-rose-600 border-rose-200";
    case "On Hold":
      return "bg-slate-100 text-slate-500 border-slate-200";
    default: // New
      return "bg-blue-50 text-blue-600 border-blue-200";
  }
}

// Display label for a status (the stored "Converted" reads as the fuller
// "Converted to Project" the PRD calls for).
export function leadStatusLabel(status: string): string {
  return status === "Converted" ? "Converted to Project" : status;
}

export function priorityBadge(priority: string): string {
  switch (priority) {
    case "Hot":
      return "bg-rose-100 text-rose-700 border-rose-200";
    case "High":
      return "bg-orange-100 text-orange-700 border-orange-200";
    case "Medium":
      return "bg-amber-50 text-amber-600 border-amber-200";
    default: // Low
      return "bg-slate-100 text-slate-500 border-slate-200";
  }
}
