'use client';
import { useEffect, useRef } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import {
  BUILDING_EDGE_COLOR,
  BUILDING_FILL_COLOR,
  BUILDING_FILL_OPACITY,
} from './constants';
import {
  distanceBetweenLatLng,
  formatEdgeDistanceM,
  midpointLatLng,
} from './polygonGeometry';
import type { LatLng } from './types';

function edgeDistanceLabel(text: string, position: L.LatLng): L.Marker {
  return L.marker(position, {
    pane: 'roofOutlinePane',
    icon: L.divIcon({
      className: 'edge-distance-label',
      html: `<span style="
        display:inline-block;
        transform:translate(-50%,-50%);
        background:rgba(15,23,42,0.9);
        color:#fff;
        font-size:11px;
        font-weight:600;
        padding:2px 6px;
        border-radius:4px;
        border:1px solid rgba(43,167,116,0.65);
        white-space:nowrap;
        pointer-events:none;
        box-shadow:0 1px 3px rgba(0,0,0,0.25);
        font-family:system-ui,sans-serif;
      ">${text}</span>`,
      iconSize: [0, 0],
    }),
    interactive: false,
  });
}

interface MapDrawingLayerProps {
  designMode: 'navigate' | 'draw';
  polygon: LatLng[];
  /** Inset footprint for panel-safe zone (parapet cut). */
  usablePolygon?: LatLng[];
  /** Outward site margin (e.g. 30 m) around selection. */
  contextPolygon?: LatLng[];
  onPolygonChange: (pts: LatLng[]) => void;
}

export function MapDrawingLayer({
  designMode,
  polygon,
  usablePolygon = [],
  contextPolygon = [],
  onPolygonChange,
}: MapDrawingLayerProps) {
  const map = useMap();
  const layerRef = useRef<L.FeatureGroup | null>(null);
  const tempLineRef = useRef<L.Polyline | null>(null);
  const tempLabelRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!map.getPane('siteContextPane')) {
      const pane = map.createPane('siteContextPane');
      pane.style.zIndex = '400';
    }
    if (!map.getPane('roofFillPane')) {
      const pane = map.createPane('roofFillPane');
      pane.style.zIndex = '410';
    }
    if (!map.getPane('roofOutlinePane')) {
      const pane = map.createPane('roofOutlinePane');
      pane.style.zIndex = '450';
    }
  }, [map]);

  useEffect(() => {
    if (!layerRef.current) {
      layerRef.current = L.featureGroup().addTo(map);
    }
    const layer = layerRef.current;
    layer.clearLayers();

    if (contextPolygon.length > 2) {
      const ctx = contextPolygon.map((p) => L.latLng(p.lat, p.lng));
      L.polygon(ctx, {
        pane: 'siteContextPane',
        color: '#53b6c9',
        weight: 2,
        dashArray: '8, 6',
        fillColor: '#53b6c9',
        fillOpacity: 0.12,
      }).addTo(layer);
    }

    if (polygon.length > 2) {
      const outer = polygon.map((p) => L.latLng(p.lat, p.lng));
      L.polygon(outer, {
        pane: 'roofFillPane',
        color: BUILDING_EDGE_COLOR,
        weight: 2.5,
        fillColor: BUILDING_FILL_COLOR,
        fillOpacity: BUILDING_FILL_OPACITY,
      }).addTo(layer);

      L.polygon(outer, {
        pane: 'roofOutlinePane',
        color: BUILDING_EDGE_COLOR,
        weight: 2,
        fillOpacity: 0,
      }).addTo(layer);
    }

    if (polygon.length > 0) {
      polygon.forEach((p) =>
        L.circleMarker(L.latLng(p.lat, p.lng), {
          pane: 'roofOutlinePane',
          radius: 4,
          color: '#fff',
          fillColor: '#94a3b8',
          fillOpacity: 1,
          weight: 2,
        }).addTo(layer)
      );
    }

    if (designMode === 'draw' && polygon.length >= 2) {
      for (let i = 1; i < polygon.length; i++) {
        const a = polygon[i - 1];
        const b = polygon[i];
        const distM = distanceBetweenLatLng(a, b);
        const mid = midpointLatLng(a, b);
        edgeDistanceLabel(formatEdgeDistanceM(distM), L.latLng(mid.lat, mid.lng)).addTo(layer);
      }
    }

    if (usablePolygon.length > 2) {
      const inner = usablePolygon.map((p) => L.latLng(p.lat, p.lng));
      L.polygon(inner, {
        pane: 'roofFillPane',
        color: '#22b85a',
        weight: 2.5,
        fillColor: '#22b85a',
        fillOpacity: 0.38,
      }).addTo(layer);

      L.polygon(inner, {
        pane: 'roofOutlinePane',
        color: '#22b85a',
        weight: 2,
        dashArray: '4, 3',
        fillOpacity: 0,
      }).addTo(layer);
    }
  }, [map, polygon, usablePolygon, contextPolygon, designMode]);

  useMapEvents({
    click(e) {
      if (designMode !== 'draw') return;
      onPolygonChange([...polygon, { lat: e.latlng.lat, lng: e.latlng.lng }]);
    },
    mousemove(e) {
      if (designMode !== 'draw' || polygon.length === 0) return;
      const last = polygon[polygon.length - 1];
      const cursor = { lat: e.latlng.lat, lng: e.latlng.lng };

      if (tempLineRef.current) map.removeLayer(tempLineRef.current);
      tempLineRef.current = L.polyline(
        [L.latLng(last.lat, last.lng), e.latlng],
        { color: '#22b85a', dashArray: '5, 5', weight: 2, pane: 'roofOutlinePane' }
      ).addTo(map);

      const distM = distanceBetweenLatLng(last, cursor);
      const mid = midpointLatLng(last, cursor);
      if (tempLabelRef.current) map.removeLayer(tempLabelRef.current);
      tempLabelRef.current = edgeDistanceLabel(
        formatEdgeDistanceM(distM),
        L.latLng(mid.lat, mid.lng)
      ).addTo(map);
    },
  });

  useEffect(() => {
    if (designMode === 'draw') {
      map.dragging.disable();
      map.getContainer().style.cursor = 'crosshair';
    } else {
      map.dragging.enable();
      map.getContainer().style.cursor = 'grab';
      if (tempLineRef.current) {
        map.removeLayer(tempLineRef.current);
        tempLineRef.current = null;
      }
      if (tempLabelRef.current) {
        map.removeLayer(tempLabelRef.current);
        tempLabelRef.current = null;
      }
    }
  }, [designMode, map]);

  return null;
}
