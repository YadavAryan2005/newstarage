// API client for the Staredge dashboard, talking to staredgebackend.
import type { BoqInputs, BoqItem } from "./boq";
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

export type InteractionStatus = "New" | "Contacted" | "Proposal Sent" | "Won" | "Lost";
export type ExecutionStatus =
  | "N/A"
  | "Design & Approval"
  | "Procuring Materials"
  | "Installation in Progress"
  | "Testing & Commissioning"
  | "Completed & Handover";

// The Solar EPC execution pipeline used by the Project Kanban board. Keep this
// in sync with PROJECT_STAGES in staredgebackend/src/models/Project.js.
export type ProjectStage =
  | "New Project"
  | "Site Survey"
  | "Design in Progress"
  | "Proposal Sent"
  | "Customer Approval"
  | "BOQ Preparation"
  | "Material Procurement"
  | "Installation"
  | "Testing & Commissioning"
  | "Net Metering"
  | "Project Completed";

export type ProjectPriority = "Low" | "Medium" | "High" | "Urgent";
export type ProjectType = "Residential" | "Commercial" | "Industrial" | "Ground Mounted";

export interface ProjectStats {
  total: number;
  inProgress: number;
  completed: number;
  totalValue: number;
  installing: number;
  netMeteringPending: number;
  dueThisWeek: number;
  byStage: { stage: ProjectStage; count: number }[];
}

export interface WorkspaceSummary {
  boq: { complete: boolean; totalAmount?: number; updatedAt?: string };
  finance: { complete: boolean; paybackYears?: number; updatedAt?: string };
  layout: { complete: boolean; panelCount?: number; systemSizeKw?: number; updatedAt?: string };
  quotation: { complete: boolean; total?: number; updatedAt?: string };
}

export interface Project {
  _id: string;
  code?: string;
  convertedFromLeadId?: string | null;
  projectName: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  companyName?: string;
  city: string;
  state: string;
  pincode?: string;
  address?: string;
  propertyType: ProjectType;
  capacityKw: number;
  monthlyBill?: string;
  budget?: string;
  message?: string;
  interactionStatus: InteractionStatus;
  projectStatus: ExecutionStatus;
  stage: ProjectStage;
  priority: ProjectPriority;
  progress?: number | null;
  progressPct?: number;
  pendingTasks?: number;
  dueDate?: string | null;
  proposalStatus: string;
  quotedAmount?: number | null;
  projectManager?: string;
  salesExecutive?: string;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
  workspaceSummary?: WorkspaceSummary;
}

export interface CreateProjectPayload {
  projectName: string;
  contactName: string;
  contactPhone?: string;
  contactEmail?: string;
  companyName?: string;
  city?: string;
  state?: string;
  address?: string;
  propertyType?: ProjectType;
  capacityKw?: number;
  monthlyBill?: string;
  budget?: string;
  message?: string;
  priority?: ProjectPriority;
  stage?: ProjectStage;
  dueDate?: string | null;
  quotedAmount?: number | null;
  projectManager?: string;
  salesExecutive?: string;
}

export interface QuotationLineItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface ProjectWorkspace {
  _id?: string;
  projectId: string;
  boq: { inputs: BoqInputs | null; items: BoqItem[]; totalAmount: number; updatedAt?: string };
  finance: { inputs: unknown; results: unknown; updatedAt?: string };
  layout: {
    searchQuery: string;
    mapCenter: [number, number] | null;
    polygon: unknown[];
    panels?: unknown[];
    panelCount: number;
    systemSizeKw: number;
    snapshotImage: string | null;
    updatedAt?: string;
  };
  quotation: {
    lineItems: QuotationLineItem[];
    subtotal: number;
    gst: number;
    total: number;
    notes: string;
    updatedAt?: string;
  };
}

async function request<T>(path: string, options: RequestInit = {}, _retried = false): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(options.headers || {}),
    },
    credentials: "include", // send the auth cookies alongside the Bearer header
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

