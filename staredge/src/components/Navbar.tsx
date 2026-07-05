"use client";

import { useState } from "react";
import Link from "next/link";
import Logo from "./Logo";
import { ArrowRight, ChevronDown, Briefcase, FileText, Compass, Check, GitBranch, Book } from "./icons";
import { openCalendly } from "@/lib/calendly";

// Software mega-menu — single-column list mirroring the reference layout.
const SOFTWARE_MENU = [
  { label: "Projects", desc: "Organize and manage your business.", href: "/projects", Icon: Briefcase },
  { label: "Proposals", desc: "Create stunning proposals in a flash.", href: "/proposals", Icon: FileText },
  { label: "Design", desc: "The easiest and fastest solar design.", href: "/design", Icon: Compass },
  { label: "Tasks", desc: "Stay on top of your tasks.", href: "/tasks", Icon: Check },
  { label: "Project Management", desc: "The complete solar project workspace.", href: "/project-management", Icon: GitBranch },
  { label: "Books", desc: "Eliminate hidden project costs.", href: "/books", Icon: Book },
];

const SIMPLE_LINKS = [
  { label: "Procurement", href: "/#features" },
  { label: "Pricing", href: "/#pricing" },
  { label: "Customers", href: "/#testimonials" },
  { label: "Blogs", href: "/#testimonials" },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [softwareOpen, setSoftwareOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/60 bg-paper/80 backdrop-blur-md">
      <nav className="section-shell flex h-[72px] items-center justify-between">
        <Link href="/" aria-label="Staredge home">
          <Logo />
        </Link>

        {/* center links */}
        <ul className="hidden items-center gap-8 lg:flex">
          {/* Software mega-menu */}
          <li
            className="relative"
            onMouseEnter={() => setSoftwareOpen(true)}
            onMouseLeave={() => setSoftwareOpen(false)}
          >
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[0.95rem] font-medium text-ink/80 transition-colors hover:text-ink"
              aria-expanded={softwareOpen}
            >
              Software
              <ChevronDown
                width={15}
                height={15}
                className={`transition-transform ${softwareOpen ? "rotate-180" : ""}`}
              />
            </button>

            {softwareOpen && (
              <div className="absolute left-1/2 top-full w-[22rem] -translate-x-1/2 pt-3">
                <div className="flex flex-col gap-1 rounded-2xl border border-slate-200/70 bg-white p-3 shadow-xl">
                  {SOFTWARE_MENU.map((item) => {
                    const Icon = item.Icon;
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-blue-50"
                      >
                        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-ink transition-colors group-hover:bg-blue-100 group-hover:text-brand-blue">
                          <Icon width={18} height={18} />
                        </span>
                        <span>
                          <span className="block font-semibold text-ink">{item.label}</span>
                          <span className="block text-sm leading-snug text-muted">{item.desc}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </li>

          {SIMPLE_LINKS.map((link) => (
            <li key={link.label}>
              <Link
                href={link.href}
                className="text-[0.95rem] font-medium text-ink/80 transition-colors hover:text-ink"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* right actions */}
        <div className="hidden items-center gap-6 lg:flex">
          <Link href="/login" className="text-[0.95rem] font-medium text-ink/80 hover:text-ink">
            Customer Login
          </Link>
          <button type="button" onClick={() => openCalendly()} className="btn-primary text-sm">
            Schedule Demo <ArrowRight />
          </button>
        </div>

        {/* mobile toggle */}
        <button
          type="button"
          aria-label="Toggle menu"
          onClick={() => setMobileOpen((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 lg:hidden"
        >
          <span className="flex flex-col gap-1.5">
            <span className="block h-0.5 w-5 bg-ink" />
            <span className="block h-0.5 w-5 bg-ink" />
            <span className="block h-0.5 w-5 bg-ink" />
          </span>
        </button>
      </nav>

      {/* mobile menu */}
      {mobileOpen && (
        <div className="border-t border-slate-200/60 bg-paper lg:hidden">
          <div className="section-shell flex flex-col gap-1 py-4">
            <p className="px-2 pt-2 font-mono text-xs uppercase tracking-wider text-muted">Software</p>
            {SOFTWARE_MENU.map((item) => {
              const Icon = item.Icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-100"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-ink">
                    <Icon width={16} height={16} />
                  </span>
                  <span className="font-medium text-ink">{item.label}</span>
                </Link>
              );
            })}
            <div className="mt-2 border-t border-slate-200/60 pt-2">
              {SIMPLE_LINKS.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-2 py-2.5 font-medium text-ink/80 hover:bg-slate-100"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-2 py-2.5 font-medium text-ink/80 hover:bg-slate-100"
              >
                Customer Login
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openCalendly();
                }}
                className="btn-primary mt-2 w-full justify-center"
              >
                Schedule Demo <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
