import * as turf from '@turf/turf';
import type { Geometry } from 'geojson';
import type { LatLng } from './types';

/** Geodesic distance between two map points (meters). */
export function distanceBetweenLatLng(a: LatLng, b: LatLng): number {
  return turf.distance(turf.point([a.lng, a.lat]), turf.point([b.lng, b.lat]), {
    units: 'meters',
  });
}

export function formatEdgeDistanceM(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  if (meters >= 100) return `${meters.toFixed(1)} m`;
  return `${meters.toFixed(2)} m`;
}

export function midpointLatLng(a: LatLng, b: LatLng): LatLng {
  return { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
}

export interface LocalPolygonFrame {
  points: { x: number; y: number }[];
  origin: LatLng;
  cX: number;
  cZ: number;
  scaleX: number;
  scaleY: number;
}

/** Signed area in local meters² (positive = counter-clockwise). */
export function signedArea2D(points: { x: number; y: number }[]): number {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    area += (points[j].x + points[i].x) * (points[j].y - points[i].y);
  }
  return area / 2;
}

export function polygonAreaM2(points: { x: number; y: number }[]): number {
  return Math.abs(signedArea2D(points));
}

/** Inset polygon inward by `distance` meters (parapet / edge clearance). */
export function insetPolygon2D(
  points: { x: number; y: number }[],
  distance: number
): { x: number; y: number }[] {
  const n = points.length;
  if (n < 3 || distance <= 0) return points.map((p) => ({ ...p }));

  const area = signedArea2D(points);
  const sign = area >= 0 ? 1 : -1;
  const out: { x: number; y: number }[] = [];

  for (let i = 0; i < n; i++) {
    const a = points[(i - 1 + n) % n];
    const b = points[i];
    const c = points[(i + 1) % n];

    const ab = { x: b.x - a.x, y: b.y - a.y };
    const bc = { x: c.x - b.x, y: c.y - b.y };
    const lab = Math.hypot(ab.x, ab.y) || 1e-6;
    const lbc = Math.hypot(bc.x, bc.y) || 1e-6;

    const n1 = { x: (-sign * ab.y) / lab, y: (sign * ab.x) / lab };
    const n2 = { x: (-sign * bc.y) / lbc, y: (sign * bc.x) / lbc };

    let nx = n1.x + n2.x;
    let ny = n1.y + n2.y;
    const nl = Math.hypot(nx, ny);
    if (nl < 1e-6) {
      nx = n1.x;
      ny = n1.y;
    } else {
      nx /= nl;
      ny /= nl;
    }

    const cross = ab.x * bc.y - ab.y * bc.x;
    const sinHalf = Math.abs(cross) / (lab * lbc);
    const miterScale = distance / Math.max(sinHalf * 0.5, 0.12);
    const move = Math.min(miterScale, distance * 5);

    out.push({ x: b.x + nx * move, y: b.y + ny * move });
  }

  if (polygonAreaM2(out) < 0.25 || signedArea2D(out) * area <= 0) {
    return points.map((p) => ({ ...p }));
  }
  return out;
}

/** Lat/lng → local meters in an existing frame (scene origin = polygon centroid). */
export function latLngToLocalInFrame(
  p: LatLng,
  frame: LocalPolygonFrame
): { x: number; y: number } {
  const x = (p.lng - frame.origin.lng) * frame.scaleX - frame.cX;
  const z = -(p.lat - frame.origin.lat) * frame.scaleY - frame.cZ;
  return { x, y: z };
}

/** Keep footprint winding consistent for Three.js Shape (counter-clockwise). */
export function ensureCcwPoints(points: { x: number; y: number }[]): { x: number; y: number }[] {
  if (points.length < 3) return points;
  return signedArea2D(points) < 0 ? [...points].reverse() : [...points];
}

export function polygonToLocalMeters(polygon: LatLng[]): LocalPolygonFrame | null {
  if (polygon.length < 3) return null;
  const origin = polygon[0];
  const scaleY = 111320;
  const scaleX = 111320 * Math.cos((origin.lat * Math.PI) / 180);

  let cX = 0;
  let cZ = 0;
  const raw = polygon.map((p) => {
    const x = (p.lng - origin.lng) * scaleX;
    const z = -(p.lat - origin.lat) * scaleY;
    cX += x;
    cZ += z;
    return { x, y: z };
  });
  cX /= polygon.length;
  cZ /= polygon.length;

  const points = ensureCcwPoints(raw.map((p) => ({ x: p.x - cX, y: p.y - cZ })));
  return { points, origin, cX, cZ, scaleX, scaleY };
}

export function localMetersToLatLng(
  x: number,
  z: number,
  frame: Pick<LocalPolygonFrame, 'origin' | 'cX' | 'cZ' | 'scaleX' | 'scaleY'>
): LatLng {
  const wx = x + frame.cX;
  const wz = z + frame.cZ;
  return {
    lat: frame.origin.lat - wz / frame.scaleY,
    lng: frame.origin.lng + wx / frame.scaleX,
  };
}

