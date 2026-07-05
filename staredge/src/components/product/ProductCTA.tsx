import Link from "next/link";
import { ArrowRight } from "../icons";

export default function ProductCTA({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <section className="bg-paper py-12">
      <div className="section-shell">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink bg-dotted-dark px-6 py-16 text-center text-white sm:px-12">
          <h2
            className="mx-auto max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-white/65">{subtitle}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link href="/#book-demo" className="btn-primary">
              Schedule Demo <ArrowRight />
            </Link>
            <Link
              href="/#pricing"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 font-semibold text-white transition-colors hover:bg-white/10"
            >
              View pricing
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
