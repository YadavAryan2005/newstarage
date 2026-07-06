// API client for the Bookkeeping & Finance module, talking to staredgebackend.
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

export const INCOME_CATEGORIES = [
  "Advance Customer Payment",
  "Final Project Payment",
  "AMC Revenue",
  "Consultancy Fees",
  "Design Charges",
  "Brokerage Income",
  "Subsidy Receivable",
  "Other Income",
] as const;

export const EXPENSE_CATEGORIES = [
  "Solar Modules",
  "Inverters",
  "Structures",
  "BOS Components",
  "Cables",
  "Earthing Materials",
  "Salaries",
  "Office Rent",
  "Fuel",
  "Marketing",
  "Internet",
  "Electricity",
  "Software Subscriptions",
  "Travel Expenses",
  "Installation Labour",
  "Crane Rental",
  "Transportation",
  "Site Survey Costs",
  "Net Metering Fees",
  "Other Expense",
] as const;

export const PAYMENT_MODES = ["Cash", "UPI", "Bank Transfer", "Cheque", "Pending"] as const;
export const INVOICE_TYPES = ["Proforma", "Advance", "Final", "GST"] as const;
export const INVOICE_STATUSES = ["Draft", "Sent", "Paid", "Partially Paid", "Overdue", "Cancelled"] as const;

export type TxType = "income" | "expense";

