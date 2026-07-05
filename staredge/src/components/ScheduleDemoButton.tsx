"use client";

import { openCalendly } from "@/lib/calendly";

/**
 * A button that opens the Calendly scheduling popup on click.
 * Reusable anywhere a "Schedule Demo" CTA is needed.
 */
export default function ScheduleDemoButton({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={() => openCalendly()} className={className}>
      {children}
    </button>
  );
}
