import Eyebrow from "./Eyebrow";
import Logo from "./Logo";
import { ArrowRight, Check } from "./icons";

const BULLETS = [
  "Templates that match your brand, not ours",
  "Multi-bank EMI & subsidy calculator built-in",
  "E-signature & WhatsApp share in one tap",
  "Auto-versioning — never lose a revision",
];

const STAT_BOXES = [
  { label: "System Size", value: "7.2 kWp" },
  { label: "Annual Yield", value: "10,460 kWh" },
  { label: "Payback", value: "4.3 yrs" },
];

// 12 monthly bars (Jan–Dec) rising then falling — heights in %
const BARS = [42, 55, 68, 80, 92, 100, 96, 88, 74, 60, 50, 64];

function ProposalCard() {
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-xl">
      <div className="flex items-start justify-between">
        <Logo className="scale-90 origin-left" />
        <div className="text-right">
          <p className="font-mono text-[0.6rem] uppercase tracking-wider text-muted">Proposal #</p>
          <p className="font-bold">STG-2026-0118</p>
        </div>
      </div>

      <hr className="my-5 border-slate-100" />

      <p className="font-mono text-[0.6rem] uppercase tracking-wider text-muted">Prepared For</p>
      <p className="mt-1 text-lg font-bold">Mr. R. Mehta — Bandra West, Mumbai</p>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {STAT_BOXES.map((s) => (
          <div key={s.label} className="rounded-xl bg-[#eef6fb] p-3">
            <p className="font-mono text-[0.55rem] uppercase tracking-wider text-muted">{s.label}</p>
            <p className="mt-1 text-lg font-extrabold text-gradient">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid items-end gap-4 sm:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="font-mono text-[0.6rem] uppercase tracking-wider text-muted">Monthly Savings</p>
          <div className="mt-3 flex h-28 items-end gap-1.5">
            {BARS.map((h, i) => (
              <span
                key={i}
                className="flex-1 rounded-t bg-brand-gradient"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[0.55rem] text-muted">
            <span>JAN</span>
            <span>JUN</span>
            <span>DEC</span>
          </div>
        </div>

        <div className="rounded-xl bg-ink p-4 text-white">
          <p className="font-mono text-[0.55rem] uppercase tracking-wider text-white/60">
            Net 25-Year Benefit
          </p>
          <p className="mt-1 text-3xl font-extrabold">
            ₹ 18.4 <span className="text-gradient">L</span>
          </p>
          <p className="mt-2 text-[0.65rem] leading-snug text-white/60">
            After subsidy · Net metering · 1.5% degradation
          </p>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-brand-green px-2.5 py-1 text-[0.6rem] font-semibold">
            <Check width={12} height={12} /> Subsidy ₹78,000 included
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Proposals() {
  return (
    <section className="bg-paper py-24">
      <div className="section-shell grid items-center gap-14 lg:grid-cols-2">
        <ProposalCard />

        <div>
          <Eyebrow>Proposals that Close</Eyebrow>
          <h2
            className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Make stunning solar proposals{" "}
            <span className="font-script text-gradient text-[1.15em] italic">in minutes</span>.
          </h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            Drop a 3D design in. Out comes a branded, finance-ready PDF that your customer can sign
            on the spot — savings curve, payback, BOQ, warranty, all in one.
          </p>

          <ul className="mt-7 space-y-3">
            {BULLETS.map((b) => (
              <li key={b} className="flex items-center gap-3">
                <Check className="text-brand-green" />
                <span className="text-ink/80">{b}</span>
              </li>
            ))}
          </ul>

          <a href="/#book-demo" className="mt-8 inline-flex items-center gap-2 font-semibold text-brand-blue hover:gap-3">
            See a sample proposal <ArrowRight />
          </a>
        </div>
      </div>
    </section>
  );
}
