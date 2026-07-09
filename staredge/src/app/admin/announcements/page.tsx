"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Plus, Trash2, Pin, Eye, EyeOff, Rocket } from "lucide-react";
import {
  adminApi,
  relativeTime,
  type Announcement,
  type AnnouncementInput,
  type Release,
} from "@/lib/adminApi";

const FIELD = "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-brand-green";
const LABEL = "mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-400";

const typeCls: Record<string, string> = {
  info: "border-brand-blue/30 bg-brand-blue/10 text-brand-blue",
  success: "border-brand-green/25 bg-brand-green/10 text-brand-green",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  release: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  maintenance: "border-rose-500/30 bg-rose-500/10 text-rose-300",
};

export default function AnnouncementsPage() {
  const [tab, setTab] = useState<"announcements" | "changelog">("announcements");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
          <Megaphone className="h-6 w-6 text-brand-green" /> Announcements & Releases
        </h1>
        <p className="text-sm text-slate-400">Broadcast to the tenant dashboard banner, notification bell, and “What’s new”</p>
      </div>

      <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
        {(["announcements", "changelog"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold capitalize transition ${
              tab === t ? "bg-brand-gradient text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            {t === "changelog" ? "Changelog" : "Announcements"}
          </button>
        ))}
      </div>

      {tab === "announcements" ? <AnnouncementsTab /> : <ChangelogTab />}
    </div>
  );
}

