// API client for the Proposal Engine module, talking to staredgebackend.
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

export const PROPOSAL_STATUSES = ["Draft", "Sent", "Accepted", "Rejected", "Revised"] as const;
export const PROJECT_SCALES = ["Residential", "Commercial", "Industrial"] as const;
export const SYSTEM_TYPES = ["On-Grid", "Off-Grid", "Hybrid"] as const;

export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];
export type ProjectScale = (typeof PROJECT_SCALES)[number];
export type SystemType = (typeof SYSTEM_TYPES)[number];

// Everything the builder wizard collects. Stored inside fullConfig.formData.
export interface ProposalFormData {
  // Company / branding
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyWebsite: string;
  logo: string | null;
  logoSize: number;
  layoutImage: string | null;
  // Client
  clientName: string;
  clientLocation: string;
  proposalNo: string;
  proposalDate: string;
  monthlyBill: number;
  projectScale: ProjectScale;
  // System components
  systemSize: number;
  systemType: SystemType;
  roofType: string;
  shadowConditions: string;
  panelBrand: string;
  inverterBrand: string;
  cableBrand: string;
  bosBrand: string;
  structureType: string;
  panelCount: number;
  // Financials
  costPerKw: number;
  gstPercent: number;
  subsidy: number;
  discount: number;
  tariff: number;
}

// Output of the calculation engine. Stored inside fullConfig.metrics.
export interface ProposalMetrics {
  baseCost: number;
  gstAmount: number;
  totalProjectCost: number;
  finalCost: number;
  monthlyGen: number;
  annualGen: number;
  monthlyGenerationData: number[];
  annualSavings: number;
  monthlySavings: number;
  payback: number;
  lifetimeSavings: number;
  totalProfit: number;
  billOffsetPct: number;
  savingsTimeline: { year: number; cumulative: number }[];
  subsidy: number;
  discount: number;
}

export interface ProposalFullConfig {
  formData: ProposalFormData;
  metrics: ProposalMetrics;
}

// The list/summary shape (backend omits fullConfig here).
export interface Proposal {
  _id: string;
  ownerId: string;
  projectId: string | null;
  proposalNo: string;
  clientName: string;
  clientLocation: string;
  systemCapacityKw: number;
  systemType: SystemType;
  projectScale: ProjectScale;
  panelBrand: string;
  inverterBrand: string;
  quotedAmount: number;
  validUntil: string;
  status: ProposalStatus;
  message: string;
  createdAt: string;
  updatedAt: string;
}

// The full record, returned by getProposal — includes the engine payload.
export interface ProposalDetail extends Proposal {
  fullConfig: ProposalFullConfig | null;
}

export interface ProposalInput {
  projectId?: string | null;
  proposalNo?: string;
  clientName?: string;
  clientLocation?: string;
  systemCapacityKw?: number;
  systemType?: SystemType;
  projectScale?: ProjectScale;
  panelBrand?: string;
  inverterBrand?: string;
  quotedAmount?: number;
  validUntil?: string;
  status?: ProposalStatus;
  message?: string;
  fullConfig?: ProposalFullConfig | null;
}

export interface ProposalStats {
  total: number;
  sent: number;
  accepted: number;
  draft: number;
  totalValue: number;
  statusCounts: Record<string, number>;
}

export type ProposalFilters = {
  status?: string;
  scale?: string;
  search?: string;
};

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

  // Access token expired — try a single refresh, then replay the request.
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

export function listProposals(filters: ProposalFilters = {}) {
  const qs = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v) as [string, string][]
  ).toString();
  return request<{ success: boolean; data: Proposal[] }>(
    `/proposals${qs ? `?${qs}` : ""}`
  ).then((r) => r.data);
}

export function getProposalStats() {
  return request<{ success: boolean; data: ProposalStats }>("/proposals/stats").then((r) => r.data);
}

export function getProposal(id: string) {
  return request<{ success: boolean; data: ProposalDetail }>(`/proposals/${id}`).then((r) => r.data);
}

export function createProposal(payload: ProposalInput) {
  return request<{ success: boolean; data: Proposal }>("/proposals", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateProposal(id: string, payload: ProposalInput) {
  return request<{ success: boolean; data: Proposal }>(`/proposals/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function deleteProposal(id: string) {
  return request<{ success: boolean }>(`/proposals/${id}`, { method: "DELETE" });
}

// Status-badge colours, matching the finance/tasks pill convention.
export function proposalStatusColor(status: string): string {
  switch (status) {
    case "Accepted":
      return "bg-brand-green/10 text-brand-green border-brand-green/25";
    case "Sent":
      return "bg-brand-blue/10 text-brand-blue border-brand-blue/25";
    case "Revised":
      return "bg-amber-50 text-amber-600 border-amber-200";
    case "Rejected":
      return "bg-rose-50 text-rose-600 border-rose-200";
    default: // Draft
      return "bg-slate-100 text-slate-500 border-slate-200";
  }
}
