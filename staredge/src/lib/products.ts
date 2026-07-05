/**
 * Central registry of Staredge product modules.
 * Drives the Navbar mega-menu and each product route.
 */
export type ProductKey =
  | "design"
  | "proposals"
  | "boq"
  | "finance"
  | "project-management"
  | "projects"
  | "tasks"
  | "books";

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
    | "GitBranch"
    | "Layers"
    | "Users"
    | "Check"
    | "Briefcase"
    | "Book";
};

export const PRODUCTS: ProductMeta[] = [
  {
    key: "projects",
    href: "/projects",
    name: "Projects",
    tagline: "Organize and manage your business",
    icon: "Briefcase",
  },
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
  {
    key: "tasks",
    href: "/tasks",
    name: "Tasks",
    tagline: "Stay on top of your tasks",
    icon: "Check",
  },
  {
    key: "books",
    href: "/books",
    name: "Books",
    tagline: "Eliminate hidden project costs",
    icon: "Book",
  },
];

export const productByKey = (key: ProductKey) =>
  PRODUCTS.find((p) => p.key === key)!;
