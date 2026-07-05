import Eyebrow from "../Eyebrow";
import { Check } from "../icons";

export type FeatureRow = {
  eyebrow: string;
  title: string;
  desc: string;
  bullets: string[];
  mock: React.ReactNode;
};

export default function FeatureRows({ rows }: { rows: FeatureRow[] }) {
  return (
    <section className="bg-paper pb-24">
      <div className="section-shell flex flex-col gap-24">
        {rows.map((row, i) => {
          const flip = i % 2 === 1;
          return (
            <div key={row.title} className="grid items-center gap-12 lg:grid-cols-2">
              {/* copy */}
              <div className={flip ? "lg:order-2" : ""}>
                <Eyebrow>{row.eyebrow}</Eyebrow>
                <h3
                  className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {row.title}
                </h3>
                <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">{row.desc}</p>
                <ul className="mt-6 space-y-3">
                  {row.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-3">
                      <Check className="shrink-0 text-brand-green" />
                      <span className="text-ink/80">{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* mock */}
              <div className={flip ? "lg:order-1" : ""}>{row.mock}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
