/**
 * Central registry of Staredge product modules.
 * Drives the Navbar mega-menu and each product route.
 */
export type ProductKey =
  | "design"
  | "proposals"
  | "boq"
  | "finance"
  | "project-management";

export type ProductMeta = {
  key: ProductKey;
  href: string;
  /** short label for nav */
  name: string;
  /** one-line nav description */
  tagline: string;
  /** icon name from components/icons */
  icon:
    | "Compass"
    | "Sparkles"
    | "FileText"
    | "Bolt"
    | "GitBranch";
};

export const PRODUCTS: ProductMeta[] = [
  {
    key: "design",
    href: "/design",
    name: "3D Design Tool",
    tagline: "Lay panels on real rooftops in minutes",
    icon: "Compass",
  },
  {
    key: "proposals",
    href: "/proposals",
    name: "Proposal Engine",
    tagline: "Branded, finance-ready proposals fast",
    icon: "Sparkles",
  },
  {
    key: "boq",
    href: "/boq",
    name: "BOQ & Costing",
    tagline: "Auto bill of quantities with live pricing",
    icon: "FileText",
  },
  {
    key: "finance",
    href: "/finance",
    name: "Finance Analysis",
    tagline: "ROI, payback & EMI your customers trust",
    icon: "Bolt",
  },
  {
    key: "project-management",
    href: "/project-management",
    name: "Project Management",
    tagline: "Signature to commissioning, connected",
    icon: "GitBranch",
  },
];

export const productByKey = (key: ProductKey) =>
  PRODUCTS.find((p) => p.key === key)!;
