import { ICONS } from "../icons";

export type TrioItem = {
  icon: keyof typeof ICONS;
  title: string;
  desc: string;
};

export default function FeatureTrio({
  heading,
  accent,
  items,
}: {
  heading: string;
  accent: string;
  items: TrioItem[];
}) {
  return (
    <section id="benefits" className="bg-paper py-24">
      <div className="section-shell">
        <h2
          className="mx-auto max-w-2xl text-center text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {heading} <span className="text-gradient">{accent}</span>
        </h2>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {items.map((item) => {
            const Icon = ICONS[item.icon];
            return (
              <div
                key={item.title}
                className="flex flex-col items-center rounded-2xl border border-slate-200/70 bg-white p-8 text-center shadow-sm transition-shadow hover:shadow-md"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gradient/10 text-brand-blue ring-1 ring-brand-blue/15">
                  <Icon width={24} height={24} />
                </span>
                <h3 className="mt-5 text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>
                  {item.title}
                </h3>
                <p className="mt-3 leading-relaxed text-muted">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
