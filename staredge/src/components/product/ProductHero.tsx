import Link from "next/link";
import Eyebrow from "../Eyebrow";
import { ArrowRight, Play } from "../icons";

export default function ProductHero({
  eyebrow,
  title,
  subtitle,
  mock,
}: {
  eyebrow: string;
  title: React.ReactNode;
  subtitle: string;
  mock: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-paper bg-dotted">
      <div className="section-shell flex flex-col items-center pt-20 text-center sm:pt-24">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1
          className="mt-5 max-w-4xl text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-5xl md:text-6xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {title}
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">{subtitle}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link href="/login" className="btn-primary">
            Get Started <ArrowRight />
          </Link>
          <a href="#benefits" className="btn-ghost">
            <Play width={18} height={18} /> See benefits
          </a>
        </div>
      </div>

      {/* mock on gradient backdrop */}
      <div className="section-shell mt-14 pb-4">
        <div className="relative rounded-[2rem] bg-brand-gradient p-4 shadow-2xl sm:p-10">
          <div className="bg-dotted-dark absolute inset-0 rounded-[2rem] opacity-40" />
          <div className="relative mx-auto max-w-5xl">{mock}</div>
        </div>
      </div>
    </section>
  );
}
