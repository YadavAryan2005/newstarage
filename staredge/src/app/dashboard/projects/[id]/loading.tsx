import { LoaderIcon } from "@/components/dashboard/icons";

// Fallback for the project workspace + its tool sub-routes (boq/finance/layout/
// quotation), which are dynamic and benefit most from an instant loader.
export default function ProjectWorkspaceLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="skeleton h-9 w-9 rounded-xl" />
        <div className="space-y-2">
          <div className="skeleton h-6 w-64 rounded-lg" />
          <div className="skeleton h-4 w-40 rounded-md" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="skeleton h-64 rounded-2xl lg:col-span-2" />
        <div className="space-y-4">
          <div className="skeleton h-28 rounded-2xl" />
          <div className="skeleton h-28 rounded-2xl" />
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 pt-1 text-sm font-semibold text-muted">
        <LoaderIcon className="h-4 w-4 text-brand-green" /> Loading workspace…
      </div>
    </div>
  );
}
