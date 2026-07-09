"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getNotices, type NoticesData, type Notice } from "@/lib/notices";
import { BellIcon, XIcon, AlertTriangleIcon, SparklesIcon, CheckCircleIcon } from "@/components/dashboard/icons";

const REFRESH_MS = 60000;
const DISMISS_KEY = "dismissedNotices";

function readDismissed(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(DISMISS_KEY) || "[]");
  } catch {
    return [];
  }
}

function typeIcon(type: Notice["type"]) {
  if (type === "warning" || type === "maintenance") return <AlertTriangleIcon className="h-4 w-4 text-amber-600" />;
  if (type === "success" || type === "release") return <SparklesIcon className="h-4 w-4 text-brand-green" />;
  return <CheckCircleIcon className="h-4 w-4 text-brand-blue" />;
}

// Renders the maintenance/announcement banner. Mount once near the top of the
// dashboard content.
export function NoticeBanner() {
  const [data, setData] = useState<NoticesData | null>(null);
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);

  useEffect(() => {
    const load = () => void getNotices().then(setData).catch(() => {});
    load();
    const iv = setInterval(load, REFRESH_MS);
    return () => clearInterval(iv);
  }, []);

  const dismiss = (id: string) => {
    const next = [...readDismissed(), id];
    localStorage.setItem(DISMISS_KEY, JSON.stringify(next));
    setDismissed(next);
  };

  if (!data) return null;

  const banners = data.banners.filter((b) => !dismissed.includes(b._id));

  return (
    <div className="space-y-2">
      {data.maintenance.active && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800">
          <AlertTriangleIcon className="h-4 w-4 shrink-0" />
          {data.maintenance.message || "Scheduled maintenance in progress."}
        </div>
      )}
      {banners.map((b) => (
        <div key={b._id} className="flex items-start justify-between gap-3 rounded-xl border border-brand-green/20 bg-brand-green/5 px-4 py-2.5">
          <div className="flex items-start gap-2">
            <span className="mt-0.5">{typeIcon(b.type)}</span>
            <div>
              <p className="text-sm font-bold text-ink">{b.title}</p>
              {b.body && <p className="text-xs text-muted">{b.body}</p>}
              {b.ctaLabel && b.ctaHref && (
                <Link href={b.ctaHref} className="mt-1 inline-block text-xs font-bold text-brand-green hover:underline">
                  {b.ctaLabel} →
                </Link>
              )}
            </div>
          </div>
          <button onClick={() => dismiss(b._id)} className="shrink-0 rounded-lg p-1 text-slate-400 hover:text-ink" aria-label="Dismiss">
            <XIcon className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

// The notification bell for the top bar (replaces the static bell).
export function NoticeBell() {
  const [data, setData] = useState<NoticesData | null>(null);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<string[]>(readDismissed);

  useEffect(() => {
    const load = () => void getNotices().then(setData).catch(() => {});
    load();
    const iv = setInterval(load, REFRESH_MS);
    return () => clearInterval(iv);
  }, []);

  const bell = data?.bell || [];
  const unread = bell.filter((b) => !seen.includes(b._id)).length;

  const markSeen = () => {
    const ids = bell.map((b) => b._id);
    const merged = Array.from(new Set([...readDismissed(), ...ids]));
    localStorage.setItem(DISMISS_KEY, JSON.stringify(merged));
    setSeen(merged);
  };

  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (!open) markSeen();
        }}
        className="relative rounded-full border border-slate-200 p-2 text-muted transition hover:text-ink"
        aria-label="Notifications"
      >
        <BellIcon className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xl">
            <div className="border-b border-slate-100 px-4 py-2.5 text-sm font-bold text-ink">Notifications</div>
            {bell.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">You&apos;re all caught up.</p>
            ) : (
              <ul className="max-h-96 divide-y divide-slate-50 overflow-y-auto">
                {bell.map((b) => (
                  <li key={b._id} className="px-4 py-3">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5">{typeIcon(b.type)}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink">{b.title}</p>
                        {b.body && <p className="text-xs text-muted">{b.body}</p>}
                        {b.ctaLabel && b.ctaHref && (
                          <Link href={b.ctaHref} onClick={() => setOpen(false)} className="mt-1 inline-block text-xs font-bold text-brand-green hover:underline">
                            {b.ctaLabel} →
                          </Link>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
