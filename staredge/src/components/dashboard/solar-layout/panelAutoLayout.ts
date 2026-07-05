import {
  DEFAULT_ROW_SPACING_M,
  PANEL_LAYOUT_EDGE_INSET_M,
  PANEL_LAYOUT_GAP_M,
} from './constants';
import { isPointInPolygonXZ } from './polygonGeometry';
import { resolvePanelYaw } from './structureLayout';

export { PANEL_LAYOUT_GAP_M, PANEL_LAYOUT_EDGE_INSET_M };

export interface PanelAutoLayoutInput {
  /** Usable roof polygon in scene XZ (y field = world Z). */
  usablePts: { x: number; y: number }[];
  /** Grid alignment yaw (rad). */
  buildingYaw: number;
  /** Traced roof yaw — used for E/W row indexing when structure type requires it. */
  roofBuildingYaw?: number;
  /** Mounting structure preset id. */
  structureType?: string;
  panelWidthM: number;
  panelDepthM: number;
  rowSpacingM: number;
  panelGapM?: number;
  roofTiltDeg: number;
  /** Obstacle footprints in world XZ. */
  obstacles: LayoutObstacle[];
  /** Panels already placed — auto-fill skips occupied slots and fills the rest. */
  existingPanels?: PlacedPanelFootprint[];
}

/** Plan-view footprint half-extents (tilt projects module depth onto the roof plane). */
export function panelFootprintHalfDims(
  panelWidthM: number,
  panelDepthM: number,
  tiltDeg: number
): { halfW: number; halfD: number } {
  const tiltRad = (tiltDeg * Math.PI) / 180;
  return {
    halfW: panelWidthM / 2,
    halfD: (panelDepthM / 2) * Math.cos(tiltRad),
  };
}

/** Site obstacle footprint for panel collision (circle, oriented rectangle, or polygon). */
export interface LayoutObstacle {
  x: number;
  z: number;
  radiusM: number;
  halfW?: number;
  halfD?: number;
  yaw?: number;
  /** Exact footprint polygon in world XZ ({x, y:z}) — used instead of the bbox when set. */
  polygon?: { x: number; y: number }[];
}

export interface PanelPlacement {
  x: number;
  z: number;
}

export interface PlacedPanelFootprint {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  yaw: number;
}

/** Inverse of cornerWorld — panel-center position in building-local axes. */
export function worldToPanelLocal(x: number, z: number, yaw: number): { lx: number; lz: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { lx: c * x - s * z, lz: s * x + c * z };
}

/** Matches cornerWorld(cx, cz, lx, lz, yaw) for panel centers. */
export function panelLocalToWorld(lx: number, lz: number, yaw: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: lx * c + lz * s, z: -lx * s + lz * c };
}

/** Matches Three.js parent rotation.y for panel groups. */
function cornerWorld(
  cx: number,
  cz: number,
  lx: number,
  lz: number,
  yaw: number
): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: cx + lx * c + lz * s, z: cz - lx * s + lz * c };
}

function mountPointInsideRoof(
  x: number,
  z: number,
  pts: { x: number; y: number }[]
): boolean {
  return isPointInPolygonXZ(x, z, pts);
}

/** World XZ of the four tilted panel mount footings (matches ThreeDEditor createPanel). */
export function computePanelMountFootprints(
  cx: number,
  cz: number,
  panelWidthM: number,
  panelDepthM: number,
  yaw: number,
  tiltDeg: number
): { x: number; z: number }[] {
  const legX = panelWidthM / 2 - 0.2;
  const mountDistZ = (panelDepthM / 2) * 0.6;
  const tiltRad = (tiltDeg * Math.PI) / 180;
  const locals = [
    { lx: -legX, ly: -0.04, lz: mountDistZ },
    { lx: legX, ly: -0.04, lz: mountDistZ },
    { lx: -legX, ly: -0.04, lz: -mountDistZ },
    { lx: legX, ly: -0.04, lz: -mountDistZ },
  ];
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  return locals.map(({ lx, ly, lz }) => {
    const z1 = -ly * sinT + lz * cosT;
    const x2 = lx * cosY + z1 * sinY;
    const z2 = -lx * sinY + z1 * cosY;
    return { x: cx + x2, z: cz + z2 };
  });
}

