import { ArrowRight, Check, Play } from "./icons";
import ScheduleDemoButton from "./ScheduleDemoButton";

const TRUST = ["No credit card required", "14-day free pilot", "GDPR & SOC2 ready"];

export default function Hero() {
  return (
    <section id="top" className="relative overflow-hidden bg-paper bg-dotted">
      <div className="section-shell flex flex-col items-center py-24 text-center sm:py-28">
        {/* badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm text-ink/70 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-brand-green" />
          Trusted by 480+ Solar EPCs across 14 countries
        </div>

        {/* headline */}
        <h1
          className="mt-8 max-w-4xl text-5xl font-extrabold leading-[0.98] tracking-tight sm:text-6xl md:text-7xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Grow Your Solar Business{" "}
          <span className="font-script text-gradient text-[1.15em] font-bold italic">
            10X Faster
          </span>{" "}
          from One Platform.
        </h1>

        {/* subtext */}
        <p className="mt-7 max-w-2xl text-lg leading-relaxed text-muted">
          Design real 3D rooftops, craft stunning proposals, generate BOQs, run your CRM, and
          track every project — all from a single, streamlined workspace built for solar EPCs.
        </p>

        {/* CTAs */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <ScheduleDemoButton className="btn-primary">
            Schedule Demo <ArrowRight />
          </ScheduleDemoButton>
          <a href="/#pricing" className="btn-ghost">
            <Play width={18} height={18} /> See the platform
          </a>
        </div>

        {/* trust row */}
        <ul className="mt-9 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-ink/70">
          {TRUST.map((item) => (
            <li key={item} className="inline-flex items-center gap-2">
              <Check className="text-brand-green" width={17} height={17} />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
