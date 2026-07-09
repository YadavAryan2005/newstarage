"use client";

import { useEffect, useState } from "react";
import { Sparkles, Send, Loader2, Lightbulb, Activity, HeartPulse } from "lucide-react";
import {
  adminApi,
  relativeTime,
  type FeatureUsage,
  type CustomerSuccess,
  type Insight,
  type AssistantAnswer,
} from "@/lib/adminApi";
import { Panel } from "@/components/admin/Charts";

const SUGGESTIONS = [
  "How much revenue this month?",
  "How many proposals were generated today?",
  "Which companies haven't logged in for 30 days?",
  "Which state has the most active users?",
  "How many companies are on trial?",
];

const toneCls: Record<Insight["tone"], string> = {
  success: "border-brand-green/25 bg-brand-green/5",
  warning: "border-amber-500/25 bg-amber-500/5",
  info: "border-white/10 bg-white/[0.03]",
};

const bandCls: Record<string, string> = {
  healthy: "text-brand-green",
  "at-risk": "text-amber-400",
  critical: "text-rose-400",
};

export default function InsightsPage() {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [usage, setUsage] = useState<FeatureUsage[]>([]);
  const [success, setSuccess] = useState<CustomerSuccess | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [i, u, s] = await Promise.all([adminApi.insights(), adminApi.featureUsage(), adminApi.customerSuccess()]);
        setInsights(i);
        setUsage(u);
        setSuccess(s);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load insights");
      }
    })();
  }, []);

  const ask = async (q?: string) => {
    const query = (q ?? question).trim();
    if (!query) return;
    setQuestion(query);
    setAsking(true);
    setAnswer(null);
    try {
      setAnswer(await adminApi.assistant(query));
    } catch (err) {
      setAnswer({ question: query, answer: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
          <Sparkles className="h-6 w-6 text-brand-green" /> Business Intelligence
        </h1>
        <p className="text-sm text-slate-400">Ask questions, spot opportunities, and track feature adoption & customer health</p>
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}

      {/* AI Admin Assistant */}
      <div className="rounded-2xl border border-brand-green/20 bg-gradient-to-br from-white/[0.04] to-transparent p-5">
        <h3 className="mb-3 flex items-center gap-2 font-bold text-white">
          <Sparkles className="h-4 w-4 text-brand-green" /> AI Admin Assistant
        </h3>
        <div className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void ask()}
            placeholder="Ask about revenue, proposals, inactive users, top states…"
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-brand-green"
          />
          <button
            onClick={() => void ask()}
            disabled={asking}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Ask
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => void ask(s)}
              className="rounded-full border border-white/10 px-3 py-1 text-xs font-medium text-slate-400 transition hover:border-brand-green/40 hover:text-white"
            >
              {s}
            </button>
          ))}
        </div>
        {answer && (
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-sm font-semibold text-white">{answer.answer}</p>
            {answer.rows && answer.rows.length > 0 && (
              <ul className="mt-3 divide-y divide-white/5">
                {answer.rows.map((r, i) => (
                  <li key={i} className="flex items-center justify-between py-1.5 text-sm">
                    <span className="text-slate-300">{r.label}</span>
                    <span className="font-semibold text-slate-400">{r.value}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Business Insights */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 font-bold text-white">
          <Lightbulb className="h-4 w-4 text-brand-green" /> Actionable Insights
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {insights.map((c) => (
            <div key={c.id} className={`rounded-2xl border p-4 ${toneCls[c.tone]}`}>
              <p className="text-sm font-bold text-white">{c.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{c.detail}</p>
              {c.action && (
                <span className="mt-2 inline-block rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-400">
                  {c.action}
                </span>
              )}
            </div>
          ))}
          {insights.length === 0 && <p className="text-sm text-slate-500">Gathering insights…</p>}
        </div>
      </div>

      {/* Feature usage + customer success */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Feature Usage Analytics" subtitle="Companies using each feature">
          <div className="space-y-3">
            {usage.map((f) => (
              <div key={f.key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-slate-200">
                    <Activity className="h-3 w-3 text-slate-500" /> {f.label}
                  </span>
                  <span className="text-slate-400">
                    <span className="font-bold text-white">{f.companies}</span> cos · {f.thisMonth} {f.unit} this month
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full bg-brand-gradient"
                    style={{ width: `${Math.min(100, (f.companies / Math.max(1, ...usage.map((x) => x.companies))) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Customer Success" subtitle="Account health & churn risk">
          {success ? (
            <>
              <div className="mb-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: "Avg score", value: success.summary.avgScore, cls: "text-white" },
                  { label: "Healthy", value: success.summary.healthy, cls: "text-brand-green" },
                  { label: "At risk", value: success.summary.atRisk, cls: "text-amber-400" },
                  { label: "Critical", value: success.summary.critical, cls: "text-rose-400" },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                    <p className={`text-lg font-extrabold ${s.cls}`}>{s.value}</p>
                    <p className="text-[10px] font-bold uppercase text-slate-500">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {success.atRisk.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-brand-green">
                    <HeartPulse className="h-4 w-4" /> All accounts are healthy.
                  </p>
                ) : (
                  success.atRisk.map((c) => (
                    <div key={c._id} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{c.company}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {c.reasons.join(" · ") || "low engagement"} · active {relativeTime(c.lastActiveAt)}
                        </p>
                      </div>
                      <span className={`ml-2 shrink-0 text-sm font-extrabold ${bandCls[c.band]}`}>{c.score}</span>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Loading health scores…</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
