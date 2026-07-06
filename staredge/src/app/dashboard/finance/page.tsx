"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getFinanceSummary,
  getProfitability,
  listTransactions,
  deleteTransaction,
  listVendors,
  deleteVendor,
  getVendorLedger,
  listInvoices,
  deleteInvoice,
  listCustomers,
  getCustomerLedger,
  statusPillColor,
  type FinanceSummary,
  type ProjectProfit,
  type Transaction,
  type Vendor,
  type Invoice,
  type CustomerSummary,
  type CustomerLedger,
  type VendorLedger,
} from "@/lib/financeApi";
import { listProjects, formatCurrency, type Project } from "@/lib/dashboardApi";
import TransactionModal from "@/components/dashboard/TransactionModal";
import VendorModal from "@/components/dashboard/VendorModal";
import InvoiceModal from "@/components/dashboard/InvoiceModal";
import {
  LoaderIcon,
  PlusIcon,
  TrashIcon,
  EditIcon,
  DownloadIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  WalletIcon,
  ReceiptIcon,
  TruckIcon,
  UsersIcon,
  DollarIcon,
  TrendingUpIcon,
  BarChartIcon,
  FileTextIcon,
  EyeIcon,
  XIcon,
} from "@/components/dashboard/icons";

type Tab = "overview" | "income" | "expenses" | "customers" | "vendors" | "invoices" | "reports";

const TABS: { id: Tab; label: string; Icon: typeof WalletIcon }[] = [
  { id: "overview", label: "Cash Flow", Icon: BarChartIcon },
  { id: "income", label: "Income", Icon: ArrowDownIcon },
  { id: "expenses", label: "Expenses", Icon: ArrowUpIcon },
  { id: "customers", label: "Customers", Icon: UsersIcon },
  { id: "vendors", label: "Vendors", Icon: TruckIcon },
  { id: "invoices", label: "Invoices", Icon: ReceiptIcon },
  { id: "reports", label: "Reports", Icon: FileTextIcon },
];

function fmtDate(d?: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** CSV export helper used by the Reports tab. */
function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function FinancePage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [projects, setProjects] = useState<Project[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [error, setError] = useState<string | null>(null);

  // shared modals
  const [txModal, setTxModal] = useState<{ type: "income" | "expense"; tx: Transaction | null } | null>(null);
  const [vendorModal, setVendorModal] = useState<{ vendor: Vendor | null } | null>(null);
  const [invoiceModal, setInvoiceModal] = useState<{ invoice: Invoice | null } | null>(null);

  // Bumped on any save so the active tab reloads its own list.
  const [refreshKey, setRefreshKey] = useState(0);

  const loadShared = useCallback(async () => {
    try {
      const [p, v] = await Promise.all([listProjects(), listVendors()]);
      setProjects(p);
      setVendors(v);
    } catch (err) {
      setError(err instanceof Error ? `${err.message}. Is the backend running on port 5001?` : "Failed to load");
    }
  }, []);

  const refresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
    void loadShared();
  }, [loadShared]);

  useEffect(() => {
    void (async () => {
      await loadShared();
    })();
  }, [loadShared]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
            <DollarIcon className="h-6 w-6 text-brand-green" /> Finance & Bookkeeping
          </h1>
          <p className="text-sm text-muted">Income, expenses, ledgers, invoices and project profitability.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setTxModal({ type: "income", tx: null })} className="flex items-center gap-1.5 rounded-xl border border-brand-green/30 bg-brand-green/10 px-3.5 py-2 text-sm font-bold text-brand-green transition hover:bg-brand-green/15">
            <ArrowDownIcon className="h-4 w-4" /> Income
          </button>
          <button onClick={() => setTxModal({ type: "expense", tx: null })} className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-bold text-rose-600 transition hover:bg-rose-100">
            <ArrowUpIcon className="h-4 w-4" /> Expense
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
              tab === id ? "bg-brand-gradient text-white shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {tab === "overview" && <OverviewTab refreshKey={refreshKey} />}
      {tab === "income" && <TransactionsTab type="income" refreshKey={refreshKey} projects={projects} vendors={vendors} onDeleted={refresh} onEdit={(tx) => setTxModal({ type: "income", tx })} onAdd={() => setTxModal({ type: "income", tx: null })} />}
      {tab === "expenses" && <TransactionsTab type="expense" refreshKey={refreshKey} projects={projects} vendors={vendors} onDeleted={refresh} onEdit={(tx) => setTxModal({ type: "expense", tx })} onAdd={() => setTxModal({ type: "expense", tx: null })} />}
      {tab === "customers" && <CustomersTab refreshKey={refreshKey} />}
      {tab === "vendors" && <VendorsTab vendors={vendors} onAdd={() => setVendorModal({ vendor: null })} onEdit={(v) => setVendorModal({ vendor: v })} onChanged={refresh} />}
      {tab === "invoices" && <InvoicesTab refreshKey={refreshKey} projects={projects} onDeleted={refresh} onAdd={() => setInvoiceModal({ invoice: null })} onEdit={(inv) => setInvoiceModal({ invoice: inv })} />}
      {tab === "reports" && <ReportsTab refreshKey={refreshKey} />}

      {txModal && (
        <TransactionModal
          open
          type={txModal.type}
          tx={txModal.tx}
          projects={projects}
          vendors={vendors}
          onClose={() => setTxModal(null)}
          onSaved={refresh}
        />
      )}
      {vendorModal && <VendorModal open vendor={vendorModal.vendor} onClose={() => setVendorModal(null)} onSaved={refresh} />}
      {invoiceModal && <InvoiceModal open invoice={invoiceModal.invoice} projects={projects} onClose={() => setInvoiceModal(null)} onSaved={refresh} />}
    </div>
  );
}

