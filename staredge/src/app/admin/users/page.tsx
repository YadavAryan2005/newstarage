"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, KeyRound, Ban, CheckCircle2, Trash2 } from "lucide-react";
import { adminApi, planBadge, relativeTime, type AdminUser, type Plan, type AccountStatus } from "@/lib/adminApi";

const PLANS: (Plan | "")[] = ["", "free", "trial", "pro", "enterprise"];
const STATUSES: (AccountStatus | "")[] = ["", "active", "suspended"];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [plan, setPlan] = useState<Plan | "">("");
  const [status, setStatus] = useState<AccountStatus | "">("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setUsers(await adminApi.users({ search, plan: plan || undefined, status: status || undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [search, plan, status]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load]);

  const patch = async (u: AdminUser, body: { plan?: Plan; accountStatus?: AccountStatus }) => {
    setUsers((prev) => prev.map((x) => (x._id === u._id ? { ...x, ...body } : x)));
    try {
      await adminApi.updateUser(u._id, body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
      void load();
    }
  };

  const resetPw = async (u: AdminUser) => {
    try {
      const r = await adminApi.resetPassword(u._id);
      setNotice(`New temporary password for ${u.email}: ${r.tempPassword}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    }
  };

  const remove = async (u: AdminUser) => {
    if (!confirm(`Delete ${u.companyName || u.email}? Their account is removed (project data is kept).`)) return;
    setUsers((prev) => prev.filter((x) => x._id !== u._id));
    try {
      await adminApi.deleteUser(u._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      void load();
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">User Management</h1>
        <p className="text-sm text-slate-400">{users.length} accounts · change plans, suspend, reset passwords</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone…"
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-brand-green"
          />
        </div>
        <select
          value={plan}
          onChange={(e) => setPlan(e.target.value as Plan | "")}
          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm capitalize text-white outline-none focus:border-brand-green"
        >
          {PLANS.map((p) => (
            <option key={p || "all"} value={p} className="bg-ink-2">{p || "All plans"}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as AccountStatus | "")}
          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm capitalize text-white outline-none focus:border-brand-green"
        >
          {STATUSES.map((s) => (
            <option key={s || "all"} value={s} className="bg-ink-2">{s || "All statuses"}</option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}
      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-brand-green/25 bg-brand-green/10 px-4 py-3 text-sm text-brand-green">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-xs font-bold underline">dismiss</button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading users…</div>
        ) : users.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No users match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Last login</th>
                  <th className="px-4 py-3 font-semibold">Last active</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => (
                  <tr key={u._id} className="transition hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <p className="font-bold text-white">{u.companyName || u.name || "—"}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.plan}
                        onChange={(e) => void patch(u, { plan: e.target.value as Plan })}
                        className={`rounded-lg border bg-transparent px-2 py-1 text-[11px] font-bold capitalize outline-none ${planBadge(u.plan)}`}
                      >
                        {(["free", "trial", "pro", "enterprise"] as Plan[]).map((p) => (
                          <option key={p} value={p} className="bg-ink-2 text-white">{p}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{relativeTime(u.lastLoginAt)}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{relativeTime(u.lastActiveAt)}</td>
                    <td className="px-4 py-3">
                      {u.accountStatus === "suspended" ? (
                        <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-300">Suspended</span>
                      ) : (
                        <span className="rounded-full border border-brand-green/25 bg-brand-green/10 px-2 py-0.5 text-[10px] font-bold text-brand-green">Active</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {u.accountStatus === "suspended" ? (
                          <button onClick={() => void patch(u, { accountStatus: "active" })} title="Reactivate" className="rounded-lg p-2 text-slate-400 hover:bg-brand-green/10 hover:text-brand-green">
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        ) : (
                          <button onClick={() => void patch(u, { accountStatus: "suspended" })} title="Suspend" className="rounded-lg p-2 text-slate-400 hover:bg-amber-500/10 hover:text-amber-400">
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                        <button onClick={() => void resetPw(u)} title="Reset password" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <button onClick={() => void remove(u)} title="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400">
                          <Trash2 className="h-4 w-4" />
                        </button>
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