export interface PanelRoofFitOptions {
  panelWidthM: number;
  panelDepthM: number;
  tiltDeg: number;
}

function panelFitsPolygon(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw: number,
  pts: { x: number; y: number }[]
): boolean {
  if (!isPointInPolygonXZ(cx, cz, pts)) return false;

  const corners: [number, number][] = [
    [halfW, halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [-halfW, -halfD],
  ];

  return corners.every(([lx, lz]) => {
    const { x, z } = cornerWorld(cx, cz, lx, lz, yaw);
    return isPointInPolygonXZ(x, z, pts);
  });
}

function panelCornerPoints(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw: number,
  pad = 0
): { x: number; z: number }[] {
  const hw = halfW + pad;
  const hd = halfD + pad;
  return (
    [
      [hw, hd],
      [hw, -hd],
      [-hw, hd],
      [-hw, -hd],
    ] as [number, number][]
  ).map(([lx, lz]) => cornerWorld(cx, cz, lx, lz, yaw));
}

/** True when segments a→b and c→d (world XZ) intersect, including touching endpoints. */
function segmentsIntersectXZ(
  a: { x: number; z: number },
  b: { x: number; z: number },
  c: { x: number; z: number },
  d: { x: number; z: number }
): boolean {
  const d1x = b.x - a.x;
  const d1z = b.z - a.z;
  const d2x = d.x - c.x;
  const d2z = d.z - c.z;
  const denom = d1x * d2z - d1z * d2x;
  if (Math.abs(denom) < 1e-12) return false; // parallel / degenerate
  const sx = c.x - a.x;
  const sz = c.z - a.z;
  const t = (sx * d2z - sz * d2x) / denom;
  const u = (sx * d1z - sz * d1x) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/**
 * True when a tilted panel footprint (padded outward by `clearanceM`) overlaps an
 * obstacle's exact footprint polygon (world XZ, polygon `y` field = world Z).
 *
 * Used instead of the axis-aligned bbox so drawn obstacle areas on an angled building
 * only block the panels they actually cover — not the much larger world-aligned box.
 */
function panelRectHitsPolygon(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw: number,
  polygon: { x: number; y: number }[],
  clearanceM: number
): boolean {
  // Padded panel rect corners, reordered into a non-self-intersecting ring.
  const c = panelCornerPoints(cx, cz, halfW, halfD, yaw, clearanceM);
  const ring = [c[0], c[1], c[3], c[2]];

  // 1. Any panel corner inside the obstacle polygon.
  for (const p of ring) {
    if (isPointInPolygonXZ(p.x, p.z, polygon)) return true;
  }
  // 2. Any obstacle vertex inside the padded panel rect (panel-local box test).
  // Offset by the panel centre first — worldToPanelLocal rotates about the world
  // origin, so without this every panel would match a polygon vertex near (0,0).
  for (const v of polygon) {
    const { lx, lz } = worldToPanelLocal(v.x - cx, v.y - cz, yaw);
    if (Math.abs(lx) <= halfW + clearanceM && Math.abs(lz) <= halfD + clearanceM) return true;
  }
  // 3. Any panel edge crossing any obstacle edge (catches overlap with no enclosed corner).
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    for (let j = 0; j < polygon.length; j++) {
      const e0 = polygon[j];
      const e1 = polygon[(j + 1) % polygon.length];
      if (segmentsIntersectXZ(a, b, { x: e0.x, z: e0.y }, { x: e1.x, z: e1.y })) return true;
    }
  }
  return false;
}

function rectAxes(yaw: number): { x: number; z: number }[] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [
    { x: c, z: -s },
    { x: s, z: c },
  ];
}

function projectOnAxis(corners: { x: number; z: number }[], axis: { x: number; z: number }): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const c of corners) {
    const p = c.x * axis.x + c.z * axis.z;
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return [min, max];
}