/* ---------------- Overview / Cash Flow ---------------- */
function OverviewTab({ refreshKey }: { refreshKey: number }) {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [profit, setProfit] = useState<ProjectProfit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const [s, p] = await Promise.all([getFinanceSummary(), getProfitability()]);
        setSummary(s);
        setProfit(p);
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshKey]);

  if (loading) return <Loading />;
  if (!summary) return null;

  const cards = [
    { label: "Total Income", value: summary.totalIncome, tint: "text-brand-green bg-brand-green/10", Icon: ArrowDownIcon },
    { label: "Total Expenses", value: summary.totalExpense, tint: "text-rose-600 bg-rose-50", Icon: ArrowUpIcon },
    { label: "Net Profit", value: summary.netProfit, tint: "text-brand-blue bg-brand-blue/10", Icon: TrendingUpIcon },
    { label: "Pending Receivables", value: summary.pendingReceivables, tint: "text-amber-600 bg-amber-50", Icon: WalletIcon },
    { label: "Pending Payables", value: summary.pendingPayables, tint: "text-orange-600 bg-orange-50", Icon: TruckIcon },
  ];

  const maxExpense = Math.max(1, ...summary.expenseByCategory.map((c) => c.total));
  const maxMonthly = Math.max(1, ...summary.monthly.flatMap((m) => [m.income, m.expense]));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className={`mb-2 inline-flex rounded-xl p-2 ${c.tint}`}><c.Icon className="h-5 w-5" /></div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{c.label}</p>
            <p className="text-lg font-extrabold text-ink">{formatCurrency(c.value)}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Revenue vs Expenses */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h3 className="mb-4 font-bold text-ink">Revenue vs Expenses</h3>
          {summary.monthly.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No transactions recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {summary.monthly.map((m) => (
                <div key={m.month}>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-muted">
                    <span>{m.month}</span>
                    <span className="text-brand-green">{formatCurrency(m.income)} · <span className="text-rose-500">{formatCurrency(m.expense)}</span></span>
                  </div>
                  <div className="flex gap-1">
                    <div className="h-2.5 rounded-full bg-brand-green" style={{ width: `${(m.income / maxMonthly) * 50}%` }} />
                    <div className="h-2.5 rounded-full bg-rose-400" style={{ width: `${(m.expense / maxMonthly) * 50}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Expense breakdown */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h3 className="mb-4 font-bold text-ink">Expense breakdown</h3>
          {summary.expenseByCategory.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No expenses recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {summary.expenseByCategory.slice(0, 8).map((c) => (
                <div key={c.category}>
                  <div className="mb-1 flex justify-between text-xs font-semibold">
                    <span className="text-ink">{c.category}</span>
                    <span className="text-muted">{formatCurrency(c.total)}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100">
                    <div className="h-2.5 rounded-full bg-brand-blue" style={{ width: `${(c.total / maxExpense) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Project profitability */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4"><h3 className="font-bold text-ink">Project profitability</h3></div>
        {profit.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted">Tag income &amp; expenses to projects to see profitability.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-muted">
                <tr>
                  <th className="px-6 py-3 font-semibold">Project</th>
                  <th className="px-6 py-3 font-semibold">Size</th>
                  <th className="px-6 py-3 font-semibold">Contract</th>
                  <th className="px-6 py-3 font-semibold">Cost</th>
                  <th className="px-6 py-3 font-semibold">Net profit</th>
                  <th className="px-6 py-3 font-semibold">Margin</th>
                  <th className="px-6 py-3 font-semibold">₹/kW</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profit.map((p) => (
                  <tr key={p.projectId} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-bold text-ink">{p.projectName}</td>
                    <td className="px-6 py-4">{p.capacityKw} kW</td>
                    <td className="px-6 py-4">{formatCurrency(p.contractValue)}</td>
                    <td className="px-6 py-4 text-rose-600">{formatCurrency(p.totalCost)}</td>
                    <td className={`px-6 py-4 font-bold ${p.netProfit >= 0 ? "text-brand-green" : "text-rose-600"}`}>{formatCurrency(p.netProfit)}</td>
                    <td className="px-6 py-4">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${p.profitMargin >= 0 ? "bg-brand-green/10 text-brand-green" : "bg-rose-50 text-rose-600"}`}>{p.profitMargin}%</span>
                    </td>
                    <td className="px-6 py-4 text-xs text-muted">R {formatCurrency(p.revenuePerKw)}<br />C {formatCurrency(p.costPerKw)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Transactions (income / expense) ---------------- */
function TransactionsTab({
  type,
  projects,
  vendors,
  refreshKey,
  onAdd,
  onEdit,
  onDeleted,
}: {
  type: "income" | "expense";
  projects: Project[];
  vendors: Vendor[];
  refreshKey: number;
  onAdd: () => void;
  onEdit: (tx: Transaction) => void;
  onDeleted: () => void;
}) {
  const [txns, setTxns] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTxns(await listTransactions({ type }));
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load, refreshKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return txns;
    return txns.filter((t) => (t.customerName || t.partyName || "").toLowerCase().includes(q) || t.category.toLowerCase().includes(q));
  }, [txns, search]);

  const total = filtered.reduce((s, t) => s + t.amount, 0);

  const remove = async (t: Transaction) => {
    if (!confirm("Delete this transaction?")) return;
    await deleteTransaction(t._id);
    onDeleted();
  };

  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="rounded-2xl border border-slate-100 bg-white px-5 py-3 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Total {type}</p>
          <p className={`text-xl font-extrabold ${type === "income" ? "text-brand-green" : "text-rose-600"}`}>{formatCurrency(total)}</p>
        </div>
        <div className="flex items-center gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15" />
          <button onClick={onAdd} className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-3.5 py-2 text-sm font-bold text-white shadow-sm hover:brightness-105"><PlusIcon className="h-4 w-4" /> Add</button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <p className="px-6 py-16 text-center text-muted">No {type} recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-muted">
                <tr>
                  <th className="px-6 py-3 font-semibold">Date</th>
                  <th className="px-6 py-3 font-semibold">Category</th>
                  <th className="px-6 py-3 font-semibold">{type === "income" ? "Customer" : "Vendor"}</th>
                  <th className="px-6 py-3 font-semibold">Project</th>
                  <th className="px-6 py-3 font-semibold">Mode</th>
                  <th className="px-6 py-3 text-right font-semibold">Amount</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3">{fmtDate(t.date)}</td>
                    <td className="px-6 py-3 font-semibold text-ink">{t.category}</td>
                    <td className="px-6 py-3">{t.customerName || t.partyName || "—"}</td>
                    <td className="px-6 py-3 text-muted">{t.projectRef || "—"}</td>
                    <td className="px-6 py-3">
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${t.paymentMode === "Pending" ? "border-amber-200 bg-amber-50 text-amber-600" : "border-slate-200 bg-slate-50 text-slate-600"}`}>{t.paymentMode}</span>
                    </td>
                    <td className={`px-6 py-3 text-right font-bold ${type === "income" ? "text-brand-green" : "text-rose-600"}`}>{formatCurrency(t.amount)}</td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => onEdit(t)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"><EditIcon className="h-4 w-4" /></button>
                        <button onClick={() => remove(t)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><TrashIcon className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="text-xs text-muted">{projects.length} projects · {vendors.length} vendors available for tagging.</p>
    </div>
  );
}

/* ---------------- Customers ---------------- */
function CustomersTab({ refreshKey }: { refreshKey: number }) {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [ledger, setLedger] = useState<CustomerLedger | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setCustomers(await listCustomers());
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshKey]);

  const openLedger = async (name: string) => setLedger(await getCustomerLedger(name));

  if (loading) return <Loading />;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
      {customers.length === 0 ? (
        <p className="px-6 py-16 text-center text-muted">No customer payments recorded yet. Add income entries with a customer name.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50 text-muted">
              <tr>
                <th className="px-6 py-3 font-semibold">Customer</th>
                <th className="px-6 py-3 font-semibold">Payments</th>
                <th className="px-6 py-3 font-semibold">Total received</th>
                <th className="px-6 py-3 font-semibold">Last payment</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((c) => (
                <tr key={c.name} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-bold text-ink">{c.name}</td>
                  <td className="px-6 py-3">{c.count}</td>
                  <td className="px-6 py-3 font-semibold text-brand-green">{formatCurrency(c.totalPaid)}</td>
                  <td className="px-6 py-3 text-muted">{fmtDate(c.lastPayment)}</td>
                  <td className="px-6 py-3 text-right">
                    <button onClick={() => openLedger(c.name)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-brand-green hover:bg-brand-green/10"><EyeIcon className="h-4 w-4" /> Ledger</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {ledger && <LedgerModal title={`${ledger.customerName} — Statement`} onClose={() => setLedger(null)} balance={ledger.balance}
        head={["Date", "Description", "Debit", "Credit", "Balance"]}
        rows={ledger.rows.map((r) => [fmtDate(r.date), r.description, r.debit ? formatCurrency(r.debit) : "—", r.credit ? formatCurrency(r.credit) : "—", formatCurrency(r.balance)])} />}
    </div>
  );
}

/* ---------------- Vendors ---------------- */
function VendorsTab({ vendors, onAdd, onEdit, onChanged }: { vendors: Vendor[]; onAdd: () => void; onEdit: (v: Vendor) => void; onChanged: () => void }) {
  const [ledger, setLedger] = useState<VendorLedger | null>(null);

  const remove = async (v: Vendor) => {
    if (!confirm(`Delete vendor "${v.companyName}"?`)) return;
    await deleteVendor(v._id);
    onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={onAdd} className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-3.5 py-2 text-sm font-bold text-white shadow-sm hover:brightness-105"><PlusIcon className="h-4 w-4" /> New vendor</button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        {vendors.length === 0 ? (
          <p className="px-6 py-16 text-center text-muted">No vendors yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-muted">
                <tr>
                  <th className="px-6 py-3 font-semibold">Vendor</th>
                  <th className="px-6 py-3 font-semibold">Contact</th>
                  <th className="px-6 py-3 font-semibold">Terms</th>
                  <th className="px-6 py-3 font-semibold">Purchases</th>
                  <th className="px-6 py-3 font-semibold">Outstanding</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((v) => (
                  <tr key={v._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3">
                      <p className="font-bold text-ink">{v.companyName}</p>
                      <p className="text-xs text-muted">{v.gstNumber || "No GST"}</p>
                    </td>
                    <td className="px-6 py-3">{v.contactPerson || "—"}<br /><span className="text-xs text-muted">{v.phone}</span></td>
                    <td className="px-6 py-3 text-muted">{v.paymentTerms || "—"}</td>
                    <td className="px-6 py-3">{formatCurrency(v.totalPurchases || 0)}</td>
                    <td className={`px-6 py-3 font-bold ${(v.outstandingBalance || 0) > 0 ? "text-rose-600" : "text-brand-green"}`}>{formatCurrency(v.outstandingBalance || 0)}</td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={async () => setLedger(await getVendorLedger(v._id))} className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-green/10 hover:text-brand-green"><EyeIcon className="h-4 w-4" /></button>
                        <button onClick={() => onEdit(v)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"><EditIcon className="h-4 w-4" /></button>
                        <button onClick={() => remove(v)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><TrashIcon className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {ledger && <LedgerModal title={`${ledger.vendor.companyName} — Ledger`} onClose={() => setLedger(null)} balance={ledger.outstandingBalance}
        head={["Date", "Description", "Purchase", "Payment", "Balance"]}
        rows={ledger.rows.map((r) => [fmtDate(r.date), r.description, r.purchase ? formatCurrency(r.purchase) : "—", r.payment ? formatCurrency(r.payment) : "—", formatCurrency(r.balance)])} />}
    </div>
  );
}

/* ---------------- Invoices ---------------- */
function InvoicesTab({ projects, refreshKey, onAdd, onEdit, onDeleted }: { projects: Project[]; refreshKey: number; onAdd: () => void; onEdit: (inv: Invoice) => void; onDeleted: () => void }) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setInvoices(await listInvoices());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load, refreshKey]);

  const remove = async (inv: Invoice) => {
    if (!confirm(`Delete invoice ${inv.invoiceNumber}?`)) return;
    await deleteInvoice(inv._id);
    onDeleted();
  };

  if (loading) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">{invoices.length} invoices · {projects.length} projects</p>
        <button onClick={() => { onAdd(); }} className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-3.5 py-2 text-sm font-bold text-white shadow-sm hover:brightness-105"><PlusIcon className="h-4 w-4" /> New invoice</button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        {invoices.length === 0 ? (
          <p className="px-6 py-16 text-center text-muted">No invoices yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-muted">
                <tr>
                  <th className="px-6 py-3 font-semibold">Invoice</th>
                  <th className="px-6 py-3 font-semibold">Customer</th>
                  <th className="px-6 py-3 font-semibold">Type</th>
                  <th className="px-6 py-3 font-semibold">Issued</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 text-right font-semibold">Total</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-mono font-semibold text-ink">{inv.invoiceNumber}</td>
                    <td className="px-6 py-3">{inv.customerName}</td>
                    <td className="px-6 py-3 text-muted">{inv.invoiceType}</td>
                    <td className="px-6 py-3">{fmtDate(inv.issueDate)}</td>
                    <td className="px-6 py-3"><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${statusPillColor(inv.status)}`}>{inv.status}</span></td>
                    <td className="px-6 py-3 text-right font-bold text-ink">{formatCurrency(inv.total)}</td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => onEdit(inv)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"><EditIcon className="h-4 w-4" /></button>
                        <button onClick={() => remove(inv)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><TrashIcon className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Reports ---------------- */
function ReportsTab({ refreshKey }: { refreshKey: number }) {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [profit, setProfit] = useState<ProjectProfit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const [s, p] = await Promise.all([getFinanceSummary(), getProfitability()]);
        setSummary(s);
        setProfit(p);
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshKey]);

  if (loading) return <Loading />;
  if (!summary) return null;

  const reports = [
    {
      title: "Profit & Loss Statement",
      desc: "Income, expenses and net profit for the period.",
      onExport: () => downloadCsv("profit-loss.csv", [
        ["Metric", "Amount"],
        ["Total Income", summary.totalIncome],
        ["Total Expense", summary.totalExpense],
        ["Net Profit", summary.netProfit],
      ]),
    },
    {
      title: "Expense Report",
      desc: "Expense totals broken down by category.",
      onExport: () => downloadCsv("expenses-by-category.csv", [["Category", "Amount"], ...summary.expenseByCategory.map((c) => [c.category, c.total])]),
    },
    {
      title: "Cash Flow Report",
      desc: "Monthly income vs expense trend.",
      onExport: () => downloadCsv("cash-flow.csv", [["Month", "Income", "Expense", "Net"], ...summary.monthly.map((m) => [m.month, m.income, m.expense, m.income - m.expense])]),
    },
    {
      title: "GST Summary",
      desc: "GST collected on sales vs GST paid on purchases.",
      onExport: () => downloadCsv("gst-summary.csv", [["Metric", "Amount"], ["GST Collected", summary.gstCollected], ["GST Paid", summary.gstPaid], ["Net GST Payable", summary.gstCollected - summary.gstPaid]]),
    },
    {
      title: "Project Profitability Report",
      desc: "Per-project revenue, cost, profit and margin.",
      onExport: () => downloadCsv("project-profitability.csv", [
        ["Project", "Size (kW)", "Contract", "Cost", "Net Profit", "Margin %", "Cost/kW", "Revenue/kW"],
        ...profit.map((p) => [p.projectName, p.capacityKw, p.contractValue, p.totalCost, p.netProfit, p.profitMargin, p.costPerKw, p.revenuePerKw]),
      ]),
    },
    {
      title: "Receivables & Payables",
      desc: "Outstanding money owed to and by you.",
      onExport: () => downloadCsv("receivables-payables.csv", [["Metric", "Amount"], ["Pending Receivables", summary.pendingReceivables], ["Pending Payables", summary.pendingPayables]]),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {reports.map((r) => (
        <div key={r.title} className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div>
            <div className="mb-3 inline-flex rounded-xl bg-brand-green/10 p-2.5 text-brand-green"><FileTextIcon className="h-5 w-5" /></div>
            <h3 className="font-bold text-ink">{r.title}</h3>
            <p className="mt-1 text-xs text-muted">{r.desc}</p>
          </div>
          <button onClick={r.onExport} className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-sm font-bold text-ink transition hover:border-brand-green/40 hover:text-brand-green">
            <DownloadIcon className="h-4 w-4" /> Export CSV
          </button>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Shared bits ---------------- */
function Loading() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-slate-400">
      <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
      <p className="text-sm font-semibold">Loading...</p>
    </div>
  );
}

function LedgerModal({
  title,
  head,
  rows,
  balance,
  onClose,
}: {
  title: string;
  head: string[];
  rows: (string | number)[][];
  balance: number;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-extrabold text-ink">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"><XIcon className="h-5 w-5" /></button>
        </div>
        <div className="p-6">
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-muted">
                <tr>{head.map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? (
                  <tr><td colSpan={head.length} className="px-4 py-8 text-center text-muted">No entries.</td></tr>
                ) : (
                  rows.map((r, i) => (
                    <tr key={i}>{r.map((c, j) => <td key={j} className={`px-4 py-2.5 ${j === 0 ? "" : "text-ink"}`}>{c}</td>)}</tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
            <span className="text-sm font-bold text-ink">Closing balance</span>
            <span className={`text-lg font-extrabold ${balance >= 0 ? "text-brand-green" : "text-rose-600"}`}>{formatCurrency(balance)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