export function listProjects() {
  return request<{ success: boolean; data: Project[] }>("/projects").then((r) => r.data);
}

export function getProject(id: string) {
  return request<{ success: boolean; data: Project }>(`/projects/${id}`).then((r) => r.data);
}

export function createProject(payload: CreateProjectPayload) {
  return request<{ success: boolean; data: Project }>("/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateProject(id: string, payload: Partial<CreateProjectPayload>) {
  return request<{ success: boolean; data: Project }>(`/projects/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateProjectStatus(
  id: string,
  patch: {
    interactionStatus?: InteractionStatus;
    projectStatus?: ExecutionStatus;
    stage?: ProjectStage;
    priority?: ProjectPriority;
    progress?: number | null;
  }
) {
  return request<{ success: boolean; data: Project }>(`/projects/${id}/status`, {
    method: "PUT",
    body: JSON.stringify(patch),
  }).then((r) => r.data);
}

// Convenience wrapper for the Kanban board drag/drop and stage dropdowns.
export function updateProjectStage(id: string, stage: ProjectStage) {
  return updateProjectStatus(id, { stage });
}

export function getProjectStats() {
  return request<{ success: boolean; data: ProjectStats }>("/projects/stats").then((r) => r.data);
}

export function deleteProject(id: string) {
  return request<{ success: boolean }>(`/projects/${id}`, { method: "DELETE" });
}

export function getWorkspace(id: string) {
  return request<{ success: boolean; data: ProjectWorkspace; summary: WorkspaceSummary }>(
    `/projects/${id}/workspace`
  );
}

export function saveWorkspace(
  id: string,
  patch: Partial<Pick<ProjectWorkspace, "boq" | "finance" | "layout" | "quotation">>
) {
  return request<{ success: boolean; data: ProjectWorkspace; summary: WorkspaceSummary }>(
    `/projects/${id}/workspace`,
    { method: "PUT", body: JSON.stringify(patch) }
  );
}

// Single source of truth for turning a saved BOQ into a quotation (used by the BOQ
// tool's auto-sync and the Quotation page's "Sync from BOQ"). GST is a flat 13.8%.
export function buildQuotationFromBoq(
  inputs: BoqInputs,
  items: BoqItem[]
): { lineItems: QuotationLineItem[]; subtotal: number; gst: number; total: number } {
  const lineItems: QuotationLineItem[] = items.map((item) => ({
    id: item.id,
    description: `${item.name}${item.brand ? ` (${item.brand})` : ""}`,
    quantity: item.quantity,
    unit: item.unit,
    rate: item.unitPrice,
    amount: item.quantity * item.unitPrice,
  }));

  const extras: Array<[string, string, number]> = [
    ["labour", "Installation & Labour", inputs.labourCost],
    ["freight", "Freight & Logistics", inputs.freightCost],
    ["structure", "Custom Structure Fabrication", inputs.extraStructureCost],
  ];
  for (const [id, description, amount] of extras) {
    if (amount > 0) {
      lineItems.push({ id, description, quantity: 1, unit: "Lot", rate: amount, amount });
    }
  }

  const subtotal = lineItems.reduce((s, l) => s + l.amount, 0);
  const gst = Math.round(subtotal * 0.138);
  return { lineItems, subtotal, gst, total: subtotal + gst };
}

export function formatCurrency(amount: number): string {
  if (!amount) return "₹0";
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function statusColor(status: InteractionStatus): string {
  switch (status) {
    case "Won":
      return "bg-brand-green/10 text-brand-green border-brand-green/25";
    case "Lost":
      return "bg-rose-50 text-rose-600 border-rose-200";
    case "Proposal Sent":
      return "bg-brand-blue/10 text-brand-blue border-brand-blue/25";
    case "Contacted":
      return "bg-amber-50 text-amber-600 border-amber-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}
