"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  FolderIcon,
  ClipboardIcon,
  LayoutIcon,
  CalculatorIcon,
  TrendingUpIcon,
  FileTextIcon,
  ZapIcon,
} from "@/components/dashboard/icons";

// The tools that used to live as standalone redirect pages now render inside the
// project as tabs. Each tab is still its own route (so deep-links keep working),
// but this shared layout keeps the tab bar mounted across navigation — switching
// tools no longer feels like leaving the project. Ordered to match the PRD
// workflow: Overview → Site Survey → Design → BOQ → Finance → Quotation → Eng.
const TABS = [
  { seg: "", label: "Overview", Icon: FolderIcon },
  { seg: "survey", label: "Site Survey", Icon: ClipboardIcon },
  { seg: "layout", label: "Design", Icon: LayoutIcon },
  { seg: "boq", label: "BOQ", Icon: CalculatorIcon },
  { seg: "finance", label: "Finance", Icon: TrendingUpIcon },
  { seg: "quotation", label: "Quotation", Icon: FileTextIcon },
  { seg: "engineering", label: "Engineering", Icon: ZapIcon },
] as const;

export default function ProjectWorkspaceLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const id = params.id;
  const base = `/dashboard/projects/${id}`;

  const isActive = (seg: string) => {
    if (seg === "") return pathname === base;
    return pathname === `${base}/${seg}` || pathname.startsWith(`${base}/${seg}/`);
  };

  return (
    <div className="space-y-5">
      {/* Project tool tabs */}
      <div className="sticky top-0 z-20 -mx-4 border-b border-slate-100 bg-[#f5f8fb]/95 px-4 py-2 backdrop-blur md:-mx-6 md:px-6">
        <nav className="flex gap-1.5 overflow-x-auto">
          {TABS.map(({ seg, label, Icon }) => {
            const active = isActive(seg);
            const href = seg ? `${base}/${seg}` : base;
            return (
              <Link
                key={seg || "overview"}
                href={href}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-brand-gradient text-white shadow-[0_10px_24px_-12px_rgba(24,100,198,0.7)]"
                    : "text-muted hover:bg-slate-50 hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            );
          })}
        </nav>
      </div>

      {children}
    </div>
  );
}