export interface Transaction {
  _id: string;
  type: TxType;
  category: string;
  amount: number;
  gstIncluded: boolean;
  gstAmount: number;
  paymentMode: (typeof PAYMENT_MODES)[number];
  date: string;
  partyName?: string;
  customerName?: string;
  vendorId?: string | null;
  projectId?: string | null;
  projectRef?: string;
  invoiceNumber?: string;
  remarks?: string;
  receiptUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionInput {
  type: TxType;
  category?: string;
  amount: number;
  gstIncluded?: boolean;
  gstAmount?: number;
  paymentMode?: string;
  date?: string;
  partyName?: string;
  customerName?: string;
  vendorId?: string | null;
  projectId?: string | null;
  projectRef?: string;
  invoiceNumber?: string;
  remarks?: string;
}

export interface FinanceSummary {
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  gstCollected: number;
  gstPaid: number;
  pendingReceivables: number;
  pendingPayables: number;
  expenseByCategory: { category: string; total: number }[];
  monthly: { month: string; income: number; expense: number }[];
}

export interface LedgerRow {
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
  projectRef?: string;
}

export interface CustomerLedger {
  customerName: string;
  rows: LedgerRow[];
  totalCredit: number;
  totalDebit: number;
  balance: number;
}

export interface CustomerSummary {
  name: string;
  totalPaid: number;
  lastPayment: string | null;
  count: number;
}

export interface Vendor {
  _id: string;
  companyName: string;
  gstNumber?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  paymentTerms?: string;
  openingBalance?: number;
  notes?: string;
  totalPurchases?: number;
  outstandingBalance?: number;
  lastPurchase?: string | null;
}

export interface VendorLedger {
  vendor: Vendor;
  rows: { date: string; description: string; purchase: number; payment: number; balance: number; invoiceNumber?: string }[];
  totalPurchases: number;
  outstandingBalance: number;
}

export interface ProjectProfit {
  projectId: string;
  projectName: string;
  capacityKw: number;
  contractValue: number;
  revenueReceived: number;
  pendingPayment: number;
  totalCost: number;
  netProfit: number;
  profitMargin: number;
  costPerKw: number;
  revenuePerKw: number;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface Invoice {
  _id: string;
  invoiceNumber: string;
  invoiceType: (typeof INVOICE_TYPES)[number];
  status: (typeof INVOICE_STATUSES)[number];
  customerName: string;
  customerAddress?: string;
  customerGst?: string;
  projectId?: string | null;
  projectRef?: string;
  issueDate: string;
  dueDate?: string | null;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  gstRate: number;
  gstAmount: number;
  total: number;
  amountPaid: number;
  upiId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceInput {
  invoiceNumber?: string;
  invoiceType?: string;
  status?: string;
  customerName: string;
  customerAddress?: string;
  customerGst?: string;
  projectId?: string | null;
  projectRef?: string;
  issueDate?: string;
  dueDate?: string | null;
  lineItems: InvoiceLineItem[];
  gstRate?: number;
  amountPaid?: number;
  upiId?: string;
  notes?: string;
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
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json as T;
}

// ---- Transactions ----
export function listTransactions(filters: Record<string, string> = {}) {
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();
  return request<{ success: boolean; data: Transaction[] }>(`/finance/transactions${qs ? `?${qs}` : ""}`).then((r) => r.data);
}
export function createTransaction(payload: TransactionInput) {
  return request<{ success: boolean; data: Transaction }>("/finance/transactions", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}
export function updateTransaction(id: string, payload: Partial<TransactionInput>) {
  return request<{ success: boolean; data: Transaction }>(`/finance/transactions/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}
export function deleteTransaction(id: string) {
  return request<{ success: boolean }>(`/finance/transactions/${id}`, { method: "DELETE" });
}

// ---- Dashboards & reports ----
export function getFinanceSummary(from?: string, to?: string) {
  const qs = new URLSearchParams({ ...(from && { from }), ...(to && { to }) }).toString();
  return request<{ success: boolean; data: FinanceSummary }>(`/finance/summary${qs ? `?${qs}` : ""}`).then((r) => r.data);
}
export function getProfitability() {
  return request<{ success: boolean; data: ProjectProfit[] }>("/finance/profitability").then((r) => r.data);
}
export function listCustomers() {
  return request<{ success: boolean; data: CustomerSummary[] }>("/finance/customers").then((r) => r.data);
}
export function getCustomerLedger(name: string) {
  return request<{ success: boolean; data: CustomerLedger }>(`/finance/ledger/customer?name=${encodeURIComponent(name)}`).then((r) => r.data);
}

// ---- Vendors ----
export function listVendors() {
  return request<{ success: boolean; data: Vendor[] }>("/vendors").then((r) => r.data);
}
export function createVendor(payload: Partial<Vendor>) {
  return request<{ success: boolean; data: Vendor }>("/vendors", { method: "POST", body: JSON.stringify(payload) }).then((r) => r.data);
}
export function updateVendor(id: string, payload: Partial<Vendor>) {
  return request<{ success: boolean; data: Vendor }>(`/vendors/${id}`, { method: "PUT", body: JSON.stringify(payload) }).then((r) => r.data);
}
export function deleteVendor(id: string) {
  return request<{ success: boolean }>(`/vendors/${id}`, { method: "DELETE" });
}
export function getVendorLedger(id: string) {
  return request<{ success: boolean; data: VendorLedger }>(`/vendors/${id}/ledger`).then((r) => r.data);
}

// ---- Invoices ----
export function listInvoices(filters: Record<string, string> = {}) {
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();
  return request<{ success: boolean; data: Invoice[] }>(`/invoices${qs ? `?${qs}` : ""}`).then((r) => r.data);
}
export function createInvoice(payload: InvoiceInput) {
  return request<{ success: boolean; data: Invoice }>("/invoices", { method: "POST", body: JSON.stringify(payload) }).then((r) => r.data);
}
export function updateInvoice(id: string, payload: Partial<InvoiceInput>) {
  return request<{ success: boolean; data: Invoice }>(`/invoices/${id}`, { method: "PUT", body: JSON.stringify(payload) }).then((r) => r.data);
}
export function deleteInvoice(id: string) {
  return request<{ success: boolean }>(`/invoices/${id}`, { method: "DELETE" });
}

export function statusPillColor(status: string): string {
  switch (status) {
    case "Paid":
      return "bg-brand-green/10 text-brand-green border-brand-green/25";
    case "Partially Paid":
      return "bg-amber-50 text-amber-600 border-amber-200";
    case "Overdue":
      return "bg-rose-50 text-rose-600 border-rose-200";
    case "Sent":
      return "bg-blue-50 text-blue-600 border-blue-200";
    case "Cancelled":
      return "bg-slate-100 text-slate-400 border-slate-200";
    default:
      return "bg-slate-100 text-slate-500 border-slate-200";
  }
}
