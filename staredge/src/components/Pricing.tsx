import Eyebrow from "./Eyebrow";
import { ArrowRight, Check } from "./icons";

type Plan = {
  name: string;
  blurb: string;
  price: string;
  per?: string;
  cta: string;
  features: string[];
  featured?: boolean;
};

const PLANS: Plan[] = [
  {
    name: "Starter",
    blurb: "For independent solar consultants and 2-person teams.",
    price: "₹4,999",
    per: "/ month",
    cta: "Start trial",
    features: ["Up to 25 proposals/mo", "3D Rooftop Designer", "AI Proposals", "1 user seat", "Email support"],
  },
  {
    name: "Growth",
    blurb: "For growing EPCs closing 30–150 systems a month.",
    price: "₹14,999",
    per: "/ month",
    cta: "Book a Demo",
    featured: true,
    features: [
      "Unlimited proposals",
      "Advanced BOQ + vendor sync",
      "CRM with 10 seats",
      "Project tracking",
      "WhatsApp & SMS",
      "Priority support",
    ],
  },
  {
    name: "Enterprise",
    blurb: "For multi-branch EPCs, distributors and OEMs.",
    price: "Custom",
    cta: "Talk to sales",
    features: [
      "Unlimited everything",
      "Dedicated success manager",
      "SSO + audit logs",
      "Custom templates",
      "API & integrations",
      "On-prem option",
    ],
  },
];

function PlanCard({ plan }: { plan: Plan }) {
  const featured = plan.featured;
  return (
    <div
      className={`relative flex flex-col rounded-3xl border p-8 shadow-sm ${
        featured
          ? "border-brand-cyan/40 bg-ink text-white shadow-2xl lg:-mt-4 lg:mb-[-1rem]"
          : "border-slate-200/70 bg-white"
      }`}
    >
      {featured && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-gradient px-4 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-white">
          Most Popular
        </span>
      )}

      <h3 className="text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>
        {plan.name}
      </h3>
      <p className={`mt-2 text-sm ${featured ? "text-white/60" : "text-muted"}`}>{plan.blurb}</p>

      <div className="mt-6 flex items-end gap-1">
        <span className={`text-4xl font-extrabold ${featured ? "text-gradient" : ""}`}>
          {plan.price}
        </span>
        {plan.per && (
          <span className={`pb-1 text-sm ${featured ? "text-white/60" : "text-muted"}`}>
            {plan.per}
          </span>
        )}
      </div>

      <a
        href="/#book-demo"
        className={`mt-6 inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold transition ${
          featured
            ? "bg-brand-gradient text-white hover:brightness-105"
            : "bg-ink text-white hover:bg-ink-2"
        }`}
      >
        {plan.cta} <ArrowRight />
      </a>

      <ul className="mt-7 space-y-3">
        {plan.features.map((f) => (
          <li key={f} className="flex items-center gap-3 text-sm">
            <Check className="text-brand-green shrink-0" width={17} height={17} />
            <span className={featured ? "text-white/85" : "text-ink/80"}>{f}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Pricing() {
  return (
    <section id="pricing" className="bg-paper py-24">
      <div className="section-shell">
        <Eyebrow>Honest, Simple Pricing</Eyebrow>
        <h2
          className="mt-4 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Pricing that{" "}
          <span className="font-script text-gradient text-[1.15em] italic">pays back</span> in 2 deals.
        </h2>
        <p className="mt-5 text-lg text-muted">14-day pilot. No credit card. Cancel any time.</p>

        <div className="mt-14 grid items-start gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <PlanCard key={plan.name} plan={plan} />
          ))}
        </div>
      </div>
    </section>
  );
}
