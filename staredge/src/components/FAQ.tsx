"use client";

import { useState } from "react";
import Eyebrow from "./Eyebrow";
import { ChevronDown } from "./icons";

const FAQS = [
  {
    q: "How long does it take to onboard my team?",
    a: "Most teams are live in under a day. We import your existing templates, set up your branding, and run a 45-minute walkthrough — your reps can send their first proposal the same afternoon.",
  },
  {
    q: "Can I use Staredge for residential, C&I and utility scale?",
    a: "Yes. The 3D designer, BOQ engine and proposal builder scale from a single rooftop to multi-MW ground-mount projects, with templates tuned for each segment.",
  },
  {
    q: "Do you support net metering and subsidy calculations for India?",
    a: "Absolutely. Net metering, state-wise subsidies, accelerated depreciation and multi-bank EMI are built in, so every proposal reflects the real numbers your customer will see.",
  },
  {
    q: "Will my data stay private?",
    a: "Your data is encrypted in transit and at rest. We're GDPR and SOC2 ready, and Enterprise plans add SSO, audit logs and an on-prem deployment option.",
  },
  {
    q: "Can I integrate Staredge with my existing tools?",
    a: "Yes — connect your CRM, accounting and vendor systems through our API and native integrations, or push data via webhooks to anything else in your stack.",
  },
];

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className="bg-paper py-24">
      <div className="section-shell flex flex-col items-center text-center">
        <Eyebrow>FAQ</Eyebrow>
        <h2
          className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Quick answers,{" "}
          <span className="font-script text-gradient text-[1.15em] italic">straight</span>.
        </h2>

        <div className="mt-12 w-full max-w-3xl space-y-4 text-left">
          {FAQS.map((item, i) => {
            const isOpen = open === i;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                  aria-expanded={isOpen}
                >
                  <span className="font-bold">{item.q}</span>
                  <ChevronDown
                    className={`shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                <div
                  className={`grid transition-all duration-300 ease-in-out ${
                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="px-6 pb-5 leading-relaxed text-muted">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
