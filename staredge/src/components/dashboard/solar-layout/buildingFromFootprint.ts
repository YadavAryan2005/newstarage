import {
  BUILDING_ROOF_DECK_HEX,
  BUILDING_MAX_HEIGHT_M,
  BUILDING_MIN_HEIGHT_M,
  BUILDING_PARAPET_HEIGHT_M,
  BUILDING_PLINTH_HEIGHT_M,
  BUILDING_ROOF_SLAB_M,
} from './constants';
import {
  createTerraceDeckTexture,
  createWallTexture,
} from './buildingMaterials';
import { ensureCcwPoints } from './polygonGeometry';

export interface FootprintPoint {
  x: number;
  y: number;
}

export interface FootprintBuildingParams {
  pts: FootprintPoint[];
  usablePts: FootprintPoint[];
  /** Parapet / edge clearance (m). When 0, terrace uses full footprint and no parapet ring. */
  roofSetbackM: number;
  grossAreaM2: number;
  spanW: number;
  spanD: number;
  /** Parapet wall height (m) around the roof edge. 0 hides it. */
  parapetHeightM?: number;
}

export interface FootprintBuildingResult {
  group: unknown;
  roofDeckY: number;
  /** Walkable terrace surface — use for panel placement raycasts. */
  panelMountY: number;
  /** Outer building footprint (walls). */
  footprintShape: unknown;
  /** Walkable terrace polygon in scene XZ. */
  terracePts: FootprintPoint[];
  roofDeckMesh: unknown;
  /** Parapet ring group — scale its Y to change parapet height without a rebuild. */
  parapetGroup: unknown;
}

export function estimateBuildingHeightM(grossAreaM2: number, spanW: number, spanD: number): number {
  const span = Math.max(spanW, spanD);
  let h: number;
  if (grossAreaM2 < 45) h = 3.0;
  else if (grossAreaM2 < 100) h = 3.15 + grossAreaM2 / 500;
  else if (grossAreaM2 < 250) h = 3.35 + grossAreaM2 / 700;
  else if (grossAreaM2 < 600) h = 3.65 + grossAreaM2 / 900;
  else h = 4.2 + grossAreaM2 / 1400;

  if (span > 35) h = Math.min(h, 4.2);
  if (span > 55) h = Math.min(h, 3.8);

  return Math.min(Math.max(h, BUILDING_MIN_HEIGHT_M), BUILDING_MAX_HEIGHT_M);
}

type ThreeLike = {
  Shape: new () => {
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
    holes: unknown[];
  };
  ExtrudeGeometry: new (
    s: unknown,
    o: { depth: number; bevelEnabled: boolean; bevelThickness?: number; bevelSize?: number }
  ) => { rotateX: (a: number) => void; computeVertexNormals: () => void };
  ShapeGeometry: new (s: unknown) => {
    rotateX: (a: number) => void;
    translate: (x: number, y: number, z: number) => void;
  };
  BoxGeometry: new (w: number, h: number, d: number) => unknown;
  CylinderGeometry: new (
    rt: number,
    rb: number,
    h: number,
    seg: number
  ) => unknown;
  MeshStandardMaterial: new (o: object) => unknown;
  Mesh: new (g: unknown, m: unknown) => unknown;
  Group: new () => {
    add: (o: unknown) => void;
    position: { y: number };
    scale: { y: number };
    visible: boolean;
    userData?: Record<string, unknown>;
  };
  CanvasTexture: new (c: HTMLCanvasElement) => unknown;
  RepeatWrapping: number;
};

function traceFootprintOnShape(
  shape: { moveTo: (x: number, y: number) => void; lineTo: (x: number, y: number) => void },
  pts: FootprintPoint[]
): void {
  pts.forEach((p, i) => {
    if (i === 0) shape.moveTo(p.x, -p.y);
    else shape.lineTo(p.x, -p.y);
  });
}

function makeShape(THREE: ThreeLike, pts: FootprintPoint[], wantCcw: boolean) {
  let ordered = ensureCcwPoints(pts);
  if (!wantCcw) ordered = [...ordered].reverse();
  const shape = new THREE.Shape();
  traceFootprintOnShape(shape, ordered);
  return shape;
}

function extrudeFootprint(
  THREE: ThreeLike,
  shape: unknown,
  depth: number,
  material: unknown,
  bevel = false
): unknown {
  const geo = new THREE.ExtrudeGeometry(
    shape,
    bevel
      ? { depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03 }
      : { depth, bevelEnabled: false }
  );
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material) as {
    castShadow: boolean;
    receiveShadow: boolean;
    position: { y: number };
    geometry: unknown;
  };
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Terrace RCC building from map footprint: plinth, textured walls, slab, parapet + coping, services.
 */
function terracePoints(
  outerPts: FootprintPoint[],
  usablePts: FootprintPoint[],
  roofSetbackM: number
): FootprintPoint[] {
  if (roofSetbackM <= 0 || usablePts.length < 3) {
    return outerPts.map((p) => ({ ...p }));
  }
  return usablePts.map((p) => ({ ...p }));
}

