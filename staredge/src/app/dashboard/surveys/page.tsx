"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  listSurveys,
  getSurveyStats,
  surveyStatusColor,
  formatSurveyDate,
  type SiteSurvey,
  type SurveyStats,
  type SurveyStatus,
} from "@/lib/surveyApi";
import ScheduleSurveyModal from "@/components/dashboard/survey/ScheduleSurveyModal";
import {
  ClipboardIcon,
  CheckCircleIcon,
  CalendarIcon,
  ClockIcon,
  XIcon,
  UsersIcon,
  PlusIcon,
  LoaderIcon,
  MapPinIcon,
  ArrowRightIcon,
  TrendingUpIcon,
} from "@/components/dashboard/icons";

const FILTERS: { label: string; value: SurveyStatus | "All" }[] = [
  { label: "All", value: "All" },
  { label: "Scheduled", value: "Scheduled" },
  { label: "In Progress", value: "In Progress" },
  { label: "Completed", value: "Completed" },
  { label: "Skipped", value: "Skipped" },
  { label: "Cancelled", value: "Cancelled" },
];

export default function SurveyDashboardPage() {
  const router = useRouter();
  const [surveys, setSurveys] = useState<SiteSurvey[]>([]);
  const [stats, setStats] = useState<SurveyStats | null>(null);
  const [filter, setFilter] = useState<SurveyStatus | "All">("All");
  const [loading, setLoading] = useState(true);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [rows, s] = await Promise.all([
          listSurveys(filter === "All" ? undefined : { status: filter }),
          getSurveyStats(),
        ]);
        if (!active) return;
        setSurveys(rows);
        setStats(s);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [filter]);

  const cards = [
    { label: "Pending", value: stats?.pending ?? 0, Icon: ClipboardIcon, tint: "text-amber-600 bg-amber-50" },
    { label: "Completed", value: stats?.completed ?? 0, Icon: CheckCircleIcon, tint: "text-brand-green bg-brand-green/10" },
    { label: "Today", value: stats?.today ?? 0, Icon: CalendarIcon, tint: "text-brand-blue bg-brand-blue/10" },
    { label: "Upcoming", value: stats?.upcoming ?? 0, Icon: ClockIcon, tint: "text-indigo-600 bg-indigo-50" },
    { label: "Cancelled", value: stats?.cancelled ?? 0, Icon: XIcon, tint: "text-rose-600 bg-rose-50" },
    { label: "Engineers", value: stats?.engineers.length ?? 0, Icon: UsersIcon, tint: "text-slate-600 bg-slate-100" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Site Surveys</h1>
          <p className="text-sm text-muted">Schedule inspections, capture site data, and feed it into design.</p>
        </div>
        <button onClick={() => setScheduleOpen(true)} className="btn-primary self-start text-sm sm:self-auto">
          <PlusIcon className="h-4 w-4" /> Schedule Survey
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {cards.map(({ label, value, Icon, tint }) => (
          <div key={label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className={`mb-2 flex h-9 w-9 items-center justify-center rounded-lg ${tint}`}>
              <Icon className="h-5 w-5" />
            </div>
            <p className="text-2xl font-extrabold text-ink">{value}</p>
            <p className="text-xs font-semibold text-muted">{label}</p>
          </div>
        ))}
      </div>

      {/* Analytics */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-400">Avg Survey Time</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{stats?.avgSurveyTime ?? 0} min</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-400">Completion Rate</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-green">{stats?.completionRate ?? 0}%</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-slate-400">
            <TrendingUpIcon className="h-3.5 w-3.5" /> Engineer Performance
          </p>
          {stats && stats.byEngineer.length > 0 ? (
            <div className="space-y-1.5">
              {stats.byEngineer.slice(0, 3).map((e) => (
                <div key={e.engineer} className="flex items-center justify-between text-sm">
                  <span className="truncate font-semibold text-ink">{e.engineer}</span>
                  <span className="text-xs text-muted">{e.completed}/{e.assigned} done</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No data yet.</p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.value} onClick={() => setFilter(f.value)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              filter === f.value ? "bg-brand-gradient text-white" : "border border-slate-200 text-muted hover:bg-slate-50"
            }`}>
            {f.label}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <LoaderIcon className="h-7 w-7 text-brand-green" />
        </div>
      ) : surveys.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <p className="text-sm font-semibold text-muted">No surveys yet.</p>
          <button onClick={() => setScheduleOpen(true)} className="btn-primary mt-4 text-sm">
            <PlusIcon className="h-4 w-4" /> Schedule your first survey
          </button>
        </div>
      ) : (
        <div className="grid gap-3">
          {surveys.map((s) => (
            <Link key={s._id} href={`/dashboard/surveys/${s._id}`}
              className="group flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-brand-green/40 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-ink">{s.customer.name || "Unnamed customer"}</span>
                  <span className="font-mono text-[11px] text-slate-400">{s.code}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${surveyStatusColor(s.status)}`}>
                    {s.status}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1"><CalendarIcon className="h-3.5 w-3.5" /> {formatSurveyDate(s.scheduledDate)} {s.scheduledTime}</span>
                  {s.assignedEngineer && <span className="flex items-center gap-1"><UsersIcon className="h-3.5 w-3.5" /> {s.assignedEngineer}</span>}
                  {s.customer.address && <span className="flex items-center gap-1 truncate"><MapPinIcon className="h-3.5 w-3.5" /> {s.customer.address}</span>}
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-slate-400 group-hover:text-brand-green">
                Open <ArrowRightIcon className="h-3 w-3" />
              </span>
            </Link>
          ))}
        </div>
      )}

      <ScheduleSurveyModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onScheduled={(id) => router.push(`/dashboard/surveys/${id}`)}
      />
    </div>
  );
}
