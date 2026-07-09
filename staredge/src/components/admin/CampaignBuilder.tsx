"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Send, Clock, TestTube2, Eye, Users, Sparkles, Loader2 } from "lucide-react";
import {
  adminApi,
  type Audience,
  type Campaign,
  type CampaignInput,
  type CampaignType,
  type EmailTemplate,
  type SegmentsData,
} from "@/lib/adminApi";

const FIELD =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-brand-green";
const LABEL = "mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-400";

const TYPES: CampaignType[] = [
  "Product Update",
  "New Feature Announcement",
  "Release Notes",
  "Newsletter",
  "Webinar Invitation",
  "Demo Invitation",
  "Maintenance Notification",
  "Promotional Offer",
  "Subscription Renewal Reminder",
  "Educational Content",
  "Customer Success Story",
];

// Fill sample values so the preview renders realistically.
function renderPreview(html: string): string {
  return (html || "")
    .replaceAll("{{company}}", "Acme Solar")
    .replaceAll("{{name}}", "Acme Solar")
    .replaceAll("{{email}}", "owner@acmesolar.in")
    .replaceAll("{{year}}", String(new Date().getFullYear()))
    .replaceAll("{{feature}}", "Advanced Layout Studio")
    .replaceAll("{{unsubscribe}}", "#");
}

