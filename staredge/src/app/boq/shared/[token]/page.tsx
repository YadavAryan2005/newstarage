"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getSharedBoq, type Boq } from "@/lib/boqApi";
import BoqDocument from "@/components/dashboard/boq/BoqDocument";
import { LoaderIcon, PrinterIcon } from "@/components/dashboard/icons";

// Public, standalone BOQ document (PRD §10) — viewable via the shareable link
// without an account. Read-only; supports print / save-as-PDF.
export default function SharedBoqPage() {
  const params = useParams<{ token: string }>();
  const [boq, setBoq] = useState<Boq | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params.token) return;
    (async () => {
      try {
        setBoq(await getSharedBoq(params.token));
      } catch (err) {
        setError(err instanceof Error ? err.message : "This BOQ link is invalid or has been revoked.");
      } finally {
        setLoading(false);
      }
    })();
  }, [params.token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-400">
        <LoaderIcon className="h-8 w-8 text-brand-green" />
      </div>
    );
  }
  if (error || !boq) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-4xl justify-end px-4 print:hidden">
        <button onClick={() => window.print()} className="btn-primary text-sm">
          <PrinterIcon className="h-4 w-4" /> Print / Save PDF
        </button>
      </div>
      <div className="px-4">
        <BoqDocument boq={boq} />
      </div>
    </div>
  );
}
