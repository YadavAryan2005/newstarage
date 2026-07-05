'use client';
import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import type { LatLng } from './types';

interface MapVertexHandlesProps {
  polygon: LatLng[];
  enabled: boolean;
  onPolygonChange: (pts: LatLng[]) => void;
}

/** Draggable corner handles (Reslink-style roof outline edit). */
export function MapVertexHandles({ polygon, enabled, onPolygonChange }: MapVertexHandlesProps) {
  const map = useMap();
  const markersRef = useRef<L.Marker[]>([]);

  useEffect(() => {
    markersRef.current.forEach((m) => map.removeLayer(m));
    markersRef.current = [];

    if (!enabled || polygon.length < 3) return;

    polygon.forEach((p, idx) => {
      const marker = L.marker([p.lat, p.lng], {
        draggable: true,
        pane: 'roofOutlinePane',
        icon: L.divIcon({
          className: '',
          html: `<div style="width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid #22b85a;box-shadow:0 1px 4px rgba(0,0,0,.4);cursor:grab;"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
      });

      marker.on('dragend', () => {
        const ll = marker.getLatLng();
        const next = polygon.map((pt, i) =>
          i === idx ? { lat: ll.lat, lng: ll.lng } : pt
        );
        onPolygonChange(next);
      });

      marker.addTo(map);
      markersRef.current.push(marker);
    });

    return () => {
      markersRef.current.forEach((m) => map.removeLayer(m));
      markersRef.current = [];
    };
  }, [map, polygon, enabled, onPolygonChange]);

  return null;
}
