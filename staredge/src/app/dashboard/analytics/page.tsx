"use client";

import { useEffect, useState } from "react";
import { listProjects, type Project } from "@/lib/dashboardApi";
import AnalyticsView from "@/components/dashboard/AnalyticsView";
import { BarChartIcon, LoaderIcon } from "@/components/dashboard/icons";

export default function AnalyticsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setProjects(await listProjects());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load analytics");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white px-5 py-4 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink">
          <BarChartIcon className="h-6 w-6 text-brand-green" />
          Analytics
        </h1>
        <p className="mt-1 text-sm text-muted">Pipeline value, stage distribution and execution progress.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 text-slate-400">
          <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
          <p className="text-sm font-semibold">Loading analytics...</p>
        </div>
      ) : (
        <AnalyticsView projects={projects} />
      )}
    </div>
  );
}
