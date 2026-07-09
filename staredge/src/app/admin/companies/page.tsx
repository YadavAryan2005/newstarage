"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Building2, X, MapPin, Mail, Phone, Ban, CheckCircle2, Coins } from "lucide-react";
import {
  adminApi,
  formatMoney,
  planBadge,
  relativeTime,
  type Company,
  type Plan,
  type AccountStatus,
  type Credits,
  type Limits,
} from "@/lib/adminApi";

const PLANS: (Plan | "")[] = ["", "free", "trial", "pro", "enterprise"];
const STATUSES: (AccountStatus | "")[] = ["", "active", "suspended"];

export default function AdminCompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [plan, setPlan] = useState<Plan | "">("");
  const [status, setStatus] = useState<AccountStatus | "">("");
  const [selected, setSelected] = useState<Company | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setCompanies(await adminApi.companies({ search, plan: plan || undefined, status: status || undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load companies");
    } finally {
      setLoading(false);
    }
  }, [search, plan, status]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250); // debounce search
    return () => clearTimeout(t);
  }, [load]);

  const totals = useMemo(
    () => ({
      count: companies.length,
      revenue: companies.reduce((s, c) => s + c.revenue, 0),
      capacity: companies.reduce((s, c) => s + c.capacityKw, 0),
    }),
    [companies]
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Companies</h1>
        <p className="text-sm text-slate-400">
          {totals.count} companies · {formatMoney(totals.revenue)} tenant revenue · {Math.round(totals.capacity)} kW designed
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, email, city, phone…"
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-brand-green"
          />
        </div>
        <AdminSelect value={plan} onChange={(v) => setPlan(v as Plan | "")} options={PLANS} allLabel="All plans" />
        <AdminSelect value={status} onChange={(v) => setStatus(v as AccountStatus | "")} options={STATUSES} allLabel="All statuses" />
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading companies…</div>
        ) : companies.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No companies match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Company</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Projects</th>
                  <th className="px-4 py-3 font-semibold">Proposals</th>
                  <th className="px-4 py-3 font-semibold">Revenue</th>
                  <th className="px-4 py-3 font-semibold">Last active</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {companies.map((c) => (
                  <tr
                    key={c._id}
                    onClick={() => setSelected(c)}
                    className="cursor-pointer transition hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-3">
                      <p className="font-bold text-white">{c.companyName}</p>
                      <p className="text-xs text-slate-500">{c.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {c.city || "—"}
                      {c.state ? `, ${c.state}` : ""}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${planBadge(c.plan)}`}>
                        {c.plan}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-white">{c.projects}</td>
                    <td className="px-4 py-3 text-slate-300">{c.proposals}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-400">{formatMoney(c.revenue)}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{relativeTime(c.lastActiveAt)}</td>
                    <td className="px-4 py-3">
                      {c.accountStatus === "suspended" ? (
                        <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                          Suspended
                        </span>
                      ) : (
                        <span className="rounded-full border border-brand-green/25 bg-brand-green/10 px-2 py-0.5 text-[10px] font-bold text-brand-green">
                          Active
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && <CompanyDrawer company={selected} onClose={() => setSelected(null)} onChanged={load} />}
    </div>
  );
}

function AdminSelect({
  value,
  onChange,
  options,
  allLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  allLabel: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white capitalize outline-none focus:border-brand-green"
    >
      {options.map((o) => (
        <option key={o || "all"} value={o} className="bg-ink-2">
          {o || allLabel}
        </option>
      ))}
    </select>
  );
}

function CompanyDrawer({
  company,
  onClose,
  onChanged,
}: {
  company: Company;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [credits, setCredits] = useState<Credits | null>(null);
  const [limits, setLimits] = useState<Limits | null>(null);

  // Load the company's current credits/limits (not in the list payload).
  useEffect(() => {
    let stop = false;
    void adminApi
      .company(company._id)
      .then((d) => {
        if (stop) return;
        setCredits(d.company.credits || { proposal: 0, design: 0, ai: 0 });
        setLimits(d.company.limits || { storageMb: 0, teamMembers: 0, apiMonthly: 0 });
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [company._id]);

  const saveCredits = async () => {
    if (!credits || !limits) return;
    setBusy(true);
    setMsg(null);
    try {
      await adminApi.updateCredits(company._id, { credits, limits });
      setMsg("Credits & limits updated");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to update credits");
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg(done);
      onChanged();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const stats = [
    { label: "Projects", value: company.projects },
    { label: "Proposals", value: company.proposals },
    { label: "Designs", value: company.designs },
    { label: "Leads", value: company.leads },
    { label: "Capacity", value: `${company.capacityKw} kW` },
    { label: "Revenue", value: formatMoney(company.revenue) },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-white/10 bg-ink-2 p-6 text-white">
        <div className="mb-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gradient">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold">{company.companyName}</h2>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${planBadge(company.plan)}`}>
                {company.plan} plan
              </span>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 space-y-2 text-sm text-slate-300">
          <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-slate-500" /> {company.email}</p>
          <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-slate-500" /> {company.phone || "—"}</p>
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-500" /> {[company.city, company.state].filter(Boolean).join(", ") || "—"}
          </p>
          <p className="text-xs text-slate-500">
            Joined {relativeTime(company.createdAt)} · last active {relativeTime(company.lastActiveAt)}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center">
              <p className="text-[10px] font-bold uppercase text-slate-500">{s.label}</p>
              <p className="mt-0.5 text-sm font-extrabold text-white">{s.value}</p>
            </div>
          ))}
        </div>

        {/* Credits & limits */}
        {credits && limits && (
          <div className="mb-5 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <Coins className="h-4 w-4 text-brand-green" /> Credits & Limits
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {([
                ["Proposal", "proposal"],
                ["Design", "design"],
                ["AI", "ai"],
              ] as const).map(([label, key]) => (
                <div key={key}>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">{label}</label>
                  <input
                    type="number"
                    min={0}
                    value={credits[key]}
                    onChange={(e) => setCredits({ ...credits, [key]: parseInt(e.target.value) || 0 })}
                    className="w-full rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-sm text-white outline-none focus:border-brand-green"
                  />
                </div>
              ))}
              {([
                ["Storage MB", "storageMb"],
                ["Team", "teamMembers"],
                ["API/mo", "apiMonthly"],
              ] as const).map(([label, key]) => (
                <div key={key}>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">{label}</label>
                  <input
                    type="number"
                    min={0}
                    value={limits[key]}
                    onChange={(e) => setLimits({ ...limits, [key]: parseInt(e.target.value) || 0 })}
                    className="w-full rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-sm text-white outline-none focus:border-brand-green"
                  />
                </div>
              ))}
            </div>
            <button
              onClick={() => void saveCredits()}
              disabled={busy}
              className="mt-3 w-full rounded-lg border border-white/10 py-2 text-xs font-bold text-slate-200 transition hover:border-brand-green/40 disabled:opacity-50"
            >
              Save credits & limits
            </button>
          </div>
        )}

        {msg && <div className="mb-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">{msg}</div>}

        <div className="mt-auto space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Change plan</p>
          <div className="grid grid-cols-4 gap-1.5">
            {(["free", "trial", "pro", "enterprise"] as Plan[]).map((p) => (
              <button
                key={p}
                disabled={busy || company.plan === p}
                onClick={() => act(() => adminApi.updateUser(company._id, { plan: p }), `Moved to ${p} plan`)}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold capitalize transition disabled:opacity-40 ${
                  company.plan === p ? "border-brand-green bg-brand-green/10 text-brand-green" : "border-white/10 text-slate-300 hover:border-white/30"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            {company.accountStatus === "suspended" ? (
              <button
                disabled={busy}
                onClick={() => act(() => adminApi.updateUser(company._id, { accountStatus: "active" }), "Account reactivated")}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-brand-green/15 py-2.5 text-sm font-bold text-brand-green hover:bg-brand-green/25 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" /> Reactivate
              </button>
            ) : (
              <button
                disabled={busy}
                onClick={() => act(() => adminApi.updateUser(company._id, { accountStatus: "suspended" }), "Account suspended")}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/15 py-2.5 text-sm font-bold text-amber-400 hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Ban className="h-4 w-4" /> Suspend
              </button>
            )}
            <button
              disabled={busy}
              onClick={() =>
                act(async () => {
                  const r = await adminApi.resetPassword(company._id);
                  setMsg(`Temp password: ${r.tempPassword}`);
                }, "")
              }
              className="rounded-lg border border-white/10 py-2.5 text-sm font-bold text-slate-300 hover:border-white/30 disabled:opacity-50"
            >
              Reset password
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