function orientedRectsOverlap(
  cx1: number,
  cz1: number,
  hw1: number,
  hd1: number,
  yaw1: number,
  cx2: number,
  cz2: number,
  hw2: number,
  hd2: number,
  yaw2: number,
  gapM: number
): boolean {
  const pad = gapM / 2;
  // 1 mm tolerance: panels placed exactly the designed gap apart are *touching* on the
  // shared axis, and the local→world→project round-trip adds tiny float error — without
  // this, ~half of the grid-adjacent neighbours register a microscopic overlap and get
  // dropped, shredding the auto-fill rows. The tolerance keeps touching = not overlapping.
  const EPS = 1e-3;
  const c1 = panelCornerPoints(cx1, cz1, hw1, hd1, yaw1, pad);
  const c2 = panelCornerPoints(cx2, cz2, hw2, hd2, yaw2, pad);
  const axes = [...rectAxes(yaw1), ...rectAxes(yaw2)];

  for (const axis of axes) {
    const [min1, max1] = projectOnAxis(c1, axis);
    const [min2, max2] = projectOnAxis(c2, axis);
    if (max1 <= min2 + EPS || max2 <= min1 + EPS) return false;
  }
  return true;
}

/** True when a new panel footprint overlaps any already placed panel. */
export function panelOverlapsAny(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw: number,
  placed: PlacedPanelFootprint[],
  gapM = PANEL_LAYOUT_GAP_M
): boolean {
  for (const p of placed) {
    if (orientedRectsOverlap(cx, cz, halfW, halfD, yaw, p.x, p.z, p.halfW, p.halfD, p.yaw, gapM)) {
      return true;
    }
  }
  return false;
}

const OBSTACLE_CLEARANCE_M = 0.12;

/** True when a panel footprint overlaps any site obstacle. */
export function panelHitsObstacle(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw: number,
  obstacles: LayoutObstacle[],
  clearanceM = OBSTACLE_CLEARANCE_M
): boolean {
  if (!obstacles.length) return false;

  const samples = panelCornerPoints(cx, cz, halfW, halfD, yaw, 0);
  samples.push({ x: cx, z: cz });
  for (const [lx, lz] of [
    [halfW, 0],
    [-halfW, 0],
    [0, halfD],
    [0, -halfD],
  ] as [number, number][]) {
    samples.push(cornerWorld(cx, cz, lx, lz, yaw));
  }

  for (const obs of obstacles) {
    const obsYaw = obs.yaw ?? 0;
    const obsHw = obs.halfW;
    const obsHd = obs.halfD;

    // Exact footprint polygon takes precedence over the axis-aligned bbox: a drawn
    // obstacle on an angled building has a much larger world-aligned bbox than its
    // real shape, which would wrongly block a wide margin of usable roof.
    if (obs.polygon && obs.polygon.length >= 3) {
      if (panelRectHitsPolygon(cx, cz, halfW, halfD, yaw, obs.polygon, clearanceM)) {
        return true;
      }
      continue;
    }

    if (obsHw != null && obsHd != null) {
      if (
        orientedRectsOverlap(
          cx,
          cz,
          halfW,
          halfD,
          yaw,
          obs.x,
          obs.z,
          obsHw,
          obsHd,
          obsYaw,
          clearanceM
        )
      ) {
        return true;
      }
      continue;
    }

    const r = obs.radiusM + clearanceM;
    const r2 = r * r;
    for (const pt of samples) {
      const dx = pt.x - obs.x;
      const dz = pt.z - obs.z;
      if (dx * dx + dz * dz <= r2) return true;
    }

    const local = worldToPanelLocal(obs.x, obs.z, yaw);
    if (Math.abs(local.lx) <= halfW + clearanceM && Math.abs(local.lz) <= halfD + clearanceM) {
      return true;
    }
  }

  return false;
}

function localBounds(
  pts: { x: number; y: number }[],
  yaw: number
): { minU: number; maxU: number; minV: number; maxV: number } {
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const p of pts) {
    const { lx, lz } = worldToPanelLocal(p.x, p.y, yaw);
    if (lx < minU) minU = lx;
    if (lx > maxU) maxU = lx;
    if (lz < minV) minV = lz;
    if (lz > maxV) maxV = lz;
  }
  return { minU, maxU, minV, maxV };
}

