"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Copy, Send, MailCheck, MailOpen, MousePointerClick, AlertOctagon, UserMinus, ShieldAlert } from "lucide-react";
import { adminApi, relativeTime, type Campaign } from "@/lib/adminApi";
import CampaignBuilder from "@/components/admin/CampaignBuilder";
import { KpiCard, Panel } from "@/components/admin/Charts";

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params.id) return;
    let stop = false;
    const fetchOne = () =>
      adminApi
        .campaign(params.id)
        .then((c) => {
          if (!stop) setCampaign(c);
        })
        .catch((err) => !stop && setError(err instanceof Error ? err.message : "Failed to load campaign"))
        .finally(() => !stop && setLoading(false));
    void fetchOne();
    // While sending, poll so counts update live.
    const iv = setInterval(() => {
      if (campaign?.status === "sending") void fetchOne();
    }, 5000);
    return () => {
      stop = true;
      clearInterval(iv);
    };
  }, [params.id, campaign?.status]);

  if (loading)
    return (
      <div className="flex h-full items-center justify-center py-24 text-slate-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-green border-t-transparent" />
      </div>
    );
  if (error || !campaign)
    return <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error || "Not found"}</div>;

  // Draft / scheduled → editable in the builder. Sending / sent → analytics.
  if (campaign.status === "draft" || campaign.status === "scheduled") {
    return (
      <div className="space-y-4">
        <Link href="/admin/campaigns" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> All campaigns
        </Link>
        <CampaignBuilder campaign={campaign} />
      </div>
    );
  }

  const s = campaign.stats;
  const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "0%");
  const duplicate = async () => {
    const copy = await adminApi.duplicateCampaign(campaign._id);
    router.push(`/admin/campaigns/${copy._id}`);
  };

  return (
    <div className="space-y-5">
      <Link href="/admin/campaigns" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-white">
        <ArrowLeft className="h-4 w-4" /> All campaigns
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-white">{campaign.name}</h1>
            {campaign.status === "sending" ? (
              <span className="flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-bold text-cyan-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" /> Sending
              </span>
            ) : (
              <span className="rounded-full border border-brand-green/25 bg-brand-green/10 px-2 py-0.5 text-[11px] font-bold text-brand-green">Sent</span>
            )}
          </div>
          <p className="text-sm text-slate-400">
            {campaign.type} · {campaign.subject}
            {campaign.sentAt ? ` · sent ${relativeTime(campaign.sentAt)}` : ""}
          </p>
        </div>
        <button
          onClick={() => void duplicate()}
          className="flex items-center gap-1.5 self-start rounded-xl border border-white/10 px-3.5 py-2 text-sm font-bold text-slate-200 hover:border-white/30"
        >
          <Copy className="h-4 w-4" /> Duplicate
        </button>
      </div>

      {campaign.lastError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{campaign.lastError}</div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
        <KpiCard label="Recipients" value={s.recipients.toLocaleString("en-IN")} icon={<Send className="h-4 w-4" />} accent="text-brand-blue" />
        <KpiCard label="Delivered" value={s.delivered.toLocaleString("en-IN")} hint={pct(s.delivered, s.sent)} icon={<MailCheck className="h-4 w-4" />} accent="text-brand-green" />
        <KpiCard label="Opened" value={s.opened.toLocaleString("en-IN")} hint={pct(s.opened, s.sent)} icon={<MailOpen className="h-4 w-4" />} accent="text-emerald-400" />
        <KpiCard label="Clicked" value={s.clicked.toLocaleString("en-IN")} hint={pct(s.clicked, s.sent)} icon={<MousePointerClick className="h-4 w-4" />} accent="text-cyan-400" />
        <KpiCard label="Bounced" value={s.bounced.toLocaleString("en-IN")} hint={pct(s.bounced, s.sent)} icon={<AlertOctagon className="h-4 w-4" />} accent="text-amber-400" />
        <KpiCard label="Unsubscribed" value={s.unsubscribed.toLocaleString("en-IN")} icon={<UserMinus className="h-4 w-4" />} accent="text-orange-400" />
        <KpiCard label="Spam Reports" value={s.spam.toLocaleString("en-IN")} icon={<ShieldAlert className="h-4 w-4" />} accent="text-rose-400" />
        <KpiCard label="Failed" value={s.failed.toLocaleString("en-IN")} icon={<AlertOctagon className="h-4 w-4" />} accent="text-rose-400" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Panel title="Email preview">
            <div className="overflow-hidden rounded-xl bg-slate-100">
              <iframe
                title="Sent email"
                srcDoc={(campaign.htmlContent || "")
                  .replaceAll("{{company}}", "Acme Solar")
                  .replaceAll("{{year}}", String(new Date().getFullYear()))
                  .replaceAll("{{unsubscribe}}", "#")}
                className="h-[460px] w-full"
              />
            </div>
          </Panel>
        </div>
        <div className="space-y-5">
          <Panel title="Engagement">
            <div className="space-y-3">
              {[
                { label: "Open rate", value: pct(s.opened, s.sent) },
                { label: "Click rate", value: pct(s.clicked, s.sent) },
                { label: "Bounce rate", value: pct(s.bounced, s.sent) },
                { label: "Unsub rate", value: pct(s.unsubscribed, s.sent) },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between text-sm">
                  <span className="text-slate-300">{r.label}</span>
                  <span className="font-bold text-white">{r.value}</span>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Note on tracking">
            <p className="text-xs leading-relaxed text-slate-400">
              Sent &amp; delivered counts are recorded at send time. Opens, clicks, bounces and unsubscribes populate as
              Brevo posts events to the webhook. Configure it in Brevo → Transactional → Settings → Webhook, pointing to
              <span className="font-mono text-slate-300"> /api/email/brevo-webhook</span>.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
