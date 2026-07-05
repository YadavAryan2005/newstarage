import Eyebrow from "./Eyebrow";
import { Bolt, Compass, FileText, GitBranch, Sparkles, Users } from "./icons";

// blue -> green gradient ramp used for the shading heatmap
const RAMP = [
  "#1864c6", "#1670c5", "#157cc4", "#1388c3", "#1194c2", "#10a0c1",
  "#11a8b7", "#14aba4", "#18ae92", "#1bb17f", "#1fb56d", "#22b85a",
];

function Heatmap() {
  const cols = 14;
  const rows = 6;
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols * rows }).map((_, i) => {
          // deterministic pseudo-random-ish color pick
          const idx = (i * 7 + Math.floor(i / cols) * 5) % RAMP.length;
          return <span key={i} className="h-3 rounded-sm" style={{ backgroundColor: RAMP[idx] }} />;
        })}
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="font-mono text-[0.65rem] uppercase tracking-wider text-muted">
          Shading Analysis · 9 AM → 4 PM
        </span>
        <span className="text-sm font-bold text-brand-green">94.2% solar access</span>
      </div>
    </div>
  );
}

const SMALL_FEATURES = [
  {
    icon: Sparkles,
    title: "AI Proposal Generator",
    desc: "Beautiful, branded proposals in under 60 seconds — finance, savings, payback included.",
  },
  {
    icon: FileText,
    title: "BOQ & Costing",
    desc: "Auto-generated bill of quantities from your design, with live vendor pricing.",
  },
  {
    icon: Users,
    title: "Solar-native CRM",
    desc: "Pipeline, follow-ups, site visits, document sharing — built for solar sales motions.",
  },
  {
    icon: GitBranch,
    title: "Project Tracking",
    desc: "From signature to commissioning — milestones, approvals, payments, all in one place.",
  },
  {
    icon: Bolt,
    title: "Yield & Finance",
    desc: "PVsyst-grade yield estimates, EMI plans, ROI breakdown — your customer's biggest yes.",
  },
];

function FeatureCard({
  icon: Icon,
  title,
  desc,
}: {
  icon: typeof Bolt;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200/70 bg-white p-7 shadow-sm transition-shadow hover:shadow-md">
      <span className="text-brand-blue">
        <Icon />
      </span>
      <h3 className="mt-6 text-xl font-bold" style={{ fontFamily: "var(--font-display)" }}>
        {title}
      </h3>
      <p className="mt-3 leading-relaxed text-muted">{desc}</p>
    </div>
  );
}

export default function Features() {
  return (
    <section id="features" className="bg-paper py-24">
      <div className="section-shell">
        <Eyebrow>Built for Solar EPCs</Eyebrow>
        <h2
          className="mt-4 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          One platform. <span className="font-script text-gradient text-[1.15em] italic">Every</span>{" "}
          workflow.
        </h2>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
          Replace your spreadsheets, sketchups, PDF templates, and 4 separate tools with one
          beautiful workspace your team will actually use.
        </p>

        {/* bento grid */}
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {/* featured card */}
          <div className="flex flex-col rounded-2xl border border-slate-200/70 bg-white p-7 shadow-sm lg:col-span-2 lg:row-span-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gradient text-white">
              <Compass />
            </span>
            <h3 className="mt-6 text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>
              3D Rooftop Designer
            </h3>
            <p className="mt-3 max-w-md leading-relaxed text-muted">
              Drag, drop, tilt and orient panels on real satellite imagery. Auto-detect
              obstructions and shading.
            </p>
            <div className="mt-6 flex-1">
              <Heatmap />
            </div>
          </div>

          {SMALL_FEATURES.map((f) => (
            <FeatureCard key={f.title} {...f} />
          ))}
        </div>
      </div>
    </section>
  );
}