function clampPanelLocalLz(
  lz: number,
  halfD: number,
  usablePts: { x: number; y: number }[] | undefined,
  yaw: number
): number {
  if (!usablePts || usablePts.length < 3) return lz;
  const { minV, maxV } = localBounds(usablePts, yaw);
  const inset = PANEL_LAYOUT_EDGE_INSET_M;
  const lo = minV + halfD + inset;
  const hi = maxV - halfD - inset;
  if (lo > hi) return lz;
  return Math.max(lo, Math.min(hi, lz));
}

function clampPanelLocalLx(
  lx: number,
  halfW: number,
  usablePts: { x: number; y: number }[] | undefined,
  yaw: number
): number {
  if (!usablePts || usablePts.length < 3) return lx;
  const { minU, maxU } = localBounds(usablePts, yaw);
  const inset = PANEL_LAYOUT_EDGE_INSET_M;
  const lo = minU + halfW + inset;
  const hi = maxU - halfW - inset;
  if (lo > hi) return lx;
  return Math.max(lo, Math.min(hi, lx));
}

/** Row depth lanes — matches auto-layout row pitch and existing panel rows. */
function collectRowLaneLzs(
  preferredLz: number,
  halfD: number,
  yaw: number,
  panelDepthM: number,
  usablePts: { x: number; y: number }[] | undefined,
  placed: PlacedPanelFootprint[],
  roofTiltDeg: number,
  rowSpacingM: number
): number[] {
  const inset = PANEL_LAYOUT_EDGE_INSET_M;
  const tiltRad = (roofTiltDeg * Math.PI) / 180;
  const pitchV = panelDepthM * Math.cos(tiltRad) + rowSpacingM;
  const lanes: number[] = [];

  const add = (lz: number) => {
    if (!Number.isFinite(lz)) return;
    if (lanes.some((v) => Math.abs(v - lz) < 1e-3)) return;
    lanes.push(lz);
  };

  add(preferredLz);
  add(clampPanelLocalLz(preferredLz, halfD, usablePts, yaw));

  for (const p of placed) {
    const { lz } = worldToPanelLocal(p.x, p.z, yaw);
    add(lz);
    add(lz + pitchV);
    add(lz - pitchV);
    add(lz + 2 * pitchV);
    add(lz - 2 * pitchV);
  }

  if (usablePts && usablePts.length > 2) {
    const { minV, maxV } = localBounds(usablePts, yaw);
    const lo = minV + halfD + inset;
    const hi = maxV - halfD - inset;
    if (lo <= hi) {
      const steps = Math.ceil((hi - lo) / Math.max(pitchV, 1e-6)) + 2;
      for (let i = 0; i <= steps; i++) {
        add(lo + i * pitchV);
      }
    }
  }

  return lanes.sort((a, b) => Math.abs(a - preferredLz) - Math.abs(b - preferredLz));
}

/** Grid origin — matches auto-fill start columns so manual snap aligns with filled rows. */
function layoutGridOrigin(
  usablePts: { x: number; y: number }[] | undefined,
  yaw: number,
  halfW: number,
  halfD: number
): { uOrigin: number; vOrigin: number } {
  if (!usablePts || usablePts.length < 3) {
    return { uOrigin: 0, vOrigin: 0 };
  }
  const { minU, minV } = localBounds(usablePts, yaw);
  const inset = PANEL_LAYOUT_EDGE_INSET_M;
  return {
    uOrigin: minU + halfW + inset,
    vOrigin: minV + halfD + inset,
  };
}

function snapLxToGrid(lx: number, uOrigin: number, pitchU: number): number {
  return uOrigin + Math.round((lx - uOrigin) / pitchU) * pitchU;
}

function snapLzToGrid(lz: number, vOrigin: number, pitchV: number): number {
  return vOrigin + Math.round((lz - vOrigin) / pitchV) * pitchV;
}

export interface PanelSlotValidationInput {
  panelYaw: number;
  usablePts?: { x: number; y: number }[];
  placed: PlacedPanelFootprint[];
  fitOpts: PanelRoofFitOptions;
  obstacles?: LayoutObstacle[];
  gapM?: number;
}