function closedRing(polygon: LatLng[]): [number, number][] {
  const ring = polygon.map((p) => [p.lng, p.lat] as [number, number]);
  const isClosed =
    ring.length > 0 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1];
  return isClosed ? ring : [...ring, ring[0]];
}

function latLngsFromTurfGeometry(geometry: Geometry | undefined): LatLng[] | null {
  if (!geometry) return null;
  const rings =
    geometry.type === 'Polygon'
      ? [geometry.coordinates[0]]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates.map((c) => c[0])
        : [];
  if (rings.length === 0) return null;
  const best = rings.reduce((a, b) => (a.length > b.length ? a : b));
  if (best.length < 4) return null;
  return best.slice(0, -1).map(([lng, lat]) => ({ lat, lng }));
}

/** Geodesic buffer (+ outward, − inward) in meters. */
export function bufferPolygonGeodesic(polygon: LatLng[], distanceM: number): LatLng[] {
  if (polygon.length < 3) return [];
  if (distanceM === 0) return [...polygon];

  try {
    const feat = turf.polygon([closedRing(polygon)]);
    const buffered = turf.buffer(feat, distanceM, { units: 'meters' });
    const out = latLngsFromTurfGeometry(buffered?.geometry);
    if (out && out.length >= 3) return out;
  } catch {
    // Fall through.
  }
  return distanceM < 0 ? usableFromLocalInset(polygon, -distanceM) : [...polygon];
}

function usableFromLocalInset(polygon: LatLng[], setbackM: number): LatLng[] {
  const frame = polygonToLocalMeters(polygon);
  if (!frame) return polygon;
  const inset = insetPolygon2D(frame.points, setbackM);
  if (inset.length < 3) return polygon;
  return inset.map((p) => localMetersToLatLng(p.x, p.y, frame));
}

/** 30 m (or custom) site margin around traced roof — design context on map & 3D. */
export function computeSiteContextPolygon(polygon: LatLng[], bufferM: number): LatLng[] {
  if (polygon.length < 3 || bufferM <= 0) return [...polygon];
  const expanded = bufferPolygonGeodesic(polygon, bufferM);
  return expanded.length >= 3 ? expanded : [...polygon];
}

/** Usable roof footprint after edge setback (geodesic buffer, like Reslink parapet cut). */
export function computeUsableRoofPolygon(polygon: LatLng[], setbackM: number): LatLng[] {
  if (polygon.length < 3 || setbackM <= 0) return [...polygon];
  const shrunk = bufferPolygonGeodesic(polygon, -setbackM);
  return shrunk.length >= 3 ? shrunk : usableFromLocalInset(polygon, setbackM);
}

export function latLngToLocalPoints(polygon: LatLng[]): { pts: { x: number; y: number }[]; frame: LocalPolygonFrame } | null {
  const frame = polygonToLocalMeters(polygon);
  if (!frame) return null;
  return { pts: frame.points, frame };
}

export function boundsFromPoints(pts: { x: number; y: number }[]): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  pts.forEach((p) => {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minZ) minZ = p.y;
    if (p.y > maxZ) maxZ = p.y;
  });
  return { minX, maxX, minZ, maxZ };
}

function distancePointToSegmentXZ(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const apx = px - ax;
  const apz = pz - az;
  const abLen2 = abx * abx + abz * abz;
  if (abLen2 < 1e-12) return Math.hypot(apx, apz);
  let t = (apx * abx + apz * abz) / abLen2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * abx;
  const cz = az + t * abz;
  return Math.hypot(px - cx, pz - cz);
}

/** Shortest distance from a point to the polygon edge ring (meters, local XZ). */
export function minDistanceToPolygonBoundaryXZ(
  x: number,
  z: number,
  pts: { x: number; y: number }[]
): number {
  if (pts.length < 3) return Infinity;
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const d = distancePointToSegmentXZ(x, z, pts[i].x, pts[i].y, pts[j].x, pts[j].y);
    if (d < min) min = d;
  }
  return min;
}

/**
 * Trees belong on open ground: inside site context, outside building footprint,
 * with optional clearance so the canopy does not overlap the structure.
 */
export function isTreeGroundPlacementValid(
  x: number,
  z: number,
  outerPts: { x: number; y: number }[] | undefined,
  contextPts: { x: number; y: number }[] | undefined,
  canopyClearanceM = 0
): boolean {
  if (contextPts && contextPts.length > 2 && !isPointInPolygonXZ(x, z, contextPts)) {
    return false;
  }
  if (!outerPts || outerPts.length < 3) return false;
  if (isPointInPolygonXZ(x, z, outerPts)) return false;
  if (canopyClearanceM <= 0) return true;
  return minDistanceToPolygonBoundaryXZ(x, z, outerPts) >= canopyClearanceM;
}

/** Ray-cast point in polygon (x,z) against pts with y as z. */
export function isPointInPolygonXZ(x: number, z: number, pts: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    const intersect = yi > z !== yj > z && x < ((xj - xi) * (z - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
