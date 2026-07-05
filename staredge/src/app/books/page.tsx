import type { Metadata } from "next";
import ProductPage, { type ProductPageConfig } from "@/components/product/ProductPage";
import { BooksHeroMock, StatStrip, ChecklistCard } from "@/components/product/mocks";

export const metadata: Metadata = {
  title: "Books — Staredge",
  description:
    "Eliminate hidden project costs. Track income, expenses and margin per solar project so you always know what each install actually earns.",
};

const config: ProductPageConfig = {
  key: "books",
  hero: {
    eyebrow: "Books",
    title: (
      <>
        Eliminate hidden{" "}
        <span className="font-script text-gradient text-[1.15em] italic">project</span> costs.
      </>
    ),
    subtitle:
      "Track income, expenses and margin on every project — materials, labour, subsidies and payments in one ledger — so you always know what each install actually earns.",
    mock: <BooksHeroMock />,
  },
  trio: {
    heading: "Know your",
    accent: "true margin.",
    items: [
      {
        icon: "Book",
        title: "Per-project ledger",
        desc: "Every cost and payment booked against the project it belongs to — no more guesswork.",
      },
      {
        icon: "Bolt",
        title: "Costs flow from BOQ",
        desc: "Material costs pull straight from your BOQ and live pricing, so your books stay accurate.",
      },
      {
        icon: "FileText",
        title: "Margin, not just revenue",
        desc: "See net profit after every expense — spot the hidden costs eating your margin early.",
      },
    ],
  },
  rows: [
    {
      eyebrow: "Nothing hidden",
      title: "Every rupee in and out, per project.",
      desc: "Materials, labour, logistics, subsidies and customer payments — all booked against the project, so a healthy-looking deal never turns into a surprise loss.",
      bullets: [
        "Income & expenses in one ledger",
        "Costs auto-pulled from BOQ",
        "Live net-profit per project",
      ],
      mock: (
        <StatStrip
          items={[
            ["Avg. margin", "18%"],
            ["Tracked / project", "100%"],
            ["Cost leaks caught", "₹0"],
          ]}
        />
      ),
    },
    {
      eyebrow: "Books that balance",
      title: "From quotation to closing, fully reconciled.",
      desc: "Match payments to milestones, flag overdue collections and close each project with a clean profit-and-loss you can trust at review time.",
      bullets: [
        "Payments matched to milestones",
        "Overdue collections flagged",
        "Clean per-project P&L",
      ],
      mock: (
        <ChecklistCard
          title="Mehta Residence · P&L"
          items={["Revenue booked", "Material cost logged", "Labour cost logged", "Net profit ₹1,25,600"]}
        />
      ),
    },
  ],
  cta: {
    title: "Stop guessing your margins.",
    subtitle: "See how Staredge keeps every project's books clean on a live demo.",
  },
};

export default function BooksPage() {
  return <ProductPage config={config} />;
}
