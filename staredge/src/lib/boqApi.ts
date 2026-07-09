// API client for the first-class BOQ module (dedicated /api/boqs collection).
// Distinct from lib/boq.ts, which is the legacy in-workspace calc engine.
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

// ── Enumerations (keep in sync with staredgebackend/src/models/Boq.js) ────────
export const BOQ_CATEGORIES = [
  "Solar Modules",
  "Inverters",
  "Mounting Structure",
  "DC Cables",
  "AC Cables",
  "Earthing Materials",
  "Lightning Protection",
  "DCDB",
  "ACDB",
  "Junction Boxes",
  "Connectors (MC4)",
  "Conduits & Cable Trays",
  "Fasteners & Hardware",
  "Monitoring System",
  "Net Metering Materials",
  "Safety Equipment",
  "Installation Consumables",
  "Labour",
  "Transportation",
  "Miscellaneous",
] as const;
export type BoqCategory = (typeof BOQ_CATEGORIES)[number];

export const BOQ_STATUSES = ["Draft", "Under Review", "Approved", "Rejected", "Final"] as const;
export type BoqStatus = (typeof BOQ_STATUSES)[number];

export const BOQ_TEMPLATE_TYPES = ["Residential", "Commercial", "Industrial", "Ground Mounted"] as const;
export type BoqTemplateType = (typeof BOQ_TEMPLATE_TYPES)[number];

// ── Types ─────────────────────────────────────────────────────────────────────
export interface BoqLineItem {
  _id?: string;
  category: BoqCategory;
  name: string;
  description?: string;
  brand?: string;
  model?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountPct: number;
  gstPct: number;
  vendorId?: string | null;
  vendorName?: string;
  notes?: string;
}

export interface BoqCharges {
  labour: number;
  transportation: number;
  misc: number;
  gstPct: number;
}

export interface BoqMargin {
  mode: "percent" | "amount";
  value: number;
}

export interface BoqTotals {
  materialCost: number;
  discountTotal: number;
  taxableAmount: number;
  gstTotal: number;
  chargesTotal: number;
  grandTotal: number;
  sellingPrice: number;
  profit: number;
  costPerKw: number;
}

export interface BoqInputsSnapshot {
  customerName: string;
  location: string;
  systemSizeKw: number;
  moduleWattage: number;
  roofType: string;
  inverterPhase: string;
  companyLogo?: string;
}

export interface BoqVersion {
  _id: string;
  name: string;
  note: string;
  totals: BoqTotals | null;
  createdAt: string;
}

