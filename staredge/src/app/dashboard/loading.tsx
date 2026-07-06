import { LoaderIcon } from "@/components/dashboard/icons";

// Route-level fallback shown instantly while a dashboard page/segment loads,
// so navigation feels immediate instead of blank. Mirrors the common page
// shape (header + stat cards + card grid) with shimmer skeletons.
export default function DashboardLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <div className="skeleton h-7 w-56 rounded-lg" />
          <div className="skeleton h-4 w-72 rounded-md" />
        </div>
        <div className="skeleton h-10 w-32 rounded-xl" />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="skeleton h-3 w-20 rounded" />
            <div className="skeleton mt-2 h-7 w-24 rounded" />
          </div>
        ))}
      </div>

      {/* Content grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div className="skeleton h-5 w-32 rounded" />
              <div className="skeleton h-5 w-16 rounded-full" />
            </div>
            <div className="skeleton h-16 w-full rounded-xl" />
            <div className="skeleton h-3 w-40 rounded" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-2 pt-1 text-sm font-semibold text-muted">
        <LoaderIcon className="h-4 w-4 text-brand-green" /> Loading…
      </div>
    </div>
  );
}