function AnnouncementsTab() {
  const empty: AnnouncementInput = {
    title: "",
    body: "",
    type: "info",
    audience: { segment: "all", state: "" },
    showBanner: true,
    showBell: true,
    active: true,
    pinned: false,
    ctaLabel: "",
    ctaHref: "",
  };
  const [items, setItems] = useState<Announcement[]>([]);
  const [form, setForm] = useState<AnnouncementInput>(empty);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await adminApi.announcements());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, []);
  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const set = <K extends keyof AnnouncementInput>(k: K, v: AnnouncementInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const create = async () => {
    if (!form.title?.trim()) return setError("Title is required");
    setSaving(true);
    setError(null);
    try {
      await adminApi.createAnnouncement(form);
      setForm(empty);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (a: Announcement, patch: Partial<Announcement>) => {
    setItems((prev) => prev.map((x) => (x._id === a._id ? { ...x, ...patch } : x)));
    try {
      await adminApi.updateAnnouncement(a._id, patch);
    } catch {
      void load();
    }
  };

  const remove = async (a: Announcement) => {
    if (!confirm(`Delete "${a.title}"?`)) return;
    setItems((prev) => prev.filter((x) => x._id !== a._id));
    try {
      await adminApi.deleteAnnouncement(a._id);
    } catch {
      void load();
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* Composer */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h3 className="mb-3 font-bold text-white">New announcement</h3>
        {error && <div className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</div>}
        <div className="space-y-3">
          <div>
            <label className={LABEL}>Title</label>
            <input className={FIELD} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="We launched BOQ v2" />
          </div>
          <div>
            <label className={LABEL}>Message</label>
            <textarea className={`${FIELD} min-h-[80px]`} value={form.body} onChange={(e) => set("body", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Type</label>
              <select className={FIELD} value={form.type} onChange={(e) => set("type", e.target.value as Announcement["type"])}>
                {["info", "success", "warning", "release", "maintenance"].map((t) => (
                  <option key={t} value={t} className="bg-ink-2 capitalize">{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL}>Audience</label>
              <select
                className={FIELD}
                value={form.audience?.segment}
                onChange={(e) => set("audience", { segment: e.target.value, state: form.audience?.state || "" })}
              >
                {["all", "free", "trial", "paid"].map((s) => (
                  <option key={s} value={s} className="bg-ink-2 capitalize">{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>CTA label</label>
              <input className={FIELD} value={form.ctaLabel} onChange={(e) => set("ctaLabel", e.target.value)} placeholder="Learn more" />
            </div>
            <div>
              <label className={LABEL}>CTA link</label>
              <input className={FIELD} value={form.ctaHref} onChange={(e) => set("ctaHref", e.target.value)} placeholder="/dashboard" />
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-slate-300">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.showBanner} onChange={(e) => set("showBanner", e.target.checked)} /> Banner</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.showBell} onChange={(e) => set("showBell", e.target.checked)} /> Bell</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.pinned} onChange={(e) => set("pinned", e.target.checked)} /> Pin</label>
          </div>
          <button
            onClick={() => void create()}
            disabled={saving}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-gradient py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Publish
          </button>
        </div>
      </div>

      {/* List */}
      <div className="lg:col-span-2">
        <div className="space-y-3">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-16 text-center text-sm text-slate-500">
              No announcements yet.
            </div>
          ) : (
            items.map((a) => (
              <div key={a._id} className={`rounded-2xl border p-4 ${a.active ? "border-white/10 bg-white/[0.03]" : "border-white/5 bg-white/[0.01] opacity-60"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${typeCls[a.type]}`}>{a.type}</span>
                      {a.pinned && <Pin className="h-3.5 w-3.5 text-amber-400" />}
                      <h4 className="font-bold text-white">{a.title}</h4>
                    </div>
                    {a.body && <p className="mt-1 text-sm text-slate-300">{a.body}</p>}
                    <p className="mt-1 text-[11px] text-slate-500">
                      {a.audience?.segment || "all"} · {relativeTime(a.publishedAt)} · {a.showBanner ? "banner" : ""} {a.showBell ? "bell" : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button onClick={() => void toggle(a, { pinned: !a.pinned })} title="Pin" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-amber-400">
                      <Pin className="h-4 w-4" />
                    </button>
                    <button onClick={() => void toggle(a, { active: !a.active })} title={a.active ? "Deactivate" : "Activate"} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
                      {a.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                    <button onClick={() => void remove(a)} title="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function ChangelogTab() {
  const [items, setItems] = useState<Release[]>([]);
  const [version, setVersion] = useState("");
  const [title, setTitle] = useState("");
  const [lines, setLines] = useState("");
  const [tag, setTag] = useState<"new" | "improved" | "fixed">("new");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await adminApi.releases());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, []);
  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const publish = async () => {
    if (!version.trim()) return setError("Version is required");
    setSaving(true);
    setError(null);
    try {
      const parsed = lines
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text) => ({ text, tag }));
      await adminApi.createRelease({ version, title, items: parsed, published: true });
      setVersion("");
      setTitle("");
      setLines("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (r: Release) => {
    if (!confirm(`Delete v${r.version}?`)) return;
    setItems((prev) => prev.filter((x) => x._id !== r._id));
    try {
      await adminApi.deleteRelease(r._id);
    } catch {
      void load();
    }
  };

  const tagCls: Record<string, string> = {
    new: "bg-brand-green/15 text-brand-green",
    improved: "bg-brand-blue/15 text-brand-blue",
    fixed: "bg-amber-500/15 text-amber-300",
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h3 className="mb-3 flex items-center gap-2 font-bold text-white"><Rocket className="h-4 w-4 text-brand-green" /> New release</h3>
        {error && <div className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</div>}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Version</label>
              <input className={FIELD} value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.4" />
            </div>
            <div>
              <label className={LABEL}>Tag</label>
              <select className={FIELD} value={tag} onChange={(e) => setTag(e.target.value as typeof tag)}>
                {["new", "improved", "fixed"].map((t) => (
                  <option key={t} value={t} className="bg-ink-2 capitalize">{t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={LABEL}>Title</label>
            <input className={FIELD} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="AI Proposal Engine" />
          </div>
          <div>
            <label className={LABEL}>Changes (one per line)</label>
            <textarea className={`${FIELD} min-h-[100px]`} value={lines} onChange={(e) => setLines(e.target.value)} placeholder={"BOQ v2 added\nFaster 3D layout"} />
          </div>
          <button onClick={() => void publish()} disabled={saving} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-gradient py-2.5 text-sm font-bold text-white disabled:opacity-50">
            <Plus className="h-4 w-4" /> Publish release
          </button>
        </div>
      </div>

      <div className="space-y-3 lg:col-span-2">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-16 text-center text-sm text-slate-500">No releases yet.</div>
        ) : (
          items.map((r) => (
            <div key={r._id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-extrabold text-white">
                    v{r.version} {r.title && <span className="font-semibold text-slate-300">— {r.title}</span>}
                  </h4>
                  <p className="text-[11px] text-slate-500">{new Date(r.releaseDate).toLocaleDateString("en-IN")}</p>
                </div>
                <button onClick={() => void remove(r)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <ul className="mt-2 space-y-1">
                {r.items.map((it, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-slate-300">
                    <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${tagCls[it.tag]}`}>{it.tag}</span>
                    {it.text}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