/** Geometric validity for one panel slot (roof, obstacles, neighbours). */
export function isPanelSlotValid(
  x: number,
  z: number,
  {
    panelYaw,
    usablePts,
    placed,
    fitOpts,
    obstacles = [],
    gapM = PANEL_LAYOUT_GAP_M,
  }: PanelSlotValidationInput
): boolean {
  const { halfW, halfD } = panelFootprintHalfDims(
    fitOpts.panelWidthM,
    fitOpts.panelDepthM,
    fitOpts.tiltDeg
  );
  if (usablePts && usablePts.length > 2) {
    if (!panelFitsUsableRoof(x, z, halfW, halfD, panelYaw, usablePts, fitOpts)) {
      return false;
    }
  }
  if (panelHitsObstacle(x, z, halfW, halfD, panelYaw, obstacles)) {
    return false;
  }
  return !panelOverlapsAny(x, z, halfW, halfD, panelYaw, placed, gapM);
}

/**
 * Snap to the nearest valid grid slot close to the cursor.
 * Prefers empty slots over occupied ones when hovering in a gap between modules.
 */
export function snapPanelToNearestValidSlot(
  hitX: number,
  hitZ: number,
  yaw: number,
  panelWidthM: number,
  panelDepthM: number,
  validation: PanelSlotValidationInput,
  rowSpacingM: number = DEFAULT_ROW_SPACING_M,
  roofTiltDeg = 15,
  gapM = PANEL_LAYOUT_GAP_M
): { x: number; z: number; valid: boolean } {
  const { usablePts, placed } = validation;
  const { halfW, halfD } = panelFootprintHalfDims(panelWidthM, panelDepthM, roofTiltDeg);
  const pitchU = panelWidthM + gapM;
  const tiltRad = (roofTiltDeg * Math.PI) / 180;
  const pitchV = panelDepthM * Math.cos(tiltRad) + rowSpacingM;
  const { uOrigin } = layoutGridOrigin(usablePts, yaw, halfW, halfD);
  const { lx: rawLx, lz: rawLz } = worldToPanelLocal(hitX, hitZ, yaw);
  const baseLx = snapLxToGrid(rawLx, uOrigin, pitchU);
  const lanes = collectRowLaneLzs(
    rawLz,
    halfD,
    yaw,
    panelDepthM,
    usablePts,
    placed,
    roofTiltDeg,
    rowSpacingM
  );

  const isValidAt = (x: number, z: number) => isPanelSlotValid(x, z, validation);

  let best: { x: number; z: number; valid: boolean; dist: number } | null = null;
  for (const rowLz of lanes.slice(0, 6)) {
    const snappedLz = clampPanelLocalLz(rowLz, halfD, usablePts, yaw);
    const lxCandidates = new Set<number>();
    for (let du = -3; du <= 3; du++) {
      lxCandidates.add(baseLx + du * pitchU);
    }
    for (const panel of placed) {
      const { lx: placedLx, lz: placedLz } = worldToPanelLocal(panel.x, panel.z, yaw);
      if (Math.abs(placedLz - snappedLz) > pitchV * 0.6) continue;
      for (let du = -3; du <= 3; du++) {
        lxCandidates.add(placedLx + du * pitchU);
      }
    }
    for (const candidateLx of lxCandidates) {
      const snappedLx = clampPanelLocalLx(candidateLx, halfW, usablePts, yaw);
      const { x, z } = panelLocalToWorld(snappedLx, snappedLz, yaw);
      const valid = isValidAt(x, z);
      const dist = (x - hitX) ** 2 + (z - hitZ) ** 2;
      if (
        !best
        || (valid && !best.valid)
        || (valid === best.valid && dist < best.dist)
      ) {
        best = { x, z, valid, dist };
      }
    }
  }

  if (best) {
    return { x: best.x, z: best.z, valid: best.valid };
  }

  const fallback = snapPanelToLayoutGrid(
    hitX,
    hitZ,
    yaw,
    panelWidthM,
    panelDepthM,
    rowSpacingM,
    roofTiltDeg,
    gapM,
    usablePts
  );
  return { ...fallback, valid: isValidAt(fallback.x, fallback.z) };
}