export default function CampaignBuilder({ campaign }: { campaign?: Campaign }) {
  const router = useRouter();
  const [id, setId] = useState<string | null>(campaign?._id || null);

  const [form, setForm] = useState<Required<Pick<Campaign, "name" | "type" | "subject" | "previewText" | "htmlContent" | "senderName">>>({
    name: campaign?.name || "",
    type: campaign?.type || "Newsletter",
    subject: campaign?.subject || "",
    previewText: campaign?.previewText || "",
    htmlContent: campaign?.htmlContent || "",
    senderName: campaign?.senderName || "Staredge One",
  });
  const [audience, setAudience] = useState<Audience>(
    campaign?.audience || { segment: "all", plan: "", state: "", city: "", activity: "", minProjects: 0, registeredWithinDays: 0 }
  );

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [segments, setSegments] = useState<SegmentsData | null>(null);
  const [recipientInfo, setRecipientInfo] = useState<{ count: number; sample: { email: string; name: string }[] } | null>(null);

  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [testEmail, setTestEmail] = useState("");
  const [scheduleAt, setScheduleAt] = useState("");

  useEffect(() => {
    void adminApi.templates().then(setTemplates).catch(() => {});
    void adminApi.segments().then(setSegments).catch(() => {});
  }, []);

  // Debounced live recipient count whenever the audience changes.
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => {
      void adminApi
        .previewSegment(audience)
        .then(setRecipientInfo)
        .catch(() => setRecipientInfo(null));
    }, 400);
    return () => {
      if (previewTimer.current) clearTimeout(previewTimer.current);
    };
  }, [audience]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setAud = (patch: Partial<Audience>) => setAudience((a) => ({ ...a, ...patch }));

  const applyTemplate = (t: EmailTemplate) => {
    setForm((f) => ({ ...f, subject: t.subject, htmlContent: t.html, type: t.type, name: f.name || t.name }));
    setMsg({ kind: "ok", text: `Loaded "${t.name}" template` });
  };

  const payload = useCallback((): CampaignInput => ({ ...form, audience }), [form, audience]);

  // Persist (create or update) and return the id, so test/send can chain off it.
  const save = useCallback(
    async (silent = false): Promise<string | null> => {
      if (!form.name.trim()) {
        setMsg({ kind: "err", text: "Give the campaign a name first." });
        return null;
      }
      setBusy("save");
      try {
        if (id) {
          await adminApi.updateCampaign(id, payload());
          if (!silent) setMsg({ kind: "ok", text: "Draft saved" });
          return id;
        }
        const created = await adminApi.createCampaign(payload());
        setId(created._id);
        window.history.replaceState(null, "", `/admin/campaigns/${created._id}`);
        if (!silent) setMsg({ kind: "ok", text: "Draft saved" });
        return created._id;
      } catch (err) {
        setMsg({ kind: "err", text: err instanceof Error ? err.message : "Save failed" });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [id, form.name, payload]
  );

  const sendTest = async () => {
    if (!testEmail.trim()) return setMsg({ kind: "err", text: "Enter a test email address." });
    const savedId = await save(true);
    if (!savedId) return;
    setBusy("test");
    try {
      const r = await adminApi.sendTest(savedId, testEmail.trim());
      setMsg({ kind: "ok", text: r.message });
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Test failed" });
    } finally {
      setBusy(null);
    }
  };

  const schedule = async () => {
    if (!scheduleAt) return setMsg({ kind: "err", text: "Pick a date & time to schedule." });
    const savedId = await save(true);
    if (!savedId) return;
    setBusy("schedule");
    try {
      const r = await adminApi.sendCampaign(savedId, { mode: "schedule", scheduledAt: new Date(scheduleAt).toISOString() });
      setMsg({ kind: "ok", text: r.message });
      router.push("/admin/campaigns");
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Schedule failed" });
    } finally {
      setBusy(null);
    }
  };

  const sendNow = async () => {
    const savedId = await save(true);
    if (!savedId) return;
    if (!confirm(`Send "${form.name}" to ${recipientInfo?.count ?? "the selected"} recipients now?`)) return;
    setBusy("send");
    try {
      const r = await adminApi.sendCampaign(savedId, { mode: "now" });
      setMsg({ kind: "ok", text: r.message });
      router.push("/admin/campaigns");
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Send failed" });
    } finally {
      setBusy(null);
    }
  };

  const previewHtml = useMemo(() => renderPreview(form.htmlContent), [form.htmlContent]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">{id ? "Edit Campaign" : "New Campaign"}</h1>
          <p className="text-sm text-slate-400">Compose, target an audience, preview, then send or schedule</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void save()}
            disabled={busy !== null}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-sm font-bold text-slate-200 transition hover:border-white/30 disabled:opacity-50"
          >
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save draft
          </button>
          <button
            onClick={() => void sendNow()}
            disabled={busy !== null}
            className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white transition hover:brightness-105 disabled:opacity-50"
          >
            {busy === "send" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send now
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            msg.kind === "ok"
              ? "border-brand-green/25 bg-brand-green/10 text-brand-green"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left: compose */}
        <div className="space-y-5 lg:col-span-2">
          {/* Templates */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-white">
              <Sparkles className="h-4 w-4 text-brand-green" /> Start from a template
            </h3>
            <div className="flex flex-wrap gap-2">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => applyTemplate(t)}
                  className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-brand-green/40 hover:text-white"
                >
                  {t.name}
                </button>
              ))}
              {templates.length === 0 && <p className="text-sm text-slate-500">Loading templates…</p>}
            </div>
          </div>

          {/* Content */}
          <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL}>Campaign name</label>
                <input className={FIELD} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. October product update" />
              </div>
              <div>
                <label className={LABEL}>Type</label>
                <select className={FIELD} value={form.type} onChange={(e) => set("type", e.target.value as CampaignType)}>
                  {TYPES.map((t) => (
                    <option key={t} value={t} className="bg-ink-2">{t}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={LABEL}>Subject line</label>
              <input className={FIELD} value={form.subject} onChange={(e) => set("subject", e.target.value)} placeholder="What lands in the inbox" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL}>Preview text</label>
                <input className={FIELD} value={form.previewText} onChange={(e) => set("previewText", e.target.value)} placeholder="Short teaser (optional)" />
              </div>
              <div>
                <label className={LABEL}>Sender name</label>
                <input className={FIELD} value={form.senderName} onChange={(e) => set("senderName", e.target.value)} />
              </div>
            </div>
            <div>
              <label className={LABEL}>
                Email content (HTML) · tokens: {"{{company}} {{year}} {{unsubscribe}}"}
              </label>
              <textarea
                className={`${FIELD} min-h-[220px] font-mono text-xs leading-relaxed`}
                value={form.htmlContent}
                onChange={(e) => set("htmlContent", e.target.value)}
                placeholder="<h2>Hello {{company}}</h2><p>…</p>"
              />
            </div>
          </div>

          {/* Preview */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-white">
              <Eye className="h-4 w-4 text-brand-green" /> Live preview
            </h3>
            <div className="overflow-hidden rounded-xl bg-slate-100">
              <iframe title="Email preview" srcDoc={previewHtml || "<p style='padding:24px;font-family:sans-serif;color:#64748b'>Nothing to preview yet.</p>"} className="h-[420px] w-full" />
            </div>
          </div>
        </div>

        {/* Right: audience + actions */}
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-white">
              <Users className="h-4 w-4 text-brand-green" /> Audience
            </h3>

            <label className={LABEL}>Segment</label>
            <select className={FIELD} value={audience.segment} onChange={(e) => setAud({ segment: e.target.value })}>
              {(segments?.segments || [{ key: "all", label: "All Users", count: 0 }]).map((s) => (
                <option key={s.key} value={s.key} className="bg-ink-2">
                  {s.label} ({s.count})
                </option>
              ))}
            </select>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>State</label>
                <select className={FIELD} value={audience.state} onChange={(e) => setAud({ state: e.target.value })}>
                  <option value="" className="bg-ink-2">Any</option>
                  {(segments?.states || []).map((s) => (
                    <option key={s} value={s} className="bg-ink-2">{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL}>City</label>
                <select className={FIELD} value={audience.city} onChange={(e) => setAud({ city: e.target.value })}>
                  <option value="" className="bg-ink-2">Any</option>
                  {(segments?.cities || []).map((c) => (
                    <option key={c} value={c} className="bg-ink-2">{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL}>Activity</label>
                <select className={FIELD} value={audience.activity} onChange={(e) => setAud({ activity: e.target.value })}>
                  <option value="" className="bg-ink-2">Any</option>
                  <option value="active" className="bg-ink-2">Active (30d)</option>
                  <option value="inactive" className="bg-ink-2">Inactive</option>
                </select>
              </div>
              <div>
                <label className={LABEL}>Min projects</label>
                <input
                  type="number"
                  min={0}
                  className={FIELD}
                  value={audience.minProjects || 0}
                  onChange={(e) => setAud({ minProjects: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-brand-green/20 bg-brand-green/5 p-3 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Reaches</p>
              <p className="text-2xl font-extrabold text-brand-green">
                {recipientInfo ? recipientInfo.count.toLocaleString("en-IN") : "…"}
              </p>
              <p className="text-[11px] text-slate-500">recipients</p>
              {recipientInfo && recipientInfo.sample.length > 0 && (
                <p className="mt-1 line-clamp-1 text-[10px] text-slate-500">
                  e.g. {recipientInfo.sample.map((s) => s.name).slice(0, 3).join(", ")}
                </p>
              )}
            </div>
          </div>

          {/* Test send */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-white">
              <TestTube2 className="h-4 w-4 text-brand-green" /> Send a test
            </h3>
            <div className="flex gap-2">
              <input className={FIELD} type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="you@example.com" />
              <button
                onClick={() => void sendTest()}
                disabled={busy !== null}
                className="shrink-0 rounded-xl border border-white/10 px-3 py-2 text-sm font-bold text-slate-200 transition hover:border-white/30 disabled:opacity-50"
              >
                {busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send"}
              </button>
            </div>
          </div>

          {/* Schedule */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-white">
              <Clock className="h-4 w-4 text-brand-green" /> Schedule
            </h3>
            <input className={FIELD} type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
            <button
              onClick={() => void schedule()}
              disabled={busy !== null}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
            >
              {busy === "schedule" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />} Schedule campaign
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
