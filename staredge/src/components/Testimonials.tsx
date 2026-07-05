import Eyebrow from "./Eyebrow";
import { Quote } from "./icons";

const TESTIMONIALS = [
  {
    quote:
      "We went from 4 proposals a day to 11. Our junior reps now close like our seniors — Staredge is unfair advantage.",
    name: "Karan Bhatia",
    role: "Founder & CEO, Sunwave Solar",
  },
  {
    quote:
      "Our proposal-to-installation cycle dropped from 38 days to 19. The 3D rooftop tool replaced three different software for us.",
    name: "Priya Subramanian",
    role: "Ops Director, GreenVolt EPC",
  },
  {
    quote:
      "I run 4 branches across Gujarat. Staredge is the first time my dashboard tells me the truth in real time.",
    name: "Ramesh Patel",
    role: "MD, SolarOne Distributors",
  },
];

const STATS = [
  { value: "480+", label: "EPCs growing with us" },
  { value: "32,500", label: "Proposals generated" },
  { value: "1,240 MW", label: "Designed on Staredge" },
  { value: "14", label: "Countries" },
];

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("");
  return (
    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-gradient text-sm font-bold text-white">
      {initials}
    </span>
  );
}

export default function Testimonials() {
  return (
    <section id="testimonials" className="bg-paper py-24">
      <div className="section-shell">
        <Eyebrow>Loved by EPCs</Eyebrow>
        <h2
          className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Real teams, real{" "}
          <span className="font-script text-gradient text-[1.15em] italic">kilowatts</span>.
        </h2>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure
              key={t.name}
              className="flex flex-col rounded-2xl border border-slate-200/70 bg-white p-7 shadow-sm"
            >
              <span className="text-brand-cyan">
                <Quote />
              </span>
              <blockquote className="mt-4 flex-1 leading-relaxed text-ink/80">
                “{t.quote}”
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <Avatar name={t.name} />
                <div>
                  <p className="font-bold leading-tight">{t.name}</p>
                  <p className="text-sm text-muted">{t.role}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>

        {/* stats */}
        <div className="mt-16 grid grid-cols-2 gap-8 border-t border-slate-200 pt-12 lg:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label}>
              <p
                className="text-4xl font-extrabold text-gradient sm:text-5xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {s.value}
              </p>
              <p className="mt-2 font-mono text-xs uppercase tracking-wider text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
