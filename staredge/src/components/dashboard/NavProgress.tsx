"use client";

import { useLinkStatus } from "next/link";

/**
 * A fixed, full-width top progress bar shown while a `<Link>` navigation is
 * pending. Must be rendered as a descendant of a `next/link` `<Link>` — it
 * reads that link's pending state via `useLinkStatus`. Because it is
 * fixed-positioned, whichever link is currently pending paints the bar (only
 * one link is ever pending at a time), giving a global navigation indicator.
 */
export default function NavProgress() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] block h-[3px] overflow-hidden bg-brand-green/10"
    >
      <span className="block h-full w-1/3 rounded-r-full bg-brand-gradient animate-nav-progress" />
    </span>
  );
}
