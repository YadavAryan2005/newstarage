'use client';
import { DESIGN_SITE_BUFFER_M } from './constants';
import { SolarDesignMap } from './SolarDesignMap';
import type { LatLng } from './types';

interface SiteMapOverlayProps {
  mapCenter: [number, number];
  polygon: LatLng[];
  usablePolygon: LatLng[];
  contextPolygon: LatLng[];
}

/** Satellite + site margin shown on top of the 3D canvas (not below it). */
export function SiteMapOverlay({
  mapCenter,
  polygon,
  usablePolygon,
  contextPolygon,
}: SiteMapOverlayProps) {
  if (polygon.length < 3) return null;

  return (
    <div
      className="pointer-events-auto absolute bottom-4 right-4 z-[60] w-[min(100%,280px)] overflow-hidden rounded-xl border border-white/20 bg-[#0d162f]/90 shadow-2xl"
      style={{ height: 200 }}
    >
      <div className="border-b border-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-neutral-300">
        Site · {DESIGN_SITE_BUFFER_M} m margin
      </div>
      <div className="relative h-[calc(100%-28px)]">
        <SolarDesignMap
          mapCenter={mapCenter}
          polygon={polygon}
          usablePolygon={usablePolygon}
          contextPolygon={contextPolygon}
          fitToSite
          className="absolute inset-0 z-[1]"
        />
      </div>
    </div>
  );
}
