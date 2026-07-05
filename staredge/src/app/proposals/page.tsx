import type { Metadata } from "next";
import ProductPage, { type ProductPageConfig } from "@/components/product/ProductPage";
import { ProposalHeroMock, StatStrip, ChecklistCard } from "@/components/product/mocks";

export const metadata: Metadata = {
  title: "Proposal Engine — Staredge",
  description:
    "Turn a 3D design into a branded, finance-ready solar proposal in under 60 seconds — savings, payback, EMI and subsidy, all included.",
};

const config: ProductPageConfig = {
  key: "proposals",
  hero: {
    eyebrow: "Proposal Engine",
    title: (
      <>
        Branded proposals that{" "}
        <span className="font-script text-gradient text-[1.15em] italic">close</span>, in 60 seconds.
      </>
    ),
    subtitle:
      "Drop a design in. Out comes a beautiful, finance-ready PDF your customer can sign on the spot — savings curve, payback, BOQ and warranty in one document.",
    mock: <ProposalHeroMock />,
  },
  trio: {
    heading: "Proposals built to",
    accent: "win the deal.",
    items: [
      {
        icon: "Sparkles",
        title: "On-brand, not on-template",
        desc: "Your logo, colours and tone — every proposal looks like it came from your studio.",
      },
      {
        icon: "Bolt",
        title: "Finance baked in",
        desc: "Multi-bank EMI, net metering and state subsidies calculate themselves, accurately.",
      },
      {
        icon: "FileText",
        title: "Sign on the spot",
        desc: "E-signature and WhatsApp share in one tap, with auto-versioning on every edit.",
      },
    ],
  },
  rows: [
    {
      eyebrow: "Faster to yes",
      title: "Everything a customer needs to say yes, on one page.",
      desc: "Savings over 25 years, payback period, monthly EMI versus bill saved, and a clear subsidy breakdown — presented so the decision feels obvious.",
      bullets: [
        "25-year savings curve",
        "Subsidy & net-metering applied",
        "Warranty and BOQ attached",
      ],
      mock: (
        <StatStrip
          items={[
            ["Avg. close rate", "34%"],
            ["Time to send", "<60s"],
            ["Net benefit", "₹18.4L"],
          ]}
        />
      ),
    },
    {
      eyebrow: "Never lose a revision",
      title: "Versioning that keeps every conversation clean.",
      desc: "Each tweak is saved as a version. Re-send instantly, compare quotes, and always know which proposal the customer actually signed.",
      bullets: [
        "Auto-saved version history",
        "One-tap re-send via WhatsApp",
        "Locked, signed final copy",
      ],
      mock: (
        <ChecklistCard
          title="Proposal status"
          items={["v3 sent to customer", "Opened · 2 times", "Awaiting signature", "EMI option attached"]}
        />
      ),
    },
  ],
  cta: {
    title: "Send your first proposal today.",
    subtitle: "We'll migrate one of your existing templates into Staredge for free.",
  },
};

export default function ProposalsPage() {
  return <ProductPage config={config} />;
}