/**
 * Grid aligned to longest roof edge; only places panels whose full footprint lies in the usable polygon.
 */
export function computePanelAutoLayoutPositions(input: PanelAutoLayoutInput): PanelPlacement[] {
  const {
    usablePts,
    buildingYaw,
    roofBuildingYaw = buildingYaw,
    structureType,
    panelWidthM,
    panelDepthM,
    rowSpacingM,
    panelGapM = PANEL_LAYOUT_GAP_M,
    roofTiltDeg,
    obstacles,
    existingPanels = [],
  } = input;

  if (usablePts.length < 3) return [];

  const yaw = buildingYaw;
  const { halfW: hw, halfD: hd } = panelFootprintHalfDims(panelWidthM, panelDepthM, roofTiltDeg);
  const gap = panelGapM;
  const inset = PANEL_LAYOUT_EDGE_INSET_M;
  const fitOpts: PanelRoofFitOptions = { panelWidthM, panelDepthM, tiltDeg: roofTiltDeg };
  const stepU = panelWidthM + gap;

  const { maxU, maxV } = localBounds(usablePts, yaw);
  const { uOrigin, vOrigin } = layoutGridOrigin(usablePts, yaw, hw, hd);
  const placements: PanelPlacement[] = [];

  const uEnd = maxU - hw - inset;
  const vEnd = maxV - hd - inset;

  if (uEnd < uOrigin || vEnd < vOrigin) return [];

  const placedSoFar: PlacedPanelFootprint[] = [...existingPanels];
  // Strict uniform grid: rows are exactly `pitchV` apart (tilted panel depth + row
  // spacing) and columns exactly `stepU` apart (panel width + gap) — the same grid the
  // manual snap uses. Slots outside the roof or hitting an obstacle / existing panel are
  // skipped, so what remains stays in clean, aligned rows.
  const tiltRad = (roofTiltDeg * Math.PI) / 180;
  const pitchV = panelDepthM * Math.cos(tiltRad) + rowSpacingM;
  if (pitchV < 1e-3) return placements;

  let row = 0;
  for (let v = vOrigin; v <= vEnd + 1e-6; v += pitchV) {
    const panelYaw = structureType
      ? resolvePanelYaw(structureType, roofBuildingYaw, row)
      : yaw;
    const validation: PanelSlotValidationInput = {
      panelYaw,
      usablePts,
      placed: placedSoFar,
      fitOpts,
      obstacles,
      gapM: gap,
    };

    for (let u = uOrigin; u <= uEnd + 1e-6; u += stepU) {
      const { x, z } = panelLocalToWorld(u, v, yaw);
      if (!isPanelSlotValid(x, z, validation)) continue;
      placedSoFar.push({ x, z, halfW: hw, halfD: hd, yaw: panelYaw });
      placements.push({ x, z });
    }
    row++;
  }

  return placements;
}

/** Snap a click position to the panel layout grid (aligned to roof edge). */
export function snapPanelToLayoutGrid(
  x: number,
  z: number,
  yaw: number,
  panelWidthM: number,
  panelDepthM: number,
  rowSpacingM: number = DEFAULT_ROW_SPACING_M,
  roofTiltDeg = 15,
  gapM = PANEL_LAYOUT_GAP_M,
  usablePts?: { x: number; y: number }[]
): { x: number; z: number } {
  const pitchU = panelWidthM + gapM;
  const tiltRad = (roofTiltDeg * Math.PI) / 180;
  const pitchV = panelDepthM * Math.cos(tiltRad) + rowSpacingM;
  const { halfW: hw, halfD: hd } = panelFootprintHalfDims(panelWidthM, panelDepthM, roofTiltDeg);
  const { uOrigin, vOrigin } = layoutGridOrigin(usablePts, yaw, hw, hd);
  const { lx, lz } = worldToPanelLocal(x, z, yaw);
  let slx = snapLxToGrid(lx, uOrigin, pitchU);
  let slz = snapLzToGrid(lz, vOrigin, pitchV);
  if (usablePts && usablePts.length > 2) {
    slx = clampPanelLocalLx(slx, hw, usablePts, yaw);
    slz = clampPanelLocalLz(slz, hd, usablePts, yaw);
  }
  return panelLocalToWorld(slx, slz, yaw);
}

