"use client";

import { useEffect, useState } from "react";
import { adminApi, formatMoney, planBadge, relativeTime, type AdminOverview, type AdminUser } from "@/lib/adminApi";
import { Panel, DonutChart } from "@/components/admin/Charts";

const PLAN_PRICE = { free: 0, trial: 0, pro: 2999, enterprise: 9999 };

export default function AdminSubscriptionsPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [paid, setPaid] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [o, pro, ent] = await Promise.all([
          adminApi.overview("all"),
          adminApi.users({ plan: "pro" }),
          adminApi.users({ plan: "enterprise" }),
        ]);
        setOverview(o);
        setPaid([...pro, ...ent].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load subscriptions");
      }
    })();
  }, []);

  if (error) return <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>;
  if (!overview)
    return (
      <div className="flex h-full items-center justify-center py-24 text-slate-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-green border-t-transparent" />
      </div>
    );

  const cards = [
    { label: "MRR", value: formatMoney(overview.mrr), tint: "text-emerald-400" },
    { label: "ARR", value: formatMoney(overview.arr), tint: "text-brand-green" },
    { label: "Paid Subscribers", value: String(overview.paidUsers), tint: "text-brand-green" },
    { label: "Trial Users", value: String(overview.trialUsers), tint: "text-amber-400" },
    { label: "Free Users", value: String(overview.freeUsers), tint: "text-slate-300" },
  ];

  const planDonut = (Object.keys(overview.planCounts) as (keyof typeof overview.planCounts)[]).map((p) => ({
    label: `${p} (${formatMoney(PLAN_PRICE[p])}/mo)`,
    count: overview.planCounts[p],
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Subscriptions & Revenue</h1>
        <p className="text-sm text-slate-400">Recurring revenue derived from active plan tiers</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{c.label}</p>
            <p className={`mt-0.5 text-xl font-extrabold ${c.tint}`}>{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Plan Distribution">
          <DonutChart data={planDonut} />
        </Panel>
        <Panel title="Pricing" subtitle="Monthly plan tiers (₹)">
          <div className="space-y-2 text-sm">
            {(Object.keys(PLAN_PRICE) as (keyof typeof PLAN_PRICE)[]).map((p) => (
              <div key={p} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5">
                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold capitalize ${planBadge(p)}`}>{p}</span>
                <span className="font-bold text-white">{formatMoney(PLAN_PRICE[p])}/mo</span>
                <span className="text-slate-400">{overview.planCounts[p]} companies</span>
                <span className="font-semibold text-emerald-400">{formatMoney(PLAN_PRICE[p] * overview.planCounts[p])}/mo</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Paid Subscribers" subtitle={`${paid.length} companies on Pro / Enterprise`}>
        {paid.length === 0 ? (
          <p className="text-sm text-slate-500">No paid subscribers yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="py-2 font-semibold">Company</th>
                  <th className="py-2 font-semibold">Plan</th>
                  <th className="py-2 font-semibold">Since</th>
                  <th className="py-2 font-semibold">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {paid.map((u) => (
                  <tr key={u._id}>
                    <td className="py-2.5">
                      <p className="font-semibold text-white">{u.companyName || u.name || "—"}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-2.5">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${planBadge(u.plan)}`}>{u.plan}</span>
                    </td>
                    <td className="py-2.5 text-xs text-slate-400">{relativeTime(u.createdAt)}</td>
                    <td className="py-2.5 text-xs text-slate-400">{relativeTime(u.lastActiveAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
