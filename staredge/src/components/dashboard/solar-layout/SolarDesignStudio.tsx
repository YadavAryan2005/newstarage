'use client';
import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  Sun, ChevronLeft, Layers, Box, MapPin, Search, MousePointer2, Crosshair,
  CheckCircle, Trash2, Move, Pencil, Undo2, Redo2, Save, Loader2,
} from 'lucide-react';
import { ThreeDEditor } from './ThreeDEditor';
import { SolarDesignMap } from './SolarDesignMap';
import { ReslinkDesignLegend } from './ReslinkDesignLegend';
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_SEARCH,
  DESIGN_SITE_BUFFER_M,
} from './constants';
import {
  computeSiteContextPolygon,
  latLngToLocalPoints,
  polygonAreaM2,
} from './polygonGeometry';
import type { LatLng, SavedPanel } from './types';

/** Serializable design state persisted per project and restored on reopen. */
export interface SavedDesign {
  searchQuery?: string;
  mapCenter?: [number, number] | null;
  polygon?: LatLng[];
  /** Placed 3D panels (the design layout), rebuilt in the 3D editor on reopen. */
  panels?: SavedPanel[];
}

interface SolarDesignStudioProps {
  onExit: () => void;
  /** Bubbles up placed-panel results from the 3D editor for persistence. */
  onResult?: (result: { panelCount: number; kW: number }) => void;
  /** Previously saved design (location + traced roof) to restore on open. */
  initialDesign?: SavedDesign | null;
  /** Fires whenever the location/roof design changes so the page can persist it. */
  onDesignChange?: (design: {
    searchQuery: string;
    mapCenter: [number, number];
    polygon: LatLng[];
  }) => void;
  /** Fires whenever the placed 3D panels change so the page can persist them. */
  onPanelsChange?: (panels: SavedPanel[]) => void;
  /**
   * Explicit Save. Resolves "saved" when persisted or "empty" when there's
   * nothing to save yet; rejects on a real failure. Enables the Save button.
   */
  onSave?: () => Promise<"saved" | "empty">;
}

type SaveState = "idle" | "saving" | "saved" | "empty" | "error";

interface PlaceSuggestion {
  label: string;
  lat: number;
  lon: number;
}