/** Row placement anchor: snap along row width; depth snaps to nearest valid row lane. */
export function snapPanelRowAnchor(
  x: number,
  z: number,
  yaw: number,
  panelWidthM: number,
  panelDepthM: number,
  usablePts: { x: number; y: number }[] | undefined,
  placed: PlacedPanelFootprint[] = [],
  roofTiltDeg = 15,
  rowSpacingM = DEFAULT_ROW_SPACING_M,
  gapM = PANEL_LAYOUT_GAP_M
): { x: number; z: number } {
  const pitchLx = panelWidthM + gapM;
  const { halfW: hw, halfD: hd } = panelFootprintHalfDims(panelWidthM, panelDepthM, roofTiltDeg);
  const { uOrigin } = layoutGridOrigin(usablePts, yaw, hw, hd);
  const { lx, lz } = worldToPanelLocal(x, z, yaw);
  const lanes = collectRowLaneLzs(lz, hd, yaw, panelDepthM, usablePts, placed, roofTiltDeg, rowSpacingM);
  const rowLz = lanes[0] ?? clampPanelLocalLz(lz, hd, usablePts, yaw);
  let slx = snapLxToGrid(lx, uOrigin, pitchLx);
  slx = clampPanelLocalLx(slx, hw, usablePts, yaw);
  return panelLocalToWorld(slx, rowLz, yaw);
}

/** Positions for N modules in one row along panel width (building-local lx axis). */
export function computePanelRowPositions(
  anchorX: number,
  anchorZ: number,
  count: number,
  yaw: number,
  panelWidthM: number,
  gapM = PANEL_LAYOUT_GAP_M,
  anchor: 'center' | 'start' = 'center'
): PanelPlacement[] {
  if (count < 1) return [];

  const pitch = panelWidthM + gapM;
  const { lx: anchorLx, lz: anchorLz } = worldToPanelLocal(anchorX, anchorZ, yaw);
  const startLx = anchor === 'center' ? anchorLx - ((count - 1) * pitch) / 2 : anchorLx;

  const placements: PanelPlacement[] = [];
  for (let i = 0; i < count; i++) {
    placements.push(panelLocalToWorld(startLx + i * pitch, anchorLz, yaw));
  }
  return placements;
}

function buildPanelRowAtStartLx(
  startLx: number,
  anchorLz: number,
  count: number,
  pitch: number,
  yaw: number
): PanelPlacement[] {
  const placements: PanelPlacement[] = [];
  for (let i = 0; i < count; i++) {
    placements.push(panelLocalToWorld(startLx + i * pitch, anchorLz, yaw));
  }
  return placements;
}

/** True when every position in a row fits the roof and does not overlap existing panels. */
export function panelRowIsValid(
  positions: PanelPlacement[],
  yaw: number,
  usablePts: { x: number; y: number }[] | undefined,
  placed: PlacedPanelFootprint[] = [],
  gapM = PANEL_LAYOUT_GAP_M,
  fitOpts?: PanelRoofFitOptions,
  obstacles: LayoutObstacle[] = []
): boolean {
  if (positions.length === 0 || !fitOpts) return false;
  const { halfW, halfD } = panelFootprintHalfDims(
    fitOpts.panelWidthM,
    fitOpts.panelDepthM,
    fitOpts.tiltDeg
  );
  for (const pos of positions) {
    if (usablePts && usablePts.length > 2) {
      if (!panelFitsUsableRoof(pos.x, pos.z, halfW, halfD, yaw, usablePts, fitOpts)) {
        return false;
      }
    }
    if (panelHitsObstacle(pos.x, pos.z, halfW, halfD, yaw, obstacles)) {
      return false;
    }
    // Row spacing is pre-computed; only check against panels already on the roof.
    if (panelOverlapsAny(pos.x, pos.z, halfW, halfD, yaw, placed, gapM)) {
      return false;
    }
  }
  return true;
}

