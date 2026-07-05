import type { LatLng } from './types';
import type { LocalPolygonFrame } from './polygonGeometry';
import { latLngToLocalInFrame } from './polygonGeometry';

const TILE_SIZE = 256;
const ESRI_IMAGERY =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { x, y };
}

function tileToLat(y: number, zoom: number): number {
  const n = 2 ** zoom;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  return (latRad * 180) / Math.PI;
}

function tileToLng(x: number, zoom: number): number {
  const n = 2 ** zoom;
  return (x / n) * 360 - 180;
}

function loadTileImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Tile failed: ${url}`));
    img.src = url;
  });
}

export interface SatelliteGroundResult {
  canvas: HTMLCanvasElement;
  widthM: number;
  depthM: number;
  /** Plane mesh center in scene space (x, z) — matches building local frame. */
  meshCenterX: number;
  meshCenterZ: number;
}

/**
 * Satellite tiles stitched and aligned to the building local frame via tile-corner geodesics.
 */
export async function createSatelliteGroundTexture(
  boundsPolygon: LatLng[],
  frame: LocalPolygonFrame,
  zoom = 19,
  padding = 1.45
): Promise<SatelliteGroundResult | null> {
  if (boundsPolygon.length < 3) return null;

  const centerLat = frame.origin.lat;
  const centerLng = frame.origin.lng;
  const scaleY = frame.scaleY;
  const scaleX = frame.scaleX;

  let maxEast = 0;
  let maxNorth = 0;
  boundsPolygon.forEach((p) => {
    maxEast = Math.max(maxEast, Math.abs((p.lng - centerLng) * scaleX));
    maxNorth = Math.max(maxNorth, Math.abs((p.lat - centerLat) * scaleY));
  });

  const halfW = maxEast * padding;
  const halfD = maxNorth * padding;
  const minLat = centerLat - halfD / scaleY;
  const maxLat = centerLat + halfD / scaleY;
  const minLng = centerLng - halfW / scaleX;
  const maxLng = centerLng + halfW / scaleX;

  const tMin = latLngToTile(maxLat, minLng, zoom);
  const tMax = latLngToTile(minLat, maxLng, zoom);
  const tileCountX = tMax.x - tMin.x + 1;
  const tileCountY = tMax.y - tMin.y + 1;

  if (tileCountX > 12 || tileCountY > 12) {
    if (zoom <= 14) return null;
    return createSatelliteGroundTexture(boundsPolygon, frame, zoom - 1, padding);
  }

  const canvas = document.createElement('canvas');
  canvas.width = tileCountX * TILE_SIZE;
  canvas.height = tileCountY * TILE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const tilePromises: Promise<void>[] = [];
  for (let tx = tMin.x; tx <= tMax.x; tx++) {
    for (let ty = tMin.y; ty <= tMax.y; ty++) {
      const px = (tx - tMin.x) * TILE_SIZE;
      const py = (ty - tMin.y) * TILE_SIZE;
      const url = ESRI_IMAGERY.replace('{z}', String(zoom))
        .replace('{y}', String(ty))
        .replace('{x}', String(tx));
      tilePromises.push(
        loadTileImage(url)
          .then((img) => {
            ctx.drawImage(img, px, py, TILE_SIZE, TILE_SIZE);
          })
          .catch(() => {
            ctx.fillStyle = '#2a3441';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          })
      );
    }
  }
  await Promise.all(tilePromises);

  const nwLat = tileToLat(tMin.y, zoom);
  const nwLng = tileToLng(tMin.x, zoom);
  const seLat = tileToLat(tMax.y + 1, zoom);
  const seLng = tileToLng(tMax.x + 1, zoom);

  const nwLocal = latLngToLocalInFrame({ lat: nwLat, lng: nwLng }, frame);
  const seLocal = latLngToLocalInFrame({ lat: seLat, lng: seLng }, frame);

  const widthM = Math.max(seLocal.x - nwLocal.x, 1);
  const depthM = Math.max(seLocal.y - nwLocal.y, 1);

  const meshCenterX = nwLocal.x + widthM / 2;
  const meshCenterZ = nwLocal.y + depthM / 2;

  return {
    canvas,
    widthM,
    depthM,
    meshCenterX,
    meshCenterZ,
  };
}
