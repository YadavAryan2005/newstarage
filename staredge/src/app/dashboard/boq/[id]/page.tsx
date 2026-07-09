"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import BoqEditor from "@/components/dashboard/boq/BoqEditor";
import { ArrowLeftIcon } from "@/components/dashboard/icons";

export default function BoqEditorPage() {
  const params = useParams<{ id: string }>();
  return (
    <div className="space-y-4">
      <Link href="/dashboard/boq" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink print:hidden">
        <ArrowLeftIcon className="h-4 w-4" /> Back to BOQs
      </Link>
      <BoqEditor boqId={params.id} />
    </div>
  );
}
