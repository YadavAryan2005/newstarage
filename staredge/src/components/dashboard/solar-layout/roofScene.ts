import { DESIGN_SITE_BUFFER_M } from './constants';
import type { LatLng } from './types';
import {
  boundsFromPoints,
  computeSiteContextPolygon,
  ensureCcwPoints,
  insetPolygon2D,
  latLngToLocalInFrame,
  polygonAreaM2,
  polygonToLocalMeters,
  type LocalPolygonFrame,
} from './polygonGeometry';

export interface RoofFrame {
  frame: LocalPolygonFrame;
  pts: { x: number; y: number }[];
  usablePts: { x: number; y: number }[];
  contextPts: { x: number; y: number }[];
  bW: number;
  bD: number;
  contextW: number;
  contextD: number;
  grossArea: number;
  usableArea: number;
  siteBufferM: number;
}

/** Local meters, centered on polygon centroid (y = map north/south as z). */
export function buildRoofFrame(
  polygon: LatLng[],
  roofSetback: number,
  siteBufferM: number = DESIGN_SITE_BUFFER_M
): RoofFrame | null {
  const frame = polygonToLocalMeters(polygon);
  if (!frame) return null;

  const pts = ensureCcwPoints(frame.points);
  const roofBounds = boundsFromPoints(pts);

  // 3D: planar inset in the same local frame as the white box (parallel edges, no rotation skew).
  const usablePts =
    roofSetback > 0
      ? (() => {
          const inset = insetPolygon2D(pts, roofSetback);
          return inset.length >= 3 ? inset : pts.map((p) => ({ ...p }));
        })()
      : pts.map((p) => ({ ...p }));

  const contextLat = computeSiteContextPolygon(polygon, siteBufferM);
  const contextPts = ensureCcwPoints(contextLat.map((p) => latLngToLocalInFrame(p, frame)));
  const ctxBounds = boundsFromPoints(contextPts);

  const grossArea = polygonAreaM2(pts);
  const usableArea = polygonAreaM2(usablePts);

  return {
    frame,
    pts,
    usablePts,
    contextPts,
    bW: Math.abs(roofBounds.maxX - roofBounds.minX),
    bD: Math.abs(roofBounds.maxZ - roofBounds.minZ),
    contextW: Math.abs(ctxBounds.maxX - ctxBounds.minX),
    contextD: Math.abs(ctxBounds.maxZ - ctxBounds.minZ),
    grossArea,
    usableArea,
    siteBufferM,
  };
}

export function computePitchParams(
  bW: number,
  bD: number,
  roofTiltDeg: number,
  structureHeight: number
): {
  slopeAxis: 'x' | 'z';
  halfLen: number;
  houseTan: number;
  rise: number;
} {
  const slopeAxis = bW >= bD ? 'x' : 'z';
  const halfLen = (slopeAxis === 'x' ? bW : bD) / 2;
  const roofTan = Math.tan((roofTiltDeg * Math.PI) / 180);
  const maxRise = Math.max(structureHeight * 2, 0.6);
  const houseTan = Math.min(roofTan, maxRise / Math.max(halfLen, 0.001));
  const rise = houseTan * halfLen;
  return { slopeAxis, halfLen, houseTan, rise };
}

export function roofSurfaceY(
  x: number,
  z: number,
  eavesY: number,
  rise: number,
  houseTan: number,
  slopeAxis: 'x' | 'z'
): number {
  const coord = slopeAxis === 'x' ? x : z;
  return eavesY + rise - houseTan * Math.abs(coord);
}

export function usableBoundsFromPts(usablePts: { x: number; y: number }[]) {
  return boundsFromPoints(usablePts);
}

/** Align panels with the longest edge of the traced roof (same orientation as white box). */
export function principalYawFromPts(pts: { x: number; y: number }[]): number {
  let bestLen2 = 0;
  let yaw = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const dx = pts[j].x - pts[i].x;
    const dz = pts[j].y - pts[i].y;
    const len2 = dx * dx + dz * dz;
    if (len2 > bestLen2) {
      bestLen2 = len2;
      yaw = Math.atan2(dx, dz);
    }
  }
  return yaw;
}
