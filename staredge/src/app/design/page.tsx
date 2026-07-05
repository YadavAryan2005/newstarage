import type { Metadata } from "next";
import ProductPage, { type ProductPageConfig } from "@/components/product/ProductPage";
import { DesignHeroMock, StatStrip, ChecklistCard } from "@/components/product/mocks";

export const metadata: Metadata = {
  title: "3D Design Tool — Staredge",
  description:
    "Design real rooftops in 3D on satellite imagery. Drag, tilt and orient panels, auto-detect shading, and get instant yield — in minutes.",
};

const config: ProductPageConfig = {
  key: "design",
  hero: {
    eyebrow: "3D Design Tool",
    title: (
      <>
        Design real rooftops in{" "}
        <span className="font-script text-gradient text-[1.15em] italic">3D</span>, in minutes.
      </>
    ),
    subtitle:
      "Drop an address, trace the roof on live satellite imagery, and lay panels with real tilt, azimuth and shading. No CAD skills, no separate software.",
    mock: <DesignHeroMock />,
  },
  trio: {
    heading: "Everything you need to design",
    accent: "with confidence.",
    items: [
      {
        icon: "Compass",
        title: "Satellite-accurate",
        desc: "Trace roofs on real imagery with auto-scaled measurements and true panel geometry.",
      },
      {
        icon: "Bolt",
        title: "Instant shading & yield",
        desc: "Per-panel shading analysis from 9 AM to 4 PM and PVsyst-grade annual yield, live.",
      },
      {
        icon: "Layers",
        title: "Obstruction-aware",
        desc: "Auto-detect chimneys, vents and trees, then route strings around them automatically.",
      },
    ],
  },
  rows: [
    {
      eyebrow: "Built for speed",
      title: "From address to layout in under 5 minutes.",
      desc: "Snap roof edges, set keep-outs, and let the auto-layout engine fill every usable square metre at the optimal tilt for your latitude.",
      bullets: [
        "Auto-fill panels with one click",
        "Drag, rotate and tilt any array",
        "Real-time kWp and panel count",
      ],
      mock: (
        <StatStrip
          items={[
            ["Panels placed", "30"],
            ["System size", "9.0 kWp"],
            ["Solar access", "96.4%"],
          ]}
        />
      ),
    },
    {
      eyebrow: "Design to proposal",
      title: "Your design flows straight into everything else.",
      desc: "The moment a layout is final, its kWp, yield and BOM push into proposals, costing and project tracking — no re-entry, no mismatch.",
      bullets: [
        "One source of truth across modules",
        "Versioned designs, never lost",
        "Share a 3D view with your customer",
      ],
      mock: (
        <ChecklistCard
          title="Design handoff"
          items={[
            "Layout finalised — 9.0 kWp",
            "Yield report generated",
            "BOQ auto-populated",
            "Proposal draft created",
          ]}
        />
      ),
    },
  ],
  cta: {
    title: "See your roofs designed live.",
    subtitle: "Bring a real project to a 45-minute demo and we'll design it on the call.",
  },
};

export default function DesignPage() {
  return <ProductPage config={config} />;
}
