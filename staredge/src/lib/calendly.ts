// Shared Calendly helper — used by any "Schedule Demo" / "Book a Demo" button.
// Configure the scheduling link via NEXT_PUBLIC_CALENDLY_URL.
//
// Scheduling is shown INSIDE the app via <CalendlyModal /> (an embedded iframe),
// so the user never leaves the site.

export const CALENDLY_URL =
  process.env.NEXT_PUBLIC_CALENDLY_URL || "https://calendly.com/aryanyadav7822900241";

export type CalendlyPrefill = {
  name?: string;
  email?: string;
  /** Answers to the event's custom questions, keyed a1, a2, … */
  customAnswers?: Record<string, string>;
};

export const CALENDLY_OPEN_EVENT = "calendly:open";

export type CalendlyOpenDetail = {
  prefill?: CalendlyPrefill;
  utm?: Record<string, string>;
};

const DEFAULT_UTM = {
  utm_source: "website",
  utm_medium: "cta",
  utm_campaign: "landing",
};

/**
 * Builds the Calendly inline-embed iframe URL, including prefill + UTM params.
 * Rendered inside our own modal so it stays in-app (no redirect / new tab).
 */
export function buildCalendlyEmbedUrl(prefill?: CalendlyPrefill, utm?: Record<string, string>) {
  const url = new URL(CALENDLY_URL);

  // Embed-specific params.
  url.searchParams.set("embed_type", "Inline");
  if (typeof window !== "undefined") {
    url.searchParams.set("embed_domain", window.location.hostname);
  }
  url.searchParams.set("hide_gdpr_banner", "1");

  if (prefill?.name) url.searchParams.set("name", prefill.name);
  if (prefill?.email) url.searchParams.set("email", prefill.email);
  if (prefill?.customAnswers) {
    for (const [key, value] of Object.entries(prefill.customAnswers)) {
      if (value) url.searchParams.set(key, value);
    }
  }

  const mergedUtm = { ...DEFAULT_UTM, ...utm };
  for (const [key, value] of Object.entries(mergedUtm)) {
    if (value) url.searchParams.set(key, value);
  }

  return url.toString();
}

/**
 * Opens the in-app Calendly modal. Any button anywhere can call this.
 */
export function openCalendly(prefill?: CalendlyPrefill, utm?: Record<string, string>) {
  if (typeof window === "undefined") return;
  const detail: CalendlyOpenDetail = { prefill, utm };
  window.dispatchEvent(new CustomEvent(CALENDLY_OPEN_EVENT, { detail }));
}
