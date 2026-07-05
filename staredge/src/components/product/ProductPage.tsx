import Link from "next/link";
import ProductHero from "./ProductHero";
import FeatureTrio, { type TrioItem } from "./FeatureTrio";
import FeatureRows, { type FeatureRow } from "./FeatureRows";
import ProductCTA from "./ProductCTA";
import { ArrowRight, ICONS } from "../icons";
import { PRODUCTS, type ProductKey } from "@/lib/products";

export type ProductPageConfig = {
  key: ProductKey;
  hero: {
    eyebrow: string;
    title: React.ReactNode;
    subtitle: string;
    mock: React.ReactNode;
  };
  trio: { heading: string; accent: string; items: TrioItem[] };
  rows: FeatureRow[];
  cta: { title: string; subtitle: string };
};

function OtherProducts({ current }: { current: ProductKey }) {
  const others = PRODUCTS.filter((p) => p.key !== current);
  return (
    <section className="bg-paper py-20">
      <div className="section-shell">
        <h2
          className="text-2xl font-extrabold tracking-tight sm:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Explore the rest of the platform
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {others.map((p) => {
            const Icon = ICONS[p.icon];
            return (
              <Link
                key={p.key}
                href={p.href}
                className="group flex flex-col rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gradient text-white">
                  <Icon width={18} height={18} />
                </span>
                <span className="mt-4 font-bold">{p.name}</span>
                <span className="mt-1 text-sm leading-snug text-muted">{p.tagline}</span>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-blue group-hover:gap-2">
                  Learn more <ArrowRight width={15} height={15} />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function ProductPage({ config }: { config: ProductPageConfig }) {
  return (
    <main>
      <ProductHero {...config.hero} />
      <FeatureTrio {...config.trio} />
      <FeatureRows rows={config.rows} />
      <OtherProducts current={config.key} />
      <ProductCTA {...config.cta} />
    </main>
  );
}
