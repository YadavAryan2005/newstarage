/**
 * Custom "obstacle area" for the solar layout editor.
 *
 * The user traces a polygon footprint on the roof and enters a height; this module
 * turns those corner points into a white extruded 3D box whose base matches the
 * traced shape exactly. An optional parapet wall can be raised around the top rim.
 *
 * Geometry is built in footprint-centroid–local coordinates and the returned group
 * is positioned at (centroidX, baseY, centroidZ). Keeping the centre at the group
 * origin means `group.position.x/z` is always the obstacle centre — consistent with
 * the procedural site obstacles — so drag-move and panel auto-layout avoidance both
 * read the live position directly.
 */

import {
  OBSTACLE_AREA_TYPE,
  OBSTACLE_AREA_FILL_HEX,
  OBSTACLE_AREA_EDGE_HEX,
  OBSTACLE_AREA_PARAPET_HEX,
  OBSTACLE_AREA_PARAPET_THICKNESS_M,
} from './constants';

type ThreeLib = any;
type AreaGroup = any;

export interface ObstacleAreaPoint {
  x: number;
  z: number;
}

export interface ObstacleAreaFootprint {
  /** Footprint centroid in world XZ. */
  centerX: number;
  centerZ: number;
  /** Corner points relative to the centroid (CCW or CW as traced). */
  localPts: ObstacleAreaPoint[];
  /** Axis-aligned half-extents of the local footprint (for panel avoidance). */
  halfW: number;
  halfD: number;
  /** Bounding radius (m) — outer fallback used by panel collision. */
  radiusM: number;
  /** Footprint area (m²). */
  areaM2: number;
}

export interface CreateObstacleAreaOptions {
  /** Traced corner points in world XZ (>= 3). */
  pointsXZ: ObstacleAreaPoint[];
  /** Extrusion height in metres. */
  heightM: number;
  /** Parapet wall height raised around the top rim (0 = none). */
  parapetM?: number;
  /** Roof surface height the box base sits on. */
  baseY: number;
}

