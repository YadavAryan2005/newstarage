"use client";

import { useEffect, useState } from "react";
import {
  CALENDLY_OPEN_EVENT,
  buildCalendlyEmbedUrl,
  type CalendlyOpenDetail,
} from "@/lib/calendly";

/**
 * Renders the Calendly scheduler INSIDE the app as a modal overlay (embedded
 * iframe) — the user never leaves the site. Mounted once in the root layout;
 * any "Schedule Demo" button opens it via openCalendly().
 */
export default function CalendlyModal() {
  const [open, setOpen] = useState(false);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Listen for open requests from anywhere in the app.
  useEffect(() => {
    function handleOpen(e: Event) {
      const detail = (e as CustomEvent<CalendlyOpenDetail>).detail ?? {};
      setEmbedUrl(buildCalendlyEmbedUrl(detail.prefill, detail.utm));
      setLoaded(false);
      setOpen(true);
    }
    window.addEventListener(CALENDLY_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(CALENDLY_OPEN_EVENT, handleOpen);
  }, []);

  // Close on Escape + lock body scroll while open.
  useEffect(() => {
    if (!open) return;

    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open || !embedUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Schedule a demo"
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-[90vh] max-h-[720px] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        {/* close button */}
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        {/* loading state */}
        {!loaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-white">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-brand-cyan" />
          </div>
        )}

        <iframe
          src={embedUrl}
          title="Schedule a demo with Staredge"
          className="h-full w-full border-0"
          onLoad={() => setLoaded(true)}
        />
      </div>
    </div>
  );
}
