import type { Metadata } from "next";
import ProductPage, { type ProductPageConfig } from "@/components/product/ProductPage";
import { ProjectsHeroMock, StatStrip, ChecklistCard } from "@/components/product/mocks";

export const metadata: Metadata = {
  title: "Projects — Staredge",
  description:
    "Organize and manage your entire solar business — every client, site and deal in one place, from first enquiry to a signed, commissioned project.",
};

const config: ProductPageConfig = {
  key: "projects",
  hero: {
    eyebrow: "Projects",
    title: (
      <>
        Organize and manage your{" "}
        <span className="font-script text-gradient text-[1.15em] italic">whole</span> business.
      </>
    ),
    subtitle:
      "Every client, site and deal in one workspace. See your entire pipeline at a glance — capacity, value and stage — so nothing slips between the cracks.",
    mock: <ProjectsHeroMock />,
  },
  trio: {
    heading: "One home for",
    accent: "every project.",
    items: [
      {
        icon: "Briefcase",
        title: "All work in one place",
        desc: "Clients, sites, designs, proposals and payments — linked to the project they belong to.",
      },
      {
        icon: "Layers",
        title: "Pipeline at a glance",
        desc: "Filter by stage, capacity or value and know exactly where your business stands today.",
      },
      {
        icon: "Users",
        title: "Your team, aligned",
        desc: "Assign owners, share updates and keep sales, design and ops working off one truth.",
      },
    ],
  },
  rows: [
    {
      eyebrow: "See the whole board",
      title: "Your entire business, on a single screen.",
      desc: "Track capacity, value and stage across every live project — spot what's stuck, forecast the month, and give your team one place to look.",
      bullets: [
        "Live pipeline value & capacity",
        "Filter by stage, city or owner",
        "No spreadsheets, no duplicate data",
      ],
      mock: (
        <StatStrip
          items={[
            ["Active projects", "128"],
            ["Pipeline value", "₹52.7L"],
            ["Win rate", "34%"],
          ]}
        />
      ),
    },
    {
      eyebrow: "Everything connected",
      title: "Design, proposal and payments — under one project.",
      desc: "Open a project and see its design, latest proposal, BOQ and payment status together. No more hunting across tools to answer a customer.",
      bullets: [
        "Design, proposal & BOQ in one view",
        "Payment status per project",
        "Full history and documents attached",
      ],
      mock: (
        <ChecklistCard
          title="Mehta Residence · 7.2 kWp"
          items={["Design attached", "Proposal v3 sent", "BOQ generated", "Advance received"]}
        />
      ),
    },
  ],
  cta: {
    title: "Bring your whole business into one place.",
    subtitle: "See how Staredge organizes every client and project on a live demo.",
  },
};

export default function ProjectsPage() {
  return <ProductPage config={config} />;
}
