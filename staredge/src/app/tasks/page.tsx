import type { Metadata } from "next";
import ProductPage, { type ProductPageConfig } from "@/components/product/ProductPage";
import { TasksHeroMock, StatStrip, ChecklistCard } from "@/components/product/mocks";

export const metadata: Metadata = {
  title: "Tasks — Staredge",
  description:
    "Stay on top of your solar tasks — surveys, follow-ups, approvals and installs, assigned with owners and due dates so nothing falls through.",
};

const config: ProductPageConfig = {
  key: "tasks",
  hero: {
    eyebrow: "Tasks",
    title: (
      <>
        Stay on top of{" "}
        <span className="font-script text-gradient text-[1.15em] italic">every</span> task.
      </>
    ),
    subtitle:
      "Surveys, follow-ups, approvals and installs — assigned with owners and due dates, tied to the project they belong to, so nothing falls through the cracks.",
    mock: <TasksHeroMock />,
  },
  trio: {
    heading: "Work that",
    accent: "never slips.",
    items: [
      {
        icon: "Check",
        title: "Owners & due dates",
        desc: "Every task has a clear owner and deadline — so the whole team knows what's next.",
      },
      {
        icon: "Bolt",
        title: "Automatic reminders",
        desc: "Get nudged before anything goes overdue, on WhatsApp or email — no manual chasing.",
      },
      {
        icon: "GitBranch",
        title: "Tied to the project",
        desc: "Each task links to its project and stage, so context is always one click away.",
      },
    ],
  },
  rows: [
    {
      eyebrow: "Nothing forgotten",
      title: "Your whole day, prioritised for you.",
      desc: "Site visits, callbacks, approvals and orders in one list — sorted by due date and priority so your team always works on what matters most.",
      bullets: [
        "Today, upcoming & overdue views",
        "Assign to any team member",
        "Priority and due-date sorting",
      ],
      mock: (
        <StatStrip
          items={[
            ["Tasks today", "12"],
            ["On time", "94%"],
            ["Overdue", "1"],
          ]}
        />
      ),
    },
    {
      eyebrow: "Stay accountable",
      title: "Follow-ups that actually happen.",
      desc: "Turn every site visit and proposal into a follow-up task automatically. Reminders fire on time, and completed work checks itself off across the project.",
      bullets: [
        "Auto-created follow-ups",
        "Timely WhatsApp & email nudges",
        "Progress synced to the project",
      ],
      mock: (
        <ChecklistCard
          title="Today · 5 tasks"
          items={["Site survey — Mehta", "Upload roof photos", "Send revised proposal", "Order mounting structure"]}
        />
      ),
    },
  ],
  cta: {
    title: "Give your team one to-do list.",
    subtitle: "See how Staredge keeps every follow-up and install on track on a live demo.",
  },
};

export default function TasksPage() {
  return <ProductPage config={config} />;
}
