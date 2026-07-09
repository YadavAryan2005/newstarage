"use client";

import type { ReactNode } from "react";

// Dependency-free, dark-themed chart primitives for the admin console. Match
// the app's visual language (brand-gradient accents) without pulling in a
// charting library — same approach as the tenant AnalyticsView.

const CARD = "rounded-2xl border border-white/10 bg-white/[0.03] p-5";

export function Panel({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={CARD}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  accent = "text-brand-green",
  live,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  accent?: string;
  live?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-white/20">
      <div className="mb-2 flex items-center justify-between">
        <div className={`inline-flex rounded-lg bg-white/5 p-1.5 ${accent}`}>{icon}</div>
        {live && (
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-brand-green">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-green" /> Live
          </span>
        )}
      </div>
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 text-xl font-extrabold text-white">{value}</p>
      {hint && <p className="mt-0.5 text-[10px] font-medium text-slate-500">{hint}</p>}
    </div>
  );
}

// Vertical bar chart from a [{ name, count }] (or value) series.
export function BarChart({
  data,
  metric = "count",
  format,
}: {
  data: { name: string; count: number; value: number }[];
  metric?: "count" | "value";
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d[metric]));
  return (
    <div className="flex h-48 items-end justify-between gap-2">
      {data.map((d) => (
        <div key={d.name} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex w-full flex-1 items-end">
            <div
              className="w-full rounded-t-md bg-brand-gradient transition-all"
              style={{ height: `${Math.max(3, (d[metric] / max) * 100)}%` }}
              title={format ? format(d[metric]) : String(d[metric])}
            />
          </div>
          <span className="text-[10px] font-semibold text-slate-400">{d.name}</span>
          <span className="text-[10px] text-slate-500">{format ? format(d[metric]) : d[metric]}</span>
        </div>
      ))}
    </div>
  );
}

// Smooth line/area chart (SVG) for a count series.
export function LineChart({ data }: { data: { name: string; count: number }[] }) {
  const w = 320;
  const h = 140;
  const pad = 8;
  const max = Math.max(1, ...data.map((d) => d.count));
  const step = data.length > 1 ? (w - pad * 2) / (data.length - 1) : 0;
  const pts = data.map((d, i) => {
    const x = pad + i * step;
    const y = h - pad - (d.count / max) * (h - pad * 2);
    return [x, y];
  });
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${pad + (data.length - 1) * step},${h - pad} L${pad},${h - pad} Z`;

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" preserveAspectRatio="none" style={{ height: 140 }}>
        <defs>
          <linearGradient id="adminArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22b85a" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#22b85a" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#adminArea)" />
        <path d={line} fill="none" stroke="#22b85a" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.5" fill="#22b85a" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between">
        {data.map((d) => (
          <span key={d.name} className="text-[10px] text-slate-500">{d.name}</span>
        ))}
      </div>
    </div>
  );
}

const DONUT_COLORS = ["#22b85a", "#1864c6", "#8b5cf6", "#f59e0b", "#06b6d4", "#ef4444", "#84cc16", "#ec4899"];

export function DonutChart({ data }: { data: { label: string; count: number }[] }) {
  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  // Precompute each segment's dash length + cumulative offset without mutating
  // during render (keeps the React compiler's immutability rule happy).
  const segments = data.map((d, i) => {
    const dash = (d.count / total) * c;
    const offset = data.slice(0, i).reduce((s, x) => s + (x.count / total) * c, 0);
    return { label: d.label, dash, offset };
  });

  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 140 140" className="h-32 w-32 shrink-0 -rotate-90">
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="16" />
        {segments.map((s, i) => (
          <circle
            key={s.label}
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
            strokeWidth="16"
            strokeDasharray={`${s.dash} ${c - s.dash}`}
            strokeDashoffset={-s.offset}
          />
        ))}
      </svg>
      <div className="min-w-0 flex-1 space-y-1.5">
        {data.map((d, i) => (
          <div key={d.label} className="flex items-center gap-2 text-xs">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }}
            />
            <span className="flex-1 truncate text-slate-300">{d.label}</span>
            <span className="font-bold text-white">{d.count}</span>
            <span className="w-10 text-right text-slate-500">{Math.round((d.count / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Ranked horizontal bars — for lead sources, top states, etc.
export function RankedBars({
  data,
  format,
}: {
  data: { label: string; count: number }[];
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  if (data.length === 0) return <p className="text-sm text-slate-500">No data yet.</p>;
  return (
    <div className="space-y-2.5">
      {data.map((d) => (
        <div key={d.label}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="truncate text-slate-300">{d.label}</span>
            <span className="font-bold text-white">{format ? format(d.count) : d.count}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
            <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${(d.count / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Acquisition funnel with per-stage conversion.
export function Funnel({ stages }: { stages: { stage: string; value: number }[] }) {
  const max = Math.max(1, ...stages.map((s) => s.value));
  return (
    <div className="space-y-2">
      {stages.map((s, i) => {
        const prev = i > 0 ? stages[i - 1].value : s.value;
        const conv = prev > 0 ? Math.round((s.value / prev) * 100) : 100;
        return (
          <div key={s.stage} className="flex items-center gap-3">
            <span className="w-28 shrink-0 text-xs font-semibold text-slate-300">{s.stage}</span>
            <div className="h-8 flex-1 overflow-hidden rounded-lg bg-white/5">
              <div
                className="flex h-full items-center rounded-lg bg-brand-gradient px-2.5 text-xs font-bold text-white transition-all"
                style={{ width: `${Math.max(8, (s.value / max) * 100)}%` }}
              >
                {s.value}
              </div>
            </div>
            {i > 0 && <span className="w-12 shrink-0 text-right text-[11px] font-semibold text-slate-400">{conv}%</span>}
          </div>
        );
      })}
    </div>
  );
}