export interface Boq {
  _id: string;
  code: string;
  projectId?: string | null;
  title: string;
  source: "Design Tool" | "Project" | "Proposal" | "Manual";
  status: BoqStatus;
  templateType: BoqTemplateType;
  inputs: BoqInputsSnapshot;
  items: BoqLineItem[];
  charges: BoqCharges;
  margin: BoqMargin;
  notes: string;
  totals: BoqTotals;
  shareToken?: string | null;
  sharedAt?: string | null;
  versions?: BoqVersion[];
  approvedAt?: string | null;
  syncedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BoqStats {
  total: number;
  draft: number;
  underReview: number;
  approved: number;
  rejected: number;
  final: number;
  shared: number;
  projectCount: number;
  recent: { _id: string; code: string; title: string; status: BoqStatus; grandTotal: number; updatedAt: string }[];
  analytics: {
    materialCost: number;
    labourCost: number;
    procurementCost: number;
    avgCostPerKw: number;
    materialDistribution: { category: string; value: number }[];
  };
}

// ── Request helper ─────────────────────────────────────────────────────────────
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

// ── Endpoints ───────────────────────────────────────────────────────────────
export function listBoqs(params?: { status?: BoqStatus; projectId?: string; source?: string; q?: string; sort?: "value" | "recent" }) {
  const s = new URLSearchParams();
  if (params?.status) s.set("status", params.status);
  if (params?.projectId) s.set("projectId", params.projectId);
  if (params?.source) s.set("source", params.source);
  if (params?.q) s.set("q", params.q);
  if (params?.sort) s.set("sort", params.sort);
  const qs = s.toString();
  return request<{ success: boolean; data: Boq[] }>(`/boqs${qs ? `?${qs}` : ""}`).then((r) => r.data);
}

export function getBoq(id: string) {
  return request<{ success: boolean; data: Boq }>(`/boqs/${id}`).then((r) => r.data);
}

export function getBoqStats() {
  return request<{ success: boolean; data: BoqStats }>("/boqs/stats").then((r) => r.data);
}

export function createBoq(payload: {
  projectId?: string;
  generate?: boolean;
  title?: string;
  source?: string;
  templateType?: BoqTemplateType;
  inputs?: Partial<BoqInputsSnapshot>;
  items?: BoqLineItem[];
  charges?: BoqCharges;
  margin?: BoqMargin;
}) {
  return request<{ success: boolean; data: Boq }>("/boqs", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function saveBoq(id: string, patch: Partial<Boq>) {
  return request<{ success: boolean; data: Boq }>(`/boqs/${id}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  }).then((r) => r.data);
}

export function duplicateBoq(id: string) {
  return request<{ success: boolean; data: Boq }>(`/boqs/${id}/duplicate`, { method: "POST" }).then((r) => r.data);
}

export function setBoqStatus(id: string, status: BoqStatus) {
  return request<{ success: boolean; data: Boq }>(`/boqs/${id}/status`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  }).then((r) => r.data);
}

export function syncBoq(id: string) {
  return request<{ success: boolean; data: Boq }>(`/boqs/${id}/sync`, { method: "POST" }).then((r) => r.data);
}

export function shareBoq(id: string) {
  return request<{ success: boolean; data: { shareToken: string } }>(`/boqs/${id}/share`, { method: "POST" }).then((r) => r.data);
}
export function unshareBoq(id: string) {
  return request<{ success: boolean }>(`/boqs/${id}/share`, { method: "DELETE" });
}
export function getSharedBoq(token: string) {
  return request<{ success: boolean; data: Boq }>(`/boqs/shared/${token}`).then((r) => r.data);
}

export function listBoqVersions(id: string) {
  return request<{ success: boolean; data: BoqVersion[] }>(`/boqs/${id}/versions`).then((r) => r.data);
}
export function saveBoqVersion(id: string, payload: { name?: string; note?: string }) {
  return request<{ success: boolean; data: BoqVersion[] }>(`/boqs/${id}/versions`, {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}
export function restoreBoqVersion(id: string, versionId: string) {
  return request<{ success: boolean; data: Boq }>(`/boqs/${id}/versions/${versionId}/restore`, { method: "POST" }).then((r) => r.data);
}

export function deleteBoq(id: string) {
  return request<{ success: boolean }>(`/boqs/${id}`, { method: "DELETE" });
}

// ── Client-side helpers ───────────────────────────────────────────────────────
// Mirrors the server's computeTotals so the editor updates live before saving.
export function computeBoqTotals(
  items: BoqLineItem[],
  charges: BoqCharges,
  margin: BoqMargin,
  systemSizeKw: number
): BoqTotals {
  let materialCost = 0;
  let discountTotal = 0;
  let itemsTaxable = 0;
  let itemsGst = 0;
  for (const it of items) {
    const base = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
    const disc = base * ((Number(it.discountPct) || 0) / 100);
    const taxable = base - disc;
    const gst = taxable * ((Number(it.gstPct) || 0) / 100);
    materialCost += base;
    discountTotal += disc;
    itemsTaxable += taxable;
    itemsGst += gst;
  }
  const chargesBase = (Number(charges.labour) || 0) + (Number(charges.transportation) || 0) + (Number(charges.misc) || 0);
  const chargesGst = chargesBase * ((Number(charges.gstPct) || 0) / 100);
  const taxableAmount = itemsTaxable + chargesBase;
  const gstTotal = itemsGst + chargesGst;
  const grandTotal = Math.round(taxableAmount + gstTotal);
  const sellingPrice =
    margin.mode === "amount"
      ? Math.round(grandTotal + (Number(margin.value) || 0))
      : Math.round(grandTotal * (1 + (Number(margin.value) || 0) / 100));
  return {
    materialCost: Math.round(materialCost),
    discountTotal: Math.round(discountTotal),
    taxableAmount: Math.round(taxableAmount),
    gstTotal: Math.round(gstTotal),
    chargesTotal: Math.round(chargesBase + chargesGst),
    grandTotal,
    sellingPrice,
    profit: sellingPrice - grandTotal,
    costPerKw: systemSizeKw > 0 ? Math.round(grandTotal / systemSizeKw) : 0,
  };
}

export function boqStatusColor(status: BoqStatus): string {
  switch (status) {
    case "Approved":
    case "Final":
      return "bg-brand-green/10 text-brand-green border-brand-green/25";
    case "Under Review":
      return "bg-amber-50 text-amber-600 border-amber-200";
    case "Rejected":
      return "bg-rose-50 text-rose-600 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

export function formatBoqCurrency(amount: number): string {
  if (!amount) return "₹0";
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function newBoqItem(category: BoqCategory = "Miscellaneous"): BoqLineItem {
  return {
    category,
    name: "New Item",
    description: "",
    brand: "",
    model: "",
    unit: "Nos",
    quantity: 1,
    unitPrice: 0,
    discountPct: 0,
    gstPct: 18,
    vendorName: "",
    notes: "",
  };
}

// Export a BOQ's items to a CSV string (PRD §10 / §19 — Excel/CSV export).
export function boqToCsv(boq: Boq): string {
  const header = ["Category", "Item", "Brand", "Model", "Unit", "Qty", "Unit Price", "Discount %", "GST %", "Line Total"];
  const rows = boq.items.map((it) => {
    const base = it.quantity * it.unitPrice;
    const line = Math.round(base * (1 - (it.discountPct || 0) / 100) * (1 + (it.gstPct || 0) / 100));
    return [it.category, it.name, it.brand || "", it.model || "", it.unit, it.quantity, it.unitPrice, it.discountPct, it.gstPct, line];
  });
  const all = [header, ...rows, [], ["Material Cost", boq.totals.materialCost], ["GST", boq.totals.gstTotal], ["Grand Total", boq.totals.grandTotal], ["Selling Price", boq.totals.sellingPrice]];
  return all
    .map((r) => r.map((c) => (typeof c === "string" && c.includes(",") ? `"${c}"` : c)).join(","))
    .join("\n");
}
