import Eyebrow from "./Eyebrow";

const STEPS = [
  {
    n: "01",
    title: "Capture the lead",
    desc: "Web form, WhatsApp, walk-in — every lead lands in your Staredge CRM in seconds.",
  },
  {
    n: "02",
    title: "Design the rooftop",
    desc: "Drop the address. Sketch the roof. Lay the panels. Get instant shading & yield.",
  },
  {
    n: "03",
    title: "Send the proposal",
    desc: "One click to a beautiful, finance-ready PDF with EMI, payback and subsidies.",
  },
  {
    n: "04",
    title: "Install & track",
    desc: "Milestones, vendor BOQ, payment schedule and commissioning — fully connected.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-ink bg-dotted-dark py-24 text-white">
      <div className="section-shell">
        <Eyebrow>Lead to Installation</Eyebrow>
        <h2
          className="mt-4 max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Your entire solar funnel,{" "}
          <span className="font-script text-gradient text-[1.2em] italic">in 4 moves</span>.
        </h2>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => (
            <div
              key={step.n}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:bg-white/[0.06]"
            >
              <span className="font-script text-4xl font-bold italic text-gradient">{step.n}</span>
              <h3 className="mt-4 text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>
                {step.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-white/60">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
