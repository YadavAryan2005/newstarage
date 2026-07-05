"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { SearchIcon } from "@/components/dashboard/icons";
import {
  getBrandsForBoqCategory,
  getBrandLogo,
  type BrandInfo,
} from "@/lib/brandDatabase";

// Compact brand dropdown: shows the selected brand's logo + name, opens a searchable
// list of brands (with logos) grouped by tier, and allows entering a custom brand name.
// Ported from mainstaredge's SolarBoqAppView so the new BOQ tool matches it.
export default function BoqBrandSelector({
  category,
  value,
  onChange,
}: {
  category: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);

  const options = useMemo<BrandInfo[]>(() => getBrandsForBoqCategory(category), [category]);
  const selected = options.find((o) => o.name === value);
  const isCustom = !!value && !selected;

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const tiers = useMemo(() => Array.from(new Set(options.map((o) => o.tier))), [options]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.name.toLowerCase().includes(q) || o.country.toLowerCase().includes(q)
    );
  }, [query, options]);

  return (
    <div ref={wrapperRef} className="relative w-44">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center gap-2 rounded-lg border bg-white px-2 py-1.5 text-xs font-bold transition-all ${
          open
            ? "border-brand-green ring-2 ring-brand-green/15"
            : "border-slate-200 hover:border-brand-green"
        }`}
      >
        {selected ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selected.logo || getBrandLogo(selected.name)}
              alt=""
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = getBrandLogo(selected.name);
              }}
              className="h-5 w-5 shrink-0 rounded border border-slate-200 bg-white object-contain"
            />
            <span className="flex-1 truncate text-left text-slate-700">{selected.name}</span>
          </>
        ) : isCustom ? (
          <>
            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-[9px] text-emerald-600">
              ✏️
            </div>
            <span className="flex-1 truncate text-left text-emerald-700">{value}</span>
          </>
        ) : (
          <span className="flex-1 text-left text-slate-400">Select brand</span>
        )}
        <ChevronDown className="h-2.5 w-2.5 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 flex max-h-80 w-64 flex-col rounded-xl border border-slate-200 bg-white shadow-2xl">
          <div className="border-b border-slate-100 bg-white p-2">
            <div className="relative">
              <SearchIcon className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-300" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search brand..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-7 pr-2 text-xs focus:border-brand-green focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1">
            {tiers.map((tier) => {
              const items = filtered.filter((o) => o.tier === tier);
              if (items.length === 0) return null;
              return (
                <div key={tier} className="mb-2">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    {tier}
                  </div>
                  {items.map((opt) => (
                    <button
                      key={`${tier}-${opt.name}`}
                      type="button"
                      onClick={() => {
                        onChange(opt.name);
                        setOpen(false);
                        setQuery("");
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
                        value === opt.name ? "bg-emerald-50" : "hover:bg-slate-50"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={opt.logo || getBrandLogo(opt.name)}
                        alt=""
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = getBrandLogo(opt.name);
                        }}
                        className="h-6 w-6 shrink-0 rounded border border-slate-200 bg-white object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-slate-800">{opt.name}</div>
                        <div className="truncate text-[10px] text-slate-400">{opt.country}</div>
                      </div>
                    </button>
                  ))}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="px-2 py-3 text-center text-xs text-slate-400">
                No matches{query ? ` for "${query}"` : ""}.
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 p-2">
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-slate-400">
              ✏️ Or enter custom
            </label>
            <input
              type="text"
              value={isCustom ? value : ""}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Custom brand name..."
              className="w-full rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs font-bold text-amber-800 placeholder:font-normal placeholder:text-amber-600 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
