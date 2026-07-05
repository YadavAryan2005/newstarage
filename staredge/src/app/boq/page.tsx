import type { Metadata } from "next";
import ProductPage, { type ProductPageConfig } from "@/components/product/ProductPage";
import { BoqHeroMock, StatStrip, ChecklistCard } from "@/components/product/mocks";

export const metadata: Metadata = {
  title: "BOQ & Costing — Staredge",
  description:
    "Auto-generate an accurate bill of quantities straight from your 3D design, priced with live vendor rates and ready to procure.",
};

const config: ProductPageConfig = {
  key: "boq",
  hero: {
    eyebrow: "BOQ & Costing",
    title: (
      <>
        An accurate BOQ,{" "}
        <span className="font-script text-gradient text-[1.15em] italic">automatically</span>.
      </>
    ),
    subtitle:
      "Every panel, inverter, cable run and clamp from your design becomes a costed line item — priced with live vendor rates, ready to quote and procure.",
    mock: <BoqHeroMock />,
  },
  trio: {
    heading: "Costing that's",
    accent: "always right.",
    items: [
      {
        icon: "FileText",
        title: "Generated from design",
        desc: "Quantities are derived from the actual 3D layout — no manual counting, no guesswork.",
      },
      {
        icon: "Bolt",
        title: "Live vendor pricing",
        desc: "Rates sync from your suppliers, so margins reflect today's prices, not last quarter's.",
      },
      {
        icon: "Layers",
        title: "Procurement-ready",
        desc: "Export a clean PO, split by vendor, and track what's ordered against what's installed.",
      },
    ],
  },
  rows: [
    {
      eyebrow: "Protect your margin",
      title: "Know your true cost before you quote.",
      desc: "Wastage factors, transport and labour roll into every estimate, so the number you send already protects your margin.",
      bullets: [
        "Wastage & labour built in",
        "Margin slider on every quote",
        "Multi-currency for exports",
      ],
      mock: (
        <StatStrip
          items={[
            ["Line items", "32"],
            ["Est. cost", "₹4.66L"],
            ["Margin", "18%"],
          ]}
        />
      ),
    },
    {
      eyebrow: "Design to procurement",
      title: "From bill of quantities to purchase order.",
      desc: "Approve a BOQ and split it into vendor-wise purchase orders in one click. Reconcile delivered quantities against the design as the project moves.",
      bullets: [
        "One-click PO split by vendor",
        "Delivered vs. designed tracking",
        "Reorder alerts on shortfalls",
      ],
      mock: (
        <ChecklistCard
          title="Procurement"
          items={["BOQ approved", "POs raised · 3 vendors", "Modules dispatched", "Inverter pending"]}
        />
      ),
    },
  ],
  cta: {
    title: "Cost your next project in minutes.",
    subtitle: "See a live BOQ generated from a real design on your demo call.",
  },
};

export default function BoqPage() {
  return <ProductPage config={config} />;
}
