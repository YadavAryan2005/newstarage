import type { Metadata } from "next";
import ProductPage, { type ProductPageConfig } from "@/components/product/ProductPage";
import { FinanceHeroMock, StatStrip, ChecklistCard } from "@/components/product/mocks";

export const metadata: Metadata = {
  title: "Finance Analysis — Staredge",
  description:
    "PVsyst-grade yield, IRR, payback and EMI modelling that turns a solar quote into a financial case your customer can trust.",
};

const config: ProductPageConfig = {
  key: "finance",
  hero: {
    eyebrow: "Finance Analysis",
    title: (
      <>
        The numbers that make customers{" "}
        <span className="font-script text-gradient text-[1.15em] italic">say yes</span>.
      </>
    ),
    subtitle:
      "IRR, payback, 25-year ROI and EMI-vs-savings, modelled from real yield and tariffs — a financial case as polished as your design.",
    mock: <FinanceHeroMock />,
  },
  trio: {
    heading: "Financials your customer",
    accent: "actually believes.",
    items: [
      {
        icon: "Bolt",
        title: "Grounded in real yield",
        desc: "Returns are built on PVsyst-grade generation and your local tariff, not round numbers.",
      },
      {
        icon: "Sparkles",
        title: "Every financing path",
        desc: "Cash, loan or EMI — compare scenarios side by side with subsidy and depreciation applied.",
      },
      {
        icon: "FileText",
        title: "Bankable output",
        desc: "Export a clean cashflow and ROI sheet ready for lenders, CFOs and procurement teams.",
      },
    ],
  },
  rows: [
    {
      eyebrow: "Whole-life view",
      title: "25 years of cashflow, on one chart.",
      desc: "Model degradation, tariff escalation and O&M to show cumulative savings year by year — the moment payback happens is unmistakable.",
      bullets: [
        "Degradation & escalation modelled",
        "Payback marked on the curve",
        "Net 25-year benefit in one figure",
      ],
      mock: (
        <StatStrip
          items={[
            ["IRR", "21.4%"],
            ["Payback", "4.3 yrs"],
            ["25-yr ROI", "312%"],
          ]}
        />
      ),
    },
    {
      eyebrow: "Loan-ready",
      title: "EMI plans that beat the electricity bill.",
      desc: "Pull live rates from partner banks and show a monthly EMI that sits comfortably below the bill it replaces — the easiest yes in solar sales.",
      bullets: [
        "Multi-bank EMI comparison",
        "Subsidy & accelerated depreciation",
        "Exportable lender sheet",
      ],
      mock: (
        <ChecklistCard
          title="Finance summary"
          items={["EMI ₹6,250 / month", "Bill saved ₹9,840 / month", "Subsidy ₹78,000 applied", "Net positive from day one"]}
        />
      ),
    },
  ],
  cta: {
    title: "Turn every quote into a financial case.",
    subtitle: "We'll model one of your live projects end to end on the demo.",
  },
};

export default function FinancePage() {
  return <ProductPage config={config} />;
}
