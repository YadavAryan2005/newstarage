import { ArrowRight } from "./icons";

const STATS = [
  { label: "Active Projects", value: "128", note: "+12 this week", noteColor: "text-brand-green" },
  { label: "Pipeline KW", value: "8,420", note: "+8.4%", noteColor: "text-brand-cyan" },
  { label: "Conv. Rate", value: "34%", note: "Industry avg 19%", noteColor: "text-muted" },
];

// deterministic area-chart path (Proposals / week)
const CHART = "M0,70 L40,58 L80,62 L120,46 L160,50 L200,34 L240,40 L280,24 L320,30 L360,14";

export default function OperatingSystem() {
  return (
    <section className="bg-paper py-10">
      <div className="section-shell">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink bg-dotted-dark px-6 py-14 text-white sm:px-12 lg:px-16 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            {/* left copy */}
            <div>
              <span className="eyebrow inline-block rounded-full border border-white/15 px-4 py-1.5 text-gradient">
                The Operating System for Solar
              </span>
              <h2
                className="mt-6 text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-5xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Helping Solar EPCs Design, Sell, and{" "}
                <span className="font-script text-gradient text-[1.2em] italic">scale 10X</span>{" "}
                faster.
              </h2>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-white/65">
                From 3D rooftop layouts to proposals, BOQs, CRM, and project tracking — everything
                your solar business needs, in one tab.
              </p>
              <a href="/#book-demo" className="btn-primary mt-8">
                Book a Demo <ArrowRight />
              </a>
            </div>

            {/* right dashboard mock */}
            <div className="relative">
              {/* browser window */}
              <div className="animate-floaty-slow rounded-2xl bg-white p-4 text-ink shadow-2xl">
                <div className="flex items-center gap-2 pb-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-yellow-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-green-300" />
                  <span className="ml-3 font-mono text-xs text-muted">app.staredge.one/projects</span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {STATS.map((s) => (
                    <div key={s.label} className="rounded-xl bg-[#eef6fb] p-3">
                      <p className="font-mono text-[0.6rem] uppercase tracking-wider text-muted">
                        {s.label}
                      </p>
                      <p className="mt-1 text-xl font-extrabold">{s.value}</p>
                      <p className={`mt-0.5 text-[0.65rem] ${s.noteColor}`}>{s.note}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 rounded-xl bg-[#eef6fb] p-3">
                  <p className="font-mono text-[0.6rem] uppercase tracking-wider text-muted">
                    Proposals / Week
                  </p>
                  <svg viewBox="0 0 360 80" className="mt-2 h-20 w-full" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="os-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0fa6c0" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#0fa6c0" stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="os-line" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#1864c6" />
                        <stop offset="100%" stopColor="#22b85a" />
                      </linearGradient>
                    </defs>
                    <path d={`${CHART} L360,80 L0,80 Z`} fill="url(#os-area)" />
                    <path d={CHART} fill="none" stroke="url(#os-line)" strokeWidth="2.5" />
                  </svg>
                </div>
              </div>

              {/* floating 3D rooftop card */}
              <div className="animate-floaty absolute -bottom-10 -right-2 w-64 rounded-2xl bg-white p-4 text-ink shadow-2xl sm:right-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[0.6rem] uppercase tracking-wider text-muted">
                    3D Rooftop / 7.2 kWp
                  </span>
                  <span className="rounded-full bg-brand-green px-2 py-0.5 text-[0.6rem] font-semibold text-white">
                    Live
                  </span>
                </div>
                <div className="relative mt-3 flex h-28 items-center justify-center rounded-xl bg-gradient-to-br from-[#eaf6f1] to-[#dff0e8]">
                  <span className="absolute right-3 top-3 h-5 w-5 rounded-full bg-brand-green" />
                  {/* simple house + panels */}
                  <svg viewBox="0 0 120 80" className="h-24 w-40">
                    <polygon points="20,60 60,28 100,60" fill="#cdb79a" />
                    <polygon points="60,28 100,60 100,66 60,34" fill="#bda383" />
                    <g transform="translate(40,36) rotate(-18)">
                      {Array.from({ length: 12 }).map((_, i) => (
                        <rect
                          key={i}
                          x={(i % 4) * 9}
                          y={Math.floor(i / 4) * 7}
                          width="8"
                          height="6"
                          rx="1"
                          fill="#19a3c0"
                          stroke="#0c7f99"
                          strokeWidth="0.5"
                        />
                      ))}
                    </g>
                  </svg>
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[0.6rem] text-muted">
                  <span>24 × 300W</span>
                  <span>South · 22°</span>
                  <span>9,840 kWh/yr</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
