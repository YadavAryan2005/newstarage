'use client';
import { MapContainer, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapDrawingLayer } from './MapDrawingLayer';
import { MapFitToSite } from './MapFitToSite';
import { MapVertexHandles } from './MapVertexHandles';
import type { LatLng } from './types';

// @ts-expect-error leaflet default icon patch
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface SolarDesignMapProps {
  mapCenter: [number, number];
  polygon: LatLng[];
  usablePolygon: LatLng[];
  contextPolygon?: LatLng[];
  fitToSite?: boolean;
  editVertices?: boolean;
  designMode?: 'navigate' | 'draw';
  onPolygonChange?: (pts: LatLng[]) => void;
  className?: string;
  zoom?: number;
}

export function SolarDesignMap({
  mapCenter,
  polygon,
  usablePolygon,
  contextPolygon = [],
  fitToSite = false,
  editVertices = false,
  designMode = 'navigate',
  onPolygonChange,
  className = 'absolute inset-0 z-[1]',
  zoom = 19,
}: SolarDesignMapProps) {
  return (
    <MapContainer
      key={`${mapCenter[0]}-${mapCenter[1]}`}
      center={mapCenter}
      zoom={zoom}
      className={className}
      zoomControl={false}
      doubleClickZoom={false}
    >
      <TileLayer
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        maxZoom={21}
        maxNativeZoom={19}
      />
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png"
        subdomains="abcd"
        maxZoom={21}
        zIndex={10}
      />
      {fitToSite && contextPolygon.length > 2 && (
        <MapFitToSite contextPolygon={contextPolygon} enabled={fitToSite} />
      )}
      {onPolygonChange ? (
        <>
          <MapDrawingLayer
            designMode={designMode}
            polygon={polygon}
            usablePolygon={usablePolygon}
            contextPolygon={contextPolygon}
            onPolygonChange={onPolygonChange}
          />
          <MapVertexHandles
            polygon={polygon}
            enabled={editVertices && designMode === 'navigate'}
            onPolygonChange={onPolygonChange}
          />
        </>
      ) : (
        <MapDrawingLayer
          designMode="navigate"
          polygon={polygon}
          usablePolygon={usablePolygon}
          contextPolygon={contextPolygon}
          onPolygonChange={() => {}}
        />
      )}
    </MapContainer>
  );
}
