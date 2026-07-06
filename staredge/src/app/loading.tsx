import { LoaderIcon } from "@/components/dashboard/icons";

// Top-level fallback for routes without their own loading.tsx (marketing,
// auth, etc.) so every navigation gets an immediate, on-brand indicator.
export default function RootLoading() {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center">
      <LoaderIcon className="h-8 w-8 text-brand-green" />
    </div>
  );
}
