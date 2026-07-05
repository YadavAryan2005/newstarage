"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { getProject, getWorkspace, saveWorkspace, type Project } from "@/lib/dashboardApi";
import { LoaderIcon } from "@/components/dashboard/icons";
import type { SavedDesign } from "@/components/dashboard/solar-layout/SolarDesignStudio";
import type { LatLng, SavedPanel } from "@/components/dashboard/solar-layout/types";

// The studio touches `window`/Three.js + Leaflet, so it must load client-only.
const SolarDesignStudio = dynamic(
  () => import("@/components/dashboard/solar-layout").then((m) => m.SolarDesignStudio),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
        <p className="text-sm font-semibold">Loading 3D design studio...</p>
      </div>
    ),
  }
);

export default function LayoutToolPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Latest panel results from the 3D editor, persisted on exit.
  const resultRef = useRef<{ panelCount: number; kW: number }>({ panelCount: 0, kW: 0 });
  // Latest location + traced roof from the studio, persisted when the user Saves.
  const designRef = useRef<{ searchQuery: string; mapCenter: [number, number] | null; polygon: LatLng[] }>(
    { searchQuery: "", mapCenter: null, polygon: [] }
  );
  // Latest placed 3D panels (the design layout) reported by the studio.
  const panelsRef = useRef<SavedPanel[]>([]);
  // Saved design restored into the studio on open (set once the workspace loads).
  const [initialDesign, setInitialDesign] = useState<SavedDesign | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        setLoading(true);
        const [p, ws] = await Promise.all([getProject(id), getWorkspace(id)]);
        setProject(p);
        const saved = ws.data.layout;
        if (saved) {
          if (saved.panelCount) {
            resultRef.current = {
              panelCount: saved.panelCount,
              kW: saved.systemSizeKw || p.capacityKw,
            };
          }
          const polygon = (saved.polygon as LatLng[]) || [];
          const panels = ((saved as { panels?: SavedPanel[] }).panels as SavedPanel[]) || [];
          designRef.current = {
            searchQuery: saved.searchQuery || "",
            mapCenter: saved.mapCenter ?? null,
            polygon,
          };
          panelsRef.current = panels;
          // Only pass a restore payload when there is something to restore.
          if (saved.searchQuery || saved.mapCenter || polygon.length > 0 || panels.length > 0) {
            setInitialDesign({
              searchQuery: saved.searchQuery || undefined,
              mapCenter: saved.mapCenter ?? null,
              polygon,
              panels,
            });
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load project");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  // Persist the current design (location + roof + panels). Returns false when
  // there's nothing worth saving yet. Throws on a real save failure.
  const persistDesign = async (): Promise<boolean> => {
    const { panelCount, kW } = resultRef.current;
    const { searchQuery, mapCenter, polygon } = designRef.current;
    const panels = panelsRef.current;
    // Nothing to save until a roof is traced or panels are placed.
    if (polygon.length < 3 && panelCount <= 0 && panels.length === 0) return false;
    await saveWorkspace(id, {
      layout: {
        searchQuery: searchQuery || project?.city || "",
        mapCenter,
        polygon,
        panels,
        panelCount: panelCount || panels.length,
        systemSizeKw: kW || project?.capacityKw || 0,
        snapshotImage: null,
        updatedAt: new Date().toISOString(),
      },
    });
    return true;
  };

  // Explicit Save button — persists without leaving the studio. Resolves to a
  // status the studio uses to flash "Saved" / "Nothing to save" / an error.
  const handleSave = async (): Promise<"saved" | "empty"> => {
    const didSave = await persistDesign();
    return didSave ? "saved" : "empty";
  };

  // Back never saves — the user must click Save explicitly. This just leaves.
  const handleExit = () => {
    router.push(`/dashboard/projects/${id}`);
  };

  if (loading || !project) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
        <p className="text-sm font-semibold">Loading layout tool...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <SolarDesignStudio
      onExit={handleExit}
      onSave={handleSave}
      initialDesign={initialDesign}
      onResult={(r) => {
        resultRef.current = r;
      }}
      onDesignChange={(d) => {
        designRef.current = d;
      }}
      onPanelsChange={(p) => {
        panelsRef.current = p;
      }}
    />
  );
}
