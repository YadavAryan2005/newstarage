"use client";

import { useEffect, useState } from "react";
import { adminApi, formatCompact, type AdminAnalytics } from "@/lib/adminApi";
import { Panel, BarChart, LineChart, DonutChart, RankedBars, Funnel } from "@/components/admin/Charts";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setData(await adminApi.analytics());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load analytics");
      }
    })();
  }, []);

  if (error) return <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>;
  if (!data)
    return (
      <div className="flex h-full items-center justify-center py-24 text-slate-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-green border-t-transparent" />
      </div>
    );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Platform Analytics</h1>
        <p className="text-sm text-slate-400">Growth, product usage and conversion across every tenant</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Company Registrations" subtitle="New companies, last 6 months">
          <LineChart data={data.registrations} />
        </Panel>
        <Panel title="Leads Created" subtitle="Last 6 months">
          <LineChart data={data.leadsSeries} />
        </Panel>
        <Panel title="Proposals Generated" subtitle="Last 6 months">
          <BarChart data={data.proposalsSeries} format={formatCompact} />
        </Panel>
        <Panel title="Projects Created" subtitle="Last 6 months">
          <BarChart data={data.projectsSeries} format={formatCompact} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel title="Lead Sources">
          <RankedBars data={data.leadSources} />
        </Panel>
        <Panel title="Lead Status Split">
          <DonutChart data={data.leadStatuses.slice(0, 8)} />
        </Panel>
        <Panel title="Design Scale" subtitle="Residential vs Commercial vs Industrial">
          <DonutChart data={data.designScale.slice(0, 8)} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Projects by Stage">
          <RankedBars data={data.projectStages} />
        </Panel>
        <Panel title="Acquisition Funnel" subtitle="Lead → paid customer">
          <Funnel stages={data.funnel} />
        </Panel>
      </div>
    </div>
  );
}
