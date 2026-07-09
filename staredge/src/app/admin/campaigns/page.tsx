"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Mail, Copy, Trash2, Send, Clock, FileEdit, AlertTriangle, CheckCircle2 } from "lucide-react";
import { adminApi, relativeTime, type Campaign, type CampaignStatus, type EmailStatus } from "@/lib/adminApi";

function statusBadge(s: CampaignStatus): { cls: string; label: string } {
  switch (s) {
    case "sent":
      return { cls: "border-brand-green/25 bg-brand-green/10 text-brand-green", label: "Sent" };
    case "sending":
      return { cls: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300", label: "Sending" };
    case "scheduled":
      return { cls: "border-amber-500/30 bg-amber-500/10 text-amber-300", label: "Scheduled" };
    case "failed":
      return { cls: "border-rose-500/30 bg-rose-500/10 text-rose-300", label: "Failed" };
    default:
      return { cls: "border-white/15 bg-white/5 text-slate-300", label: "Draft" };
  }
}

const rate = (num: number, den: number) => (den > 0 ? `${Math.round((num / den) * 100)}%` : "—");

export default function CampaignsPage() {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [c, s] = await Promise.all([adminApi.campaigns(), adminApi.emailStatus().catch(() => null)]);
      setCampaigns(c);
      setStatus(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const duplicate = async (c: Campaign) => {
    try {
      const copy = await adminApi.duplicateCampaign(c._id);
      router.push(`/admin/campaigns/${copy._id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duplicate failed");
    }
  };

  const remove = async (c: Campaign) => {
    if (!confirm(`Delete campaign "${c.name}"?`)) return;
    setCampaigns((prev) => prev.filter((x) => x._id !== c._id));
    try {
      await adminApi.deleteCampaign(c._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      void load();
    }
  };

  const totalSent = campaigns.reduce((s, c) => s + c.stats.sent, 0);
  const totalOpened = campaigns.reduce((s, c) => s + c.stats.opened, 0);
  const totalClicked = campaigns.reduce((s, c) => s + c.stats.clicked, 0);

  const summary = [
    { label: "Campaigns", value: String(campaigns.length) },
    { label: "Emails Sent", value: totalSent.toLocaleString("en-IN") },
    { label: "Avg Open Rate", value: rate(totalOpened, totalSent) },
    { label: "Avg Click Rate", value: rate(totalClicked, totalSent) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
            <Mail className="h-6 w-6 text-brand-green" /> Communication Center
          </h1>
          <p className="text-sm text-slate-400">Send product updates, newsletters and offers to your users via Brevo</p>
        </div>
        <Link
          href="/admin/campaigns/new"
          className="flex items-center gap-1.5 self-start rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-105"
        >
          <Plus className="h-4 w-4" /> New Campaign
        </Link>
      </div>

      {/* Brevo connection status */}
      {status && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            status.configured
              ? "border-brand-green/25 bg-brand-green/10 text-brand-green"
              : "border-amber-500/25 bg-amber-500/10 text-amber-300"
          }`}
        >
          {status.configured ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {status.configured ? (
            <span>
              Brevo connected{status.senderEmail ? ` · sending from ${status.senderEmail}` : ""}
              {status.account?.plan ? ` · ${status.account.plan}` : ""}
              {typeof status.account?.credits === "number" ? ` · ${status.account.credits} credits` : ""}
            </span>
          ) : (
            <span>Brevo isn&apos;t configured. Set BREVO_API_KEY and SENDER_EMAIL in the backend .env to send emails.</span>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summary.map((s) => (
          <div key={s.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{s.label}</p>
            <p className="mt-0.5 text-xl font-extrabold text-white">{s.value}</p>
          </div>
        ))}
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading campaigns…</div>
        ) : campaigns.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-green/10">
              <Mail className="h-7 w-7 text-brand-green" />
            </div>
            <h3 className="text-lg font-extrabold text-white">No campaigns yet</h3>
            <p className="mb-4 max-w-sm text-sm text-slate-400">Create your first email campaign to reach your users.</p>
            <Link href="/admin/campaigns/new" className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white">
              <Plus className="h-4 w-4" /> New Campaign
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Campaign</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Recipients</th>
                  <th className="px-4 py-3 font-semibold">Open</th>
                  <th className="px-4 py-3 font-semibold">Click</th>
                  <th className="px-4 py-3 font-semibold">When</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {campaigns.map((c) => {
                  const b = statusBadge(c.status);
                  return (
                    <tr key={c._id} className="transition hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <Link href={`/admin/campaigns/${c._id}`} className="font-bold text-white hover:text-brand-green">
                          {c.name}
                        </Link>
                        <p className="text-xs text-slate-500">{c.type}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${b.cls}`}>{b.label}</span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">
                        {c.stats.sent || c.stats.recipients || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-300">{rate(c.stats.opened, c.stats.sent)}</td>
                      <td className="px-4 py-3 text-slate-300">{rate(c.stats.clicked, c.stats.sent)}</td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {c.status === "scheduled" && c.scheduledAt ? (
                          <span className="flex items-center gap-1 text-amber-300">
                            <Clock className="h-3 w-3" /> {new Date(c.scheduledAt).toLocaleString("en-IN")}
                          </span>
                        ) : c.status === "sent" && c.sentAt ? (
                          <span className="flex items-center gap-1">
                            <Send className="h-3 w-3" /> {relativeTime(c.sentAt)}
                          </span>
                        ) : (
                          relativeTime(c.updatedAt)
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/admin/campaigns/${c._id}`} title="Open" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
                            <FileEdit className="h-4 w-4" />
                          </Link>
                          <button onClick={() => void duplicate(c)} title="Duplicate" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
                            <Copy className="h-4 w-4" />
                          </button>
                          <button onClick={() => void remove(c)} title="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
