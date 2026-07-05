import type { Metadata } from "next";
import ProductPage, { type ProductPageConfig } from "@/components/product/ProductPage";
import { ProjectHeroMock, StatStrip, ChecklistCard } from "@/components/product/mocks";

export const metadata: Metadata = {
  title: "Project Management — Staredge",
  description:
    "Track every solar project from signature to commissioning — milestones, approvals, payments and BOQ, connected in one board.",
};

const config: ProductPageConfig = {
  key: "project-management",
  hero: {
    eyebrow: "Project Management",
    title: (
      <>
        Signature to commissioning,{" "}
        <span className="font-script text-gradient text-[1.15em] italic">connected</span>.
      </>
    ),
    subtitle:
      "Every project on one board — site survey, design, procurement, installation and commissioning, with milestones, approvals and payments tracked end to end.",
    mock: <ProjectHeroMock />,
  },
  trio: {
    heading: "Run every install",
    accent: "without the chaos.",
    items: [
      {
        icon: "GitBranch",
        title: "Stage-by-stage board",
        desc: "See every project's exact stage at a glance, from first site visit to grid connection.",
      },
      {
        icon: "FileText",
        title: "Milestones & approvals",
        desc: "Gate each stage on the right sign-off, with documents and photos attached in place.",
      },
      {
        icon: "Bolt",
        title: "Payments in sync",
        desc: "Link payment schedules to milestones so collections move the moment work is done.",
      },
    ],
  },
  rows: [
    {
      eyebrow: "Nothing slips",
      title: "Every milestone, owner and due date in one view.",
      desc: "Assign tasks, set dependencies and get nudged before anything goes overdue — so projects move on time and nobody chases status over WhatsApp.",
      bullets: [
        "Owners and due dates per task",
        "Automatic overdue alerts",
        "Site photos and docs in place",
      ],
      mock: (
        <StatStrip
          items={[
            ["Active", "128"],
            ["On time", "92%"],
            ["Avg. cycle", "19 days"],
          ]}
        />
      ),
    },
    {
      eyebrow: "Cash flow clarity",
      title: "Payments that follow the work.",
      desc: "Tie each payment stage to a milestone. When installation clears, the collection task fires automatically — your cash flow tracks your delivery.",
      bullets: [
        "Milestone-linked payment schedule",
        "Auto-raised collection tasks",
        "Live commissioning dashboard",
      ],
      mock: (
        <ChecklistCard
          title="Mehta Residence · 7.2 kWp"
          items={["Survey complete", "Design approved", "Installation in progress", "Final payment pending"]}
        />
      ),
    },
  ],
  cta: {
    title: "Bring every project into one board.",
    subtitle: "See how Staredge connects your funnel to your field on a live demo.",
  },
};

export default function ProjectManagementPage() {
  return <ProductPage config={config} />;
}