/** Shoelace area of a footprint defined in XZ. */
export function obstacleAreaM2(pts: ObstacleAreaPoint[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return Math.abs(sum) / 2;
}

/** Derive the centroid-local footprint (centre, local corners, bounds) from world points. */
export function computeObstacleAreaFootprint(pointsXZ: ObstacleAreaPoint[]): ObstacleAreaFootprint {
  const n = Math.max(pointsXZ.length, 1);
  const centerX = pointsXZ.reduce((s, p) => s + p.x, 0) / n;
  const centerZ = pointsXZ.reduce((s, p) => s + p.z, 0) / n;
  const localPts = pointsXZ.map((p) => ({ x: p.x - centerX, z: p.z - centerZ }));

  let maxAbsX = 0;
  let maxAbsZ = 0;
  let radiusM = 0;
  for (const p of localPts) {
    maxAbsX = Math.max(maxAbsX, Math.abs(p.x));
    maxAbsZ = Math.max(maxAbsZ, Math.abs(p.z));
    radiusM = Math.max(radiusM, Math.hypot(p.x, p.z));
  }

  return {
    centerX,
    centerZ,
    localPts,
    halfW: Math.max(maxAbsX, 0.05),
    halfD: Math.max(maxAbsZ, 0.05),
    radiusM: Math.max(radiusM, 0.1),
    areaM2: obstacleAreaM2(pointsXZ),
  };
}

/** Edge length label: "12.34 m" (matches the 2D map's edge-distance format). */
function formatEdgeLength(meters: number): string {
  return meters >= 100 ? `${meters.toFixed(1)} m` : `${meters.toFixed(2)} m`;
}

interface Pt2 {
  x: number;
  y: number;
}

/** |shoelace| area of a 2D ring. */
function ringAreaAbs(pts: Pt2[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

/** Intersection of two infinite lines given as point + unit direction (null if parallel). */
function lineIntersect(p0: Pt2, d0: Pt2, p1: Pt2, d1: Pt2): Pt2 | null {
  const denom = d0.x * d1.y - d0.y * d1.x;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((p1.x - p0.x) * d1.y - (p1.y - p0.y) * d1.x) / denom;
  return { x: p0.x + t * d0.x, y: p0.y + t * d0.y };
}

/**
 * Inset a closed polygon inward by `dist` with mitred corners (each new vertex is the
 * intersection of the two adjacent offset edges). Winding-independent: each edge is
 * offset toward the footprint centroid. Returns null on a degenerate result.
 */
function insetRingMiter(pts: Pt2[], dist: number): Pt2[] | null {
  const n = pts.length;
  if (n < 3) return null;
  const cx = pts.reduce((s, p) => s + p.x, 0) / n;
  const cy = pts.reduce((s, p) => s + p.y, 0) / n;
  // Offset line for each edge i (from pts[i] to pts[i+1]).
  const edges: { p: Pt2; d: Pt2 }[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1e-6;
    const ux = dx / len;
    const uy = dy / len;
    let nx = -uy;
    let ny = ux;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (nx * (cx - mx) + ny * (cy - my) < 0) {
      nx = -nx;
      ny = -ny;
    }
    edges.push({ p: { x: a.x + nx * dist, y: a.y + ny * dist }, d: { x: ux, y: uy } });
  }
  // New vertex i = intersection of offset edge (i-1) and offset edge (i).
  const out: Pt2[] = [];
  for (let i = 0; i < n; i++) {
    const e0 = edges[(i - 1 + n) % n];
    const e1 = edges[i];
    const hit = lineIntersect(e0.p, e0.d, e1.p, e1.d);
    if (!hit) return null;
    out.push(hit);
  }
  return out;
}

/** Camera-facing text sprite drawn on a canvas (no extra Three.js add-ons). */
function makeEdgeLabelSprite(THREE: ThreeLib, text: string): AreaGroup {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 24, 240, 48, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.7, 0.64, 1);
  sprite.renderOrder = 50;
  sprite.userData = { exportSkip: true, isObstacleAreaLabel: true };
  return sprite;
}

/** Disposes geometries/materials of everything under a group (recursively). */
function disposeChildren(group: AreaGroup): void {
  const stack: AreaGroup[] = [...group.children];
  while (stack.length) {
    const child = stack.pop();
    if (!child) continue;
    if (child.children?.length) stack.push(...child.children);
    child.geometry?.dispose?.();
    const mat = child.material;
    if (Array.isArray(mat)) mat.forEach((m: any) => m?.dispose?.());
    else mat?.dispose?.();
    const sprMap = child.material?.map;
    sprMap?.dispose?.();
  }
  group.clear?.();
}

/**
 * Build the visual + collision group for a drawn obstacle area.
 *
 * Returns a Three.js group whose `userData.rebuild(heightM, parapetM)` re-extrudes in
 * place, so the live object editor's sliders can resize it without re-tracing.
 */
export function createObstacleAreaGroup(THREE: ThreeLib, options: CreateObstacleAreaOptions): AreaGroup {
  const fp = computeObstacleAreaFootprint(options.pointsXZ);

  const wrapper = new THREE.Group() as AreaGroup;
  wrapper.position.set(fp.centerX, options.baseY, fp.centerZ);

  // Footprint in the shape's 2D space: (X, -Z) so that extruding along +Z then
  // rotating -90° about X lands the footprint back in world XZ rising along +Y.
  const shapePts = fp.localPts.map((p) => ({ x: p.x, y: -p.z }));

  const makeShape = (pts: { x: number; y: number }[]) => {
    const shape = new THREE.Shape();
    pts.forEach((p, i) => (i === 0 ? shape.moveTo(p.x, p.y) : shape.lineTo(p.x, p.y)));
    shape.closePath();
    return shape;
  };

  let curH = Math.max(0.05, options.heightM);
  let curP = Math.max(0, options.parapetM ?? 0);
  // Edge-length labels are only shown while the obstacle is selected.
  let labelsVisible = false;
  let edgeLabelGroup: AreaGroup = null;

  const build = () => {
    const h = curH;
    const p = curP;
    // Dispose the previous build's geometries/materials before rebuilding in place.
    disposeChildren(wrapper);

    // Materials are created per build so the disposal above never frees a material
    // still referenced by the new meshes.
    const fillMat = new THREE.MeshStandardMaterial({
      color: OBSTACLE_AREA_FILL_HEX,
      roughness: 0.82,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const edgeMat = new THREE.LineBasicMaterial({ color: OBSTACLE_AREA_EDGE_HEX });

    // --- White extruded mass -------------------------------------------------
    const geo = new THREE.ExtrudeGeometry(makeShape(shapePts), { depth: h, bevelEnabled: false, steps: 1 });
    geo.rotateX(-Math.PI / 2);

    const mass = new THREE.Mesh(geo, fillMat);
    mass.castShadow = true;
    mass.receiveShadow = true;
    // Marks the box (incl. its top cap) as a surface other obstacles can be stacked on.
    mass.userData = { isObstacleAreaTop: true };
    wrapper.add(mass);

    // --- Crisp box edges (outline only — no corner markers, no dimension label) ---
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), edgeMat);
    edges.renderOrder = 6;
    wrapper.add(edges);

    // --- Optional parapet wall raised around the top rim ---------------------
    // One continuous ring extrusion (outer = footprint, inner = mitred inset) so the
    // corners meet sharply, instead of per-edge boxes that overlap at the corners.
    if (p > 0.01) {
      const minHalf = Math.min(fp.halfW, fp.halfD);
      const t = Math.min(OBSTACLE_AREA_PARAPET_THICKNESS_M, Math.max(0.04, minHalf * 0.5));
      const innerPts = insetRingMiter(shapePts, t);
      const outerArea = ringAreaAbs(shapePts);
      if (innerPts && ringAreaAbs(innerPts) > 0.02 && ringAreaAbs(innerPts) < outerArea * 0.985) {
        const parapetShape = makeShape(shapePts);
        const hole = new THREE.Path();
        innerPts.forEach((q, i) => (i === 0 ? hole.moveTo(q.x, q.y) : hole.lineTo(q.x, q.y)));
        hole.closePath();
        parapetShape.holes.push(hole);

        const pGeo = new THREE.ExtrudeGeometry(parapetShape, { depth: p, bevelEnabled: false, steps: 1 });
        pGeo.rotateX(-Math.PI / 2);
        pGeo.translate(0, h, 0); // sit on top of the box rim

        const parapetMat = new THREE.MeshStandardMaterial({
          color: OBSTACLE_AREA_PARAPET_HEX,
          roughness: 0.85,
          metalness: 0.02,
          side: THREE.DoubleSide,
        });
        const parapet = new THREE.Mesh(pGeo, parapetMat);
        parapet.castShadow = true;
        parapet.receiveShadow = true;
        wrapper.add(parapet);

        const pEdges = new THREE.LineSegments(new THREE.EdgesGeometry(pGeo, 1), edgeMat);
        pEdges.renderOrder = 6;
        wrapper.add(pEdges);
      }
    }

    // --- Edge-length labels (one per footprint side; shown only when selected) ---
    edgeLabelGroup = new THREE.Group();
    edgeLabelGroup.userData = { exportSkip: true };
    edgeLabelGroup.visible = labelsVisible;
    const lp = fp.localPts;
    const ln = lp.length;
    const labelY = h + p + 0.05; // ride on the top rim
    for (let i = 0; i < ln; i++) {
      const a = lp[i];
      const b = lp[(i + 1) % ln];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-3) continue;
      const label = makeEdgeLabelSprite(THREE, formatEdgeLength(len));
      label.position.set((a.x + b.x) / 2, labelY, (a.z + b.z) / 2);
      edgeLabelGroup.add(label);
    }
    wrapper.add(edgeLabelGroup);

    wrapper.userData.heightM = h;
    wrapper.userData.hgt = h;
    wrapper.userData.parapetM = p;
  };

  build();

  wrapper.userData = {
    ...wrapper.userData,
    isObject: true,
    isObstacle: true,
    isObstacleArea: true,
    isPanelTop: true,
    type: OBSTACLE_AREA_TYPE,
    heightM: curH,
    hgt: curH,
    parapetM: curP,
    tilt: 0,
    baseY: options.baseY,
    obstacleYaw: 0,
    obstacleRadiusM: fp.radiusM,
    areaM2: fp.areaM2,
    // Footprint for panel auto-layout avoidance (oriented box in local axes).
    footprint: { halfW: fp.halfW, halfD: fp.halfD, radiusM: fp.radiusM, yaw: 0 },
    // Centroid-local corner points (XZ) — used to place panels on the box top.
    footprintLocal: fp.localPts.map((p) => ({ x: p.x, z: p.z })),
    rebuild: (h: number, parapet?: number) => {
      curH = Math.max(0.05, h);
      if (parapet != null) curP = Math.max(0, parapet);
      build();
    },
    // Live object editor: height comes through updateProps; parapet has its own setter.
    updateProps: (_tilt: number, h: number) => {
      curH = Math.max(0.05, h);
      build();
    },
    setParapet: (parapet: number) => {
      curP = Math.max(0, parapet);
      build();
    },
    // Toggle the per-edge length labels (called on select / deselect).
    setEdgeLabelsVisible: (visible: boolean) => {
      labelsVisible = visible;
      if (edgeLabelGroup) edgeLabelGroup.visible = visible;
    },
  };

  return wrapper;
}