/**
 * Row positions for N modules, sliding along the roof edge until the full row fits
 * (or returning the closest valid row to the click anchor).
 */
export function computeFittedPanelRowPositions(
  anchorX: number,
  anchorZ: number,
  count: number,
  yaw: number,
  panelWidthM: number,
  panelDepthM: number,
  usablePts: { x: number; y: number }[] | undefined,
  placed: PlacedPanelFootprint[] = [],
  gapM = PANEL_LAYOUT_GAP_M,
  roofTiltDeg = 15,
  rowSpacingM = DEFAULT_ROW_SPACING_M,
  obstacles: LayoutObstacle[] = []
): PanelPlacement[] {
  if (count < 1) return [];

  const pitch = panelWidthM + gapM;
  const fitOpts: PanelRoofFitOptions = { panelWidthM, panelDepthM, tiltDeg: roofTiltDeg };
  const { halfW: hw, halfD: hd } = panelFootprintHalfDims(panelWidthM, panelDepthM, roofTiltDeg);
  const { lx: anchorLx, lz: rawLz } = worldToPanelLocal(anchorX, anchorZ, yaw);
  const inset = PANEL_LAYOUT_EDGE_INSET_M;

  const tryRowAt = (startLx: number, rowLz: number) =>
    buildPanelRowAtStartLx(startLx, rowLz, count, pitch, yaw);

  const findBestRow = (rowLz: number, centeredStart: number): PanelPlacement[] | null => {
    const centered = tryRowAt(centeredStart, rowLz);
    if (panelRowIsValid(centered, yaw, usablePts, placed, gapM, fitOpts, obstacles)) {
      return centered;
    }

    let minStart = centeredStart - count * pitch;
    let maxStart = centeredStart + count * pitch;
    if (usablePts && usablePts.length > 2) {
      const { minU, maxU } = localBounds(usablePts, yaw);
      minStart = minU + hw + inset;
      maxStart = maxU - hw - inset - (count - 1) * pitch;
    }

    if (maxStart < minStart) return null;

    let best: PanelPlacement[] | null = null;
    let bestDist = Infinity;
    const step = Math.max(pitch / 16, 0.02);

    for (let startLx = minStart; startLx <= maxStart + 1e-6; startLx += step) {
      const trial = tryRowAt(startLx, rowLz);
      if (!panelRowIsValid(trial, yaw, usablePts, placed, gapM, fitOpts, obstacles)) continue;
      const dist = Math.abs(startLx - centeredStart);
      if (dist < bestDist) {
        bestDist = dist;
        best = trial;
      }
    }
    return best;
  };

  const centeredStart = anchorLx - ((count - 1) * pitch) / 2;
  const candidateLzs = collectRowLaneLzs(
    rawLz,
    hd,
    yaw,
    panelDepthM,
    usablePts,
    placed,
    roofTiltDeg,
    rowSpacingM
  );

  let bestRow: PanelPlacement[] | null = null;
  let bestDist = Infinity;
  for (const rowLz of candidateLzs) {
    const row = findBestRow(rowLz, centeredStart);
    if (!row) continue;
    const rowCenterLx = worldToPanelLocal(row[0].x, row[0].z, yaw).lx + ((count - 1) * pitch) / 2;
    const dist = Math.abs(rowCenterLx - anchorLx) + Math.abs(rowLz - rawLz) * 0.25;
    if (dist < bestDist) {
      bestDist = dist;
      bestRow = row;
    }
  }

  return bestRow ?? [];
}

/** Full footprint check for manual placement (panel body + mount legs inside roof). */
export function panelFitsUsableRoof(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw: number,
  usablePts: { x: number; y: number }[],
  fitOpts?: PanelRoofFitOptions
): boolean {
  if (!panelFitsPolygon(cx, cz, halfW, halfD, yaw, usablePts)) return false;
  if (!fitOpts) return true;

  const mounts = computePanelMountFootprints(
    cx,
    cz,
    fitOpts.panelWidthM,
    fitOpts.panelDepthM,
    yaw,
    fitOpts.tiltDeg
  );
  return mounts.every((m) => mountPointInsideRoof(m.x, m.z, usablePts));
}
