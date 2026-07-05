'use client';
import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import type { LatLng } from './types';

interface MapFitToSiteProps {
  contextPolygon: LatLng[];
  enabled?: boolean;
}

/** Zoom map to traced roof + site margin (e.g. 30 m on all sides). */
export function MapFitToSite({ contextPolygon, enabled = true }: MapFitToSiteProps) {
  const map = useMap();

  useEffect(() => {
    if (!enabled || contextPolygon.length < 3) return;
    const bounds = L.latLngBounds(contextPolygon.map((p) => L.latLng(p.lat, p.lng)));
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 20, animate: true });
  }, [map, contextPolygon, enabled]);

  return null;
}