function latLngArraysEqual(a: LatLng[], b: LatLng[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((p, i) => p.lat === b[i].lat && p.lng === b[i].lng);
}

/**
 * Reslink-style flow (https://reslink.in/design/share/…):
 * 1. Satellite map + search
 * 2. Trace roof → white building + cyan site margin
 * 3. Open 3D panel (map stays visible on top) → place panels
 */
export function SolarDesignStudio({
  onExit,
  onResult,
  initialDesign,
  onDesignChange,
  onPanelsChange,
  onSave,
}: SolarDesignStudioProps) {
  // Restore any previously saved location + roof so the design is editable on reopen.
  const restoredPolygon = initialDesign?.polygon ?? [];
  // Latest placed 3D panels, seeded from the saved design and updated as the
  // 3D editor reports changes. Passed back into the editor so toggling 3D
  // off/on keeps in-session work, and read by the page at save time.
  const panelsRef = useRef<SavedPanel[]>(initialDesign?.panels ?? []);
  const [show3D, setShow3D] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialDesign?.searchQuery || DEFAULT_SEARCH);
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const searchBoxRef = useRef<HTMLFormElement>(null);
  // Skip the very first debounced fetch (prefilled default query) and the value
  // change that fires right after a suggestion is picked.
  const skipSuggestFetch = useRef(true);
  const [designMode, setDesignMode] = useState<'navigate' | 'draw' | 'edit'>('navigate');
  const [polygon, setPolygon] = useState<LatLng[]>(restoredPolygon);
  const [undoStack, setUndoStack] = useState<LatLng[][]>([]);
  const [redoStack, setRedoStack] = useState<LatLng[][]>([]);
  const [mapCenter, setMapCenter] = useState<[number, number]>(
    initialDesign?.mapCenter ?? DEFAULT_MAP_CENTER
  );
  // A restored roof (3+ corners) opens ready-to-edit rather than blank.
  const [boundaryReady, setBoundaryReady] = useState(restoredPolygon.length >= 3);
  const polygonRef = useRef(polygon);

  useEffect(() => {
    polygonRef.current = polygon;
  }, [polygon]);

  // Report the serializable design (location + roof) upward whenever it changes,
  // so the project page can persist it on exit.
  useEffect(() => {
    onDesignChange?.({ searchQuery, mapCenter, polygon });
  }, [searchQuery, mapCenter, polygon, onDesignChange]);

  // Explicit Save button state + transient "Saved" / "Nothing to save" feedback.
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const saveResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (saveResetRef.current) clearTimeout(saveResetRef.current); }, []);

  const handleSaveClick = useCallback(async () => {
    if (!onSave || saveState === 'saving') return;
    setSaveState('saving');
    if (saveResetRef.current) clearTimeout(saveResetRef.current);
    try {
      const result = await onSave();
      setSaveState(result === 'saved' ? 'saved' : 'empty');
    } catch {
      setSaveState('error');
    }
    // Flash the result, then return the button to its idle label.
    saveResetRef.current = setTimeout(() => setSaveState('idle'), 2200);
  }, [onSave, saveState]);

  const resetDrawHistory = useCallback(() => {
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const handlePolygonChange = useCallback(
    (next: LatLng[]) => {
      const prev = polygonRef.current;
      if (latLngArraysEqual(prev, next)) return;

      if (designMode === 'draw') {
        setUndoStack((stack) => [...stack, prev]);
        setRedoStack([]);
      }
      setPolygon(next);
      if (next.length < 3) setBoundaryReady(false);
    },
    [designMode]
  );

  const undoDraw = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const prev = stack[stack.length - 1];
      setRedoStack((redo) => [...redo, polygonRef.current]);
      setPolygon(prev);
      if (prev.length < 3) setBoundaryReady(false);
      return stack.slice(0, -1);
    });
  }, []);

  const redoDraw = useCallback(() => {
    setRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const next = stack[stack.length - 1];
      setUndoStack((undo) => [...undo, polygonRef.current]);
      setPolygon(next);
      if (next.length < 3) setBoundaryReady(false);
      return stack.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    if (designMode !== 'draw') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      if (e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undoDraw();
      } else if ((e.key === 'z' && e.shiftKey) || e.key === 'y') {
        e.preventDefault();
        redoDraw();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [designMode, undoDraw, redoDraw]);

  const contextPolygon = useMemo(
    () => (polygon.length >= 3 ? computeSiteContextPolygon(polygon, DESIGN_SITE_BUFFER_M) : []),
    [polygon]
  );

  const roofAreaM2 = useMemo(() => {
    const outer = latLngToLocalPoints(polygon);
    return outer ? polygonAreaM2(outer.pts) : 0;
  }, [polygon]);

  const mapPreviewCenter = useMemo((): [number, number] => {
    if (polygon.length === 0) return mapCenter;
    const lat = polygon.reduce((s, p) => s + p.lat, 0) / polygon.length;
    const lng = polygon.reduce((s, p) => s + p.lng, 0) / polygon.length;
    return [lat, lng];
  }, [polygon, mapCenter]);

  // Debounced place autocomplete (OpenStreetMap Nominatim, scoped to India).
  useEffect(() => {
    if (skipSuggestFetch.current) {
      skipSuggestFetch.current = false;
      return;
    }
    const q = searchQuery.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=0&limit=6&countrycodes=in&q=${encodeURIComponent(q)}`,
          { signal: controller.signal, headers: { 'Accept-Language': 'en' } }
        );
        const data = (await res.json()) as { lat: string; lon: string; display_name: string }[];
        setSuggestions(
          (data ?? []).map((d) => ({
            label: d.display_name,
            lat: parseFloat(d.lat),
            lon: parseFloat(d.lon),
          }))
        );
        setActiveIdx(-1);
        setShowSuggestions(true);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') console.error(err);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Dismiss the dropdown when clicking outside the search box.
  useEffect(() => {
    const onDocPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onDocPointerDown);
    return () => document.removeEventListener('mousedown', onDocPointerDown);
  }, []);

  const selectSuggestion = (s: PlaceSuggestion) => {
    skipSuggestFetch.current = true;
    setSearchQuery(s.label);
    setSuggestions([]);
    setShowSuggestions(false);
    setActiveIdx(-1);
    setMapCenter([s.lat, s.lon]);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    // Enter selects the highlighted suggestion, or the first one if none is highlighted.
    if (showSuggestions && activeIdx >= 0 && suggestions[activeIdx]) {
      selectSuggestion(suggestions[activeIdx]);
      return;
    }
    if (suggestions.length > 0) {
      selectSuggestion(suggestions[0]);
      return;
    }
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(searchQuery)}`
      );
      const data = (await res.json()) as { lat: string; lon: string }[];
      if (data?.length > 0) {
        setMapCenter([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
      } else {
        alert('Location not found.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
      setShowSuggestions(false);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const completeDrawing = useCallback(() => {
    if (polygon.length < 3) {
      setPolygon([]);
      setBoundaryReady(false);
      resetDrawHistory();
      return;
    }
    setDesignMode('navigate');
    setBoundaryReady(true);
    resetDrawHistory();
  }, [polygon.length, resetDrawHistory]);

  const clearPolygon = () => {
    setPolygon([]);
    setBoundaryReady(false);
    setShow3D(false);
    setDesignMode('navigate');
    resetDrawHistory();
  };

  const open3DDesigner = () => {
    if (polygon.length < 3) return;
    setShow3D(true);
  };

  const mapDesignMode = designMode === 'edit' ? 'navigate' : designMode;

  return (
    <div className="fixed inset-0 z-[2000] flex flex-col bg-neutral-950 text-neutral-100 font-sans overflow-hidden">
      <header className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 bg-white border-b border-slate-200 z-[1001] shrink-0 text-[#0d162f]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 shrink-0"
          >
            <ChevronLeft size={14} />
            Back
          </button>
          <Sun className="text-[#22b85a] w-5 h-5 shrink-0" />
          <span className="font-bold text-sm sm:text-base truncate">Solar Design</span>
        </div>
        <form
          onSubmit={handleSearch}
          ref={searchBoxRef}
          className="relative flex flex-1 max-w-md mx-1 sm:mx-4"
        >
          <div className="flex items-center w-full px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 focus-within:border-[#22b85a]">
            <MapPin size={16} className="text-[#22b85a] mr-1.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search address or pincode…"
              autoComplete="off"
              className="bg-transparent border-none outline-none text-xs sm:text-sm w-full text-[#0d162f] placeholder-slate-400"
            />
            <button type="submit" className="ml-1 text-slate-500 hover:text-[#22b85a]" disabled={isSearching}>
              <Search size={16} />
            </button>
          </div>
          {showSuggestions && suggestions.length > 0 && (
            <ul className="absolute left-0 right-0 top-full mt-1 max-h-72 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl z-[1100]">
              {suggestions.map((s, i) => (
                <li key={`${s.lat}-${s.lon}-${i}`}>
                  <button
                    type="button"
                    onClick={() => selectSuggestion(s)}
                    onMouseEnter={() => setActiveIdx(i)}
                    className={`flex w-full items-start gap-2 px-3 py-2 text-left text-xs leading-snug ${
                      i === activeIdx ? 'bg-emerald-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <MapPin size={13} className="mt-0.5 shrink-0 text-[#22b85a]" />
                    <span className="text-[#0d162f] line-clamp-2">{s.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>

        {onSave && (
          <button
            type="button"
            onClick={handleSaveClick}
            disabled={saveState === 'saving'}
            title="Save design"
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold shrink-0 transition-colors disabled:opacity-70 ${
              saveState === 'saved'
                ? 'bg-emerald-100 text-emerald-700'
                : saveState === 'error'
                  ? 'bg-rose-100 text-rose-700'
                  : saveState === 'empty'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-[#22b85a] text-white hover:bg-[#1ea34f]'
            }`}
          >
            {saveState === 'saving' ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span className="hidden sm:inline">Saving…</span>
              </>
            ) : saveState === 'saved' ? (
              <>
                <CheckCircle size={14} />
                <span className="hidden sm:inline">Saved</span>
              </>
            ) : saveState === 'empty' ? (
              <span>Nothing to save</span>
            ) : saveState === 'error' ? (
              <span>Save failed — retry</span>
            ) : (
              <>
                <Save size={14} />
                <span className="hidden sm:inline">Save</span>
              </>
            )}
          </button>
        )}
      </header>

      <div className="flex-1 flex flex-col min-h-0">
        {show3D && polygon.length >= 3 ? (
          <div className="relative flex-1 min-h-0">
            <ThreeDEditor
              embedded
              mapAsGround
              polygon={polygon}
              contextPolygon={contextPolygon}
              mapCenter={mapPreviewCenter}
              onClose={() => setShow3D(false)}
              onPanelCountChange={(panelCount, kW) => onResult?.({ panelCount, kW })}
              initialPanels={panelsRef.current}
              onPanelsChange={(p) => {
                panelsRef.current = p;
                onPanelsChange?.(p);
              }}
            />
          </div>
        ) : (
          <div className="relative flex-1 min-h-0">
            <SolarDesignMap
              mapCenter={mapCenter}
              polygon={polygon}
              usablePolygon={[]}
              contextPolygon={contextPolygon}
              fitToSite={boundaryReady}
              editVertices={designMode === 'edit' && boundaryReady}
              designMode={mapDesignMode}
              onPolygonChange={handlePolygonChange}
            />

            <ReslinkDesignLegend className="absolute bottom-3 left-3 z-[1000] max-w-[200px]" />

            <div className="absolute top-3 left-3 z-[1000] flex flex-col gap-2">
              <div className="bg-white/95 border border-slate-200 rounded-xl p-1.5 flex flex-col gap-1 shadow-lg">
                <button
                  type="button"
                  title="Pan map"
                  onClick={() => setDesignMode('navigate')}
                  className={`p-2.5 rounded-lg ${designMode === 'navigate' ? 'bg-[#22b85a]/15 text-[#22b85a]' : 'text-slate-500 hover:bg-slate-100'}`}
                >
                  <Move size={18} />
                </button>
                <button
                  type="button"
                  title="Draw roof"
                  onClick={() => { setDesignMode('draw'); setShow3D(false); }}
                  className={`p-2.5 rounded-lg ${designMode === 'draw' ? 'bg-[#22b85a]/15 text-[#22b85a]' : 'text-slate-500 hover:bg-slate-100'}`}
                >
                  <Crosshair size={18} />
                </button>
                {designMode === 'draw' && (
                  <>
                    <button
                      type="button"
                      title="Undo last point (⌘Z)"
                      onClick={undoDraw}
                      disabled={undoStack.length === 0}
                      className={`p-2.5 rounded-lg ${
                        undoStack.length === 0
                          ? 'text-slate-300 cursor-not-allowed'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Undo2 size={18} />
                    </button>
                    <button
                      type="button"
                      title="Redo (⌘⇧Z)"
                      onClick={redoDraw}
                      disabled={redoStack.length === 0}
                      className={`p-2.5 rounded-lg ${
                        redoStack.length === 0
                          ? 'text-slate-300 cursor-not-allowed'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Redo2 size={18} />
                    </button>
                  </>
                )}
                {boundaryReady && (
                  <button
                    type="button"
                    title="Edit corners"
                    onClick={() => setDesignMode('edit')}
                    className={`p-2.5 rounded-lg ${designMode === 'edit' ? 'bg-[#22b85a]/15 text-[#22b85a]' : 'text-slate-500 hover:bg-slate-100'}`}
                  >
                    <Pencil size={18} />
                  </button>
                )}
                {designMode === 'draw' && polygon.length > 2 && (
                  <button type="button" title="Finish" onClick={completeDrawing} className="p-2.5 rounded-lg bg-green-100 text-green-700">
                    <CheckCircle size={18} />
                  </button>
                )}
                <button type="button" title="Clear" onClick={clearPolygon} className="p-2.5 rounded-lg text-red-500 hover:bg-red-50">
                  <Trash2 size={18} />
                </button>
              </div>
            </div>

            {boundaryReady && !show3D && (
              <div className="absolute top-3 right-3 z-[1000] w-full max-w-xs">
                <div className="bg-white/95 border border-slate-200 rounded-2xl p-4 shadow-xl text-[#0d162f]">
                  <h2 className="text-sm font-bold flex items-center gap-2 mb-2">
                    <Layers className="text-[#22b85a]" size={16} />
                    Roof defined
                  </h2>
                  <p className="text-xs text-slate-600 mb-3">
                    Trace complete — open 3D to place panels on the roof.
                  </p>
                  <div className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-100 text-xs mb-3">
                    <span className="text-slate-500 block">Roof area</span>
                    <span className="font-bold text-base">{roofAreaM2.toFixed(1)} m²</span>
                  </div>
                  <button
                    type="button"
                    onClick={open3DDesigner}
                    className="w-full bg-[#22b85a] text-white py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <Box size={16} />
                    Open 3D (map as base)
                  </button>
                </div>
              </div>
            )}

            <div className="absolute bottom-3 right-3 z-[1000] pointer-events-none sm:hidden">
            </div>

            <div className="absolute bottom-3 right-3 z-[999] pointer-events-none hidden sm:block">
              <div className="bg-black/50 rounded-full px-3 py-1 text-[10px] text-neutral-300 flex items-center gap-1.5 max-w-xs">
                <MousePointer2 size={10} className="text-[#22b85a] shrink-0" />
                {designMode === 'draw'
                  ? 'Click corners · ⌘Z undo · ⌘⇧Z redo'
                  : designMode === 'edit'
                    ? 'Drag green handles to adjust roof'
                    : 'Trace roof → 3D uses same satellite as floor'}
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        .leaflet-container { background: #e5e7eb; font-family: inherit; }
        .leaflet-control-attribution { display: none !important; }
        .edge-distance-label { background: transparent !important; border: none !important; }
      `}</style>
    </div>
  );
}
