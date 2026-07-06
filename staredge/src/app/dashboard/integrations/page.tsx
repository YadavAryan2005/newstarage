"use client";

import { useCallback, useEffect, useState } from "react";
import {
  listIntegrations,
  getIntegrationAnalytics,
  connectIntegration,
  disconnectIntegration,
  regenerateToken,
  simulateLead,
  ingestUrl,
  PROVIDER_CATALOG,
  INTEGRATION_CATEGORIES,
  type Integration,
  type IntegrationAnalytics,
  type ProviderDef,
  type IntegrationCategory,
} from "@/lib/integrationsApi";
import { formatCurrency } from "@/lib/dashboardApi";
import {
  ZapIcon,
  UsersIcon,
  MailIcon,
  GridIcon,
  BuildingIcon,
  CheckCircleIcon,
  LoaderIcon,
  RefreshIcon,
  PlusIcon,
  ActivityIcon,
  TrendingUpIcon,
  ShareIcon,
} from "@/components/dashboard/icons";

const CATEGORY_ICON: Record<IntegrationCategory, typeof ZapIcon> = {
  "Digital Advertising": ZapIcon,
  "CRM & Marketing": UsersIcon,
  Communication: MailIcon,
  "Website & Landing Pages": GridIcon,
  "Marketplace & Other": BuildingIcon,
};

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [analytics, setAnalytics] = useState<IntegrationAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // provider/id currently mutating
  const [copied, setCopied] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ints, a] = await Promise.all([listIntegrations(), getIntegrationAnalytics()]);
      setIntegrations(ints);
      setAnalytics(a);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Is the backend running on port 5001?`
          : "Failed to load integrations"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const byProvider = new Map(integrations.map((i) => [i.provider, i]));

  const connect = async (p: ProviderDef) => {
    setBusy(p.provider);
    setError(null);
    try {
      await connectIntegration(p);
      await load();
      setNotice(`${p.displayName} connected. Copy its webhook URL to start receiving leads.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect");
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async (i: Integration) => {
    if (!confirm(`Disconnect ${i.displayName}? Incoming leads via its webhook will be rejected.`)) return;
    setBusy(i._id);
    try {
      await disconnectIntegration(i._id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect");
    } finally {
      setBusy(null);
    }
  };

  const regen = async (i: Integration) => {
    if (!confirm("Regenerate token? The old webhook URL will stop working immediately.")) return;
    setBusy(i._id);
    try {
      await regenerateToken(i._id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to regenerate token");
    } finally {
      setBusy(null);
    }
  };

  const test = async (i: Integration) => {
    setBusy(i._id);
    setNotice(null);
    try {
      const res = await simulateLead(i._id);
      await load();
      setNotice(res.duplicate ? "Test lead was a duplicate (dedup works!)." : "Test lead captured and added to your pipeline.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send test lead");
    } finally {
      setBusy(null);
    }
  };

  const copy = async (i: Integration) => {
    try {
      await navigator.clipboard.writeText(ingestUrl(i.webhookToken));
      setCopied(i._id);
      setTimeout(() => setCopied((c) => (c === i._id ? null : c)), 2000);
    } catch {
      setNotice(ingestUrl(i.webhookToken));
    }
  };

  const connectedCount = integrations.filter((i) => i.status === "connected").length;
  const totalCaptured = integrations.reduce((s, i) => s + (i.leadCount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
          <ShareIcon className="h-6 w-6 text-brand-green" /> Lead Source Integrations
        </h1>
        <p className="text-sm text-muted">
          Connect ad platforms, CRMs, marketplaces and website forms so every lead lands in one
          pipeline. Each connection gets a secure webhook URL — point any platform or Zapier/n8n at
          it and leads sync automatically with full attribution &amp; duplicate detection.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Connected sources" value={String(connectedCount)} Icon={CheckCircleIcon} tint="text-brand-green bg-brand-green/10" />
        <StatCard label="Available sources" value={String(PROVIDER_CATALOG.length)} Icon={GridIcon} tint="text-brand-blue bg-brand-blue/10" />
        <StatCard label="Leads captured" value={String(totalCaptured)} Icon={ActivityIcon} tint="text-violet-600 bg-violet-50" />
        <StatCard label="Platforms w/ ROI" value={String(analytics?.byPlatform.length ?? 0)} Icon={TrendingUpIcon} tint="text-emerald-600 bg-emerald-50" />
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-green/25 bg-brand-green/5 px-4 py-3 text-sm text-ink">
          <span className="break-all">{notice}</span>
          <button onClick={() => setNotice(null)} className="shrink-0 text-xs font-bold text-muted hover:text-ink">Dismiss</button>
        </div>
      )}
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <LoaderIcon className="h-7 w-7 text-brand-green" />
        </div>
      ) : (
        <>
          {/* Provider catalog grouped by category */}
          {INTEGRATION_CATEGORIES.map((cat) => {
            const CatIcon = CATEGORY_ICON[cat];
            const providers = PROVIDER_CATALOG.filter((p) => p.category === cat);
            return (
              <section key={cat} className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-muted">
                  <CatIcon className="h-4 w-4 text-brand-green" /> {cat}
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {providers.map((p) => {
                    const conn = byProvider.get(p.provider);
                    const isConnected = conn?.status === "connected";
                    const b = busy === p.provider || (conn && busy === conn._id);
                    return (
                      <div
                        key={p.provider}
                        className={`flex flex-col rounded-2xl border bg-white p-4 shadow-sm transition ${
                          isConnected ? "border-brand-green/30" : "border-slate-100"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-ink">{p.displayName}</p>
                            <p className="text-xs text-muted">{p.hint}</p>
                          </div>
                          {isConnected ? (
                            <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand-green/10 px-2 py-0.5 text-[10px] font-bold text-brand-green">
                              <CheckCircleIcon className="h-3 w-3" /> Connected
                            </span>
                          ) : (
                            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                              Not connected
                            </span>
                          )}
                        </div>

                        {isConnected && conn ? (
                          <div className="mt-3 space-y-2">
                            <div className="rounded-lg bg-slate-50 p-2">
                              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">Webhook URL</p>
                              <div className="flex items-center gap-2">
                                <code className="min-w-0 flex-1 truncate text-[11px] text-slate-600">{ingestUrl(conn.webhookToken)}</code>
                                <button onClick={() => void copy(conn)} className="shrink-0 rounded-md border border-slate-200 px-2 py-1 text-[10px] font-bold text-muted hover:text-ink">
                                  {copied === conn._id ? "Copied" : "Copy"}
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-muted">
                              <span>{conn.leadCount} leads captured</span>
                              {conn.lastLeadAt && <span>last {new Date(conn.lastLeadAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              <button disabled={b} onClick={() => void test(conn)} className="flex items-center gap-1 rounded-lg bg-ink px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-60">
                                {b ? <LoaderIcon className="h-3 w-3" /> : <PlusIcon className="h-3 w-3" />} Test lead
                              </button>
                              <button disabled={b} onClick={() => void regen(conn)} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-muted hover:text-ink disabled:opacity-60">
                                <RefreshIcon className="h-3 w-3" /> New token
                              </button>
                              <button disabled={b} onClick={() => void disconnect(conn)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60">
                                Disconnect
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            disabled={b}
                            onClick={() => void connect(p)}
                            className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-brand-gradient px-3 py-2 text-sm font-bold text-white transition hover:brightness-105 disabled:opacity-60"
                          >
                            {b ? <LoaderIcon className="h-4 w-4" /> : <PlusIcon className="h-4 w-4" />} Connect
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Analytics */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <AnalyticsTable
              title="Leads by platform"
              rows={(analytics?.byPlatform ?? []).map((r) => ({ name: r.platform, ...r }))}
            />
            <AnalyticsTable
              title="Campaign performance"
              rows={(analytics?.byCampaign ?? []).map((r) => ({ name: r.campaign, ...r }))}
            />
          </section>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, Icon, tint }: { label: string; value: string; Icon: typeof ZapIcon; tint: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className={`mb-2 inline-flex rounded-lg p-1.5 ${tint}`}>
        <Icon className="h-4 w-4" />
      </div>
      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="text-lg font-extrabold text-ink">{value}</p>
    </div>
  );
}

type Row = {
  name: string;
  leads: number;
  conversions: number;
  conversionRate: number;
  costPerLead: number;
  revenue: number;
  roi: number;
};

function AnalyticsTable({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <h3 className="mb-4 font-bold text-ink">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">No attributed leads yet. Connect a source and send a test lead.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] text-left text-sm">
            <thead className="bg-slate-50 text-muted">
              <tr>
                <th className="px-3 py-2.5 font-semibold">{title.includes("Campaign") ? "Campaign" : "Platform"}</th>
                <th className="px-3 py-2.5 font-semibold">Leads</th>
                <th className="px-3 py-2.5 font-semibold">Conv.</th>
                <th className="px-3 py-2.5 font-semibold">CPL</th>
                <th className="px-3 py-2.5 font-semibold">Revenue</th>
                <th className="px-3 py-2.5 font-semibold">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.name}>
                  <td className="px-3 py-2.5 font-bold text-ink">{r.name}</td>
                  <td className="px-3 py-2.5">{r.leads}</td>
                  <td className="px-3 py-2.5">
                    {r.conversions} <span className="text-xs text-slate-400">({r.conversionRate}%)</span>
                  </td>
                  <td className="px-3 py-2.5">{r.costPerLead > 0 ? formatCurrency(r.costPerLead) : "—"}</td>
                  <td className="px-3 py-2.5 font-semibold text-brand-green">{formatCurrency(r.revenue)}</td>
                  <td className={`px-3 py-2.5 font-bold ${r.roi >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {r.costPerLead > 0 || r.roi !== 0 ? `${r.roi}%` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