export function createFootprintBuildingGroup(
  THREE: ThreeLike,
  params: FootprintBuildingParams
): FootprintBuildingResult {
  const { pts, usablePts, roofSetbackM, grossAreaM2, spanW, spanD } = params;
  const terracePts = terracePoints(pts, usablePts, roofSetbackM);
  const parapetHeightM = params.parapetHeightM ?? BUILDING_PARAPET_HEIGHT_M;
  const totalH = estimateBuildingHeightM(grossAreaM2, spanW, spanD);
  const slabT = BUILDING_ROOF_SLAB_M;
  const plinthH = BUILDING_PLINTH_HEIGHT_M;
  const upperWallH = Math.max(totalH - slabT - plinthH, 2.2);
  const wallTopY = plinthH + upperWallH;
  const roofDeckY = wallTopY + slabT;

  const texThree = THREE as Parameters<typeof createWallTexture>[0];
  const wallMap = createWallTexture(texThree);
  const deckMap = createTerraceDeckTexture(texThree);

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  const roofDeckMat = new THREE.MeshStandardMaterial({
    map: deckMap,
    color: BUILDING_ROOF_DECK_HEX,
    roughness: 0.82,
    metalness: 0.02,
  });
  const parapetMat = new THREE.MeshStandardMaterial({
    map: wallMap,
    color: 0xf8fafc,
    roughness: 0.9,
    metalness: 0.02,
  });

  const footprintShape = makeShape(THREE, pts, true);
  const group = new THREE.Group();

  // Building mass: ONE solid extrusion from the ground to the roof top, finished with a
  // two-material array so the geometry's own faces carry the material —
  //   group 0 (top/bottom caps) → roof-deck material  (the top cap *is* the roof)
  //   group 1 (vertical sides)  → wall material
  // A single watertight mesh means every wall→wall and wall→roof corner is one sharp
  // geometric edge: no stacked plinth/wall/slab pieces, no coplanar faces to z-fight,
  // and no separately-lit wall-top rim that reads as a bright seam when zoomed in.
  const massGeo = new THREE.ExtrudeGeometry(footprintShape, {
    depth: roofDeckY,
    bevelEnabled: false,
  });
  massGeo.rotateX(-Math.PI / 2);
  massGeo.computeVertexNormals();
  const roofDeckMesh = new THREE.Mesh(massGeo, [roofDeckMat, wallMat]) as {
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder?: number;
    userData?: Record<string, unknown>;
  };
  roofDeckMesh.castShadow = true;
  roofDeckMesh.receiveShadow = true;
  roofDeckMesh.renderOrder = 2;
  roofDeckMesh.userData = { exportMaterialRole: 'wall', isRoofDeck: true };
  group.add(roofDeckMesh);

  // Parapet wall = a thin upright box laid along EACH footprint edge, so it is always an
  // edge-only ring of walls — the roof inside is never filled, at any height. Built at
  // UNIT (1 m) height inside its own group so the editor scales Y to the chosen height
  // live (no rebuild). visible toggles off when the height is ~0.
  const PARAPET_THICKNESS_M = 0.2;
  const parapetGroup = new THREE.Group();
  const ring = ensureCcwPoints(pts);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const dx = b.x - a.x;
    const dz = b.y - a.y;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    // Overlap the corners by the wall thickness so adjacent segments meet cleanly.
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(len + PARAPET_THICKNESS_M, 1, PARAPET_THICKNESS_M),
      parapetMat
    ) as {
      position: { set: (x: number, y: number, z: number) => void };
      rotation: { y: number };
      castShadow: boolean;
      receiveShadow: boolean;
    };
    seg.position.set((a.x + b.x) / 2, 0.5, (a.y + b.y) / 2);
    seg.rotation.y = -Math.atan2(dz, dx);
    seg.castShadow = true;
    seg.receiveShadow = true;
    parapetGroup.add(seg);
  }
  parapetGroup.position.y = roofDeckY;
  parapetGroup.scale.y = Math.max(0.0001, parapetHeightM);
  parapetGroup.visible = parapetHeightM > 0.01;
  parapetGroup.userData = { exportMaterialRole: 'parapet', isParapet: true };
  group.add(parapetGroup);

  const panelMountY = roofDeckY + 0.002;

  return {
    group,
    roofDeckY,
    panelMountY,
    footprintShape,
    terracePts,
    roofDeckMesh,
    parapetGroup,
  };
}

/**
 * Solid footprint mass for GLB / USDZ export.
 * Hollow wall extrusions with shape holes often export as wireframes in Preview / AR viewers.
 */
export function createSolidExportBuildingGroup(
  THREE: ThreeLike,
  params: FootprintBuildingParams
): unknown {
  const { pts, grossAreaM2, spanW, spanD } = params;
  const totalH = estimateBuildingHeightM(grossAreaM2, spanW, spanD);
  const slabT = BUILDING_ROOF_SLAB_M;
  const plinthH = BUILDING_PLINTH_HEIGHT_M;
  const upperWallH = Math.max(totalH - slabT - plinthH, 2.2);
  const wallTopY = plinthH + upperWallH;

  const solidShape = makeShape(THREE, pts, true);
  const group = new THREE.Group();

  const texThree = THREE as Parameters<typeof createWallTexture>[0];
  const wallMap = createWallTexture(texThree);
  const deckMap = createTerraceDeckTexture(texThree);

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.95,
    metalness: 0,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: deckMap,
    color: BUILDING_ROOF_DECK_HEX,
    roughness: 0.82,
    metalness: 0.02,
  });

  const plinth = extrudeFootprint(THREE, solidShape, plinthH, plinthMat);
  (plinth as { userData?: Record<string, unknown> }).userData = { exportMaterialRole: 'plinth' };
  group.add(plinth);

  const walls = extrudeFootprint(THREE, solidShape, upperWallH, wallMat);
  (walls as { position: { y: number } }).position.y = plinthH;
  (walls as { userData?: Record<string, unknown> }).userData = { exportMaterialRole: 'wall' };
  group.add(walls);

  const roof = extrudeFootprint(THREE, solidShape, slabT, roofMat);
  (roof as { position: { y: number } }).position.y = wallTopY;
  (roof as { userData?: Record<string, unknown> }).userData = {
    exportMaterialRole: 'roof',
    isRoofDeck: true,
  };
  group.add(roof);

  return group;
}
