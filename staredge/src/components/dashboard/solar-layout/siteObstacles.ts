/** Procedural 3D site obstacles for the solar layout editor (trees, tanks, structures). */

import {
  COCONUT_TREE_BASE_HEIGHT_M,
  COCONUT_TREE_CANOPY_RADIUS_M,
  DEFAULT_TREE_HEIGHT_M,
  NEEM_TREE_BASE_HEIGHT_M,
  NEEM_TREE_CANOPY_RADIUS_M,
} from './constants';

type ThreeLib = any;
type ObstacleMesh = any;
type ObstacleGroup = any;

const CYL_SEG = 32;
const SPH_SEG = 24;
const ROUND_SEG = 28;

export interface SiteObstacleOptions {
  treeHeightM?: number;
}

export interface ObstaclePreviewBounds {
  w: number;
  h: number;
  d: number;
  radiusM: number;
}

export interface TreeObstacleRefs {
  modelGroup: ObstacleGroup;
  shadowDisc: ObstacleMesh;
  baseHeightM: number;
  canopyRadiusM: number;
}

function shade(mesh: ObstacleMesh): void {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
}

function roofContactPad(THREE: ThreeLib, widthM: number, depthM: number): ObstacleMesh {
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(widthM * 1.04, 0.025, depthM * 1.04),
    stdMat(THREE, 0xd1d5db, { roughness: 0.92, metalness: 0.02 })
  ) as ObstacleMesh;
  pad.position.y = 0.012;
  shade(pad);
  return pad;
}

function stdMat(
  THREE: ThreeLib,
  color: number,
  opts: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number } = {}
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

function groundShadow(THREE: ThreeLib, radius: number): ObstacleMesh {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, ROUND_SEG),
    new THREE.MeshStandardMaterial({ color: 0x141c28, roughness: 1, transparent: true, opacity: 0.38 })
  ) as ObstacleMesh;
  disc.rotation!.x = -Math.PI / 2;
  disc.position.y = 0.015;
  disc.receiveShadow = true;
  disc.userData = { isShadowDisc: true, exportSkip: true };
  return disc;
}

export function isTreeObstacleType(type: string): boolean {
  return type.startsWith('tree');
}

export function getDefaultTreeHeight(_type: string): number {
  return DEFAULT_TREE_HEIGHT_M;
}

export function getTreeBaseHeight(type: string): number {
  return type === 'treeCoconut' ? COCONUT_TREE_BASE_HEIGHT_M : NEEM_TREE_BASE_HEIGHT_M;
}

export function treeObstacleRadiusM(type: string, heightM: number): number {
  const baseH = getTreeBaseHeight(type);
  const baseR = type === 'treeCoconut' ? COCONUT_TREE_CANOPY_RADIUS_M : NEEM_TREE_CANOPY_RADIUS_M;
  return baseR * (heightM / baseH);
}

export function getObstaclePreviewBounds(type: string, treeHeightM?: number): ObstaclePreviewBounds {
  switch (type) {
    case 'waterTankRound':
      return { w: 1.56, h: 1.72, d: 1.56, radiusM: 0.82 };
    case 'waterTankSquare':
      return { w: 1.35, h: 1.28, d: 1.35, radiusM: 0.95 };
    case 'stairRoom':
      return { w: 2.5, h: 2.85, d: 3.5, radiusM: 2.05 };
    case 'acUnit':
      return { w: 0.95, h: 0.72, d: 0.42, radiusM: 0.55 };
    case 'treeCoconut':
    case 'treeNeem': {
      const h = treeHeightM ?? DEFAULT_TREE_HEIGHT_M;
      const radiusM = treeObstacleRadiusM(type, h);
      return { w: radiusM * 2.2, h, d: radiusM * 2.2, radiusM };
    }
    default:
      return { w: 1, h: 1, d: 1, radiusM: 0.6 };
  }
}

export function obstacleFootprintRadiusM(type: string, treeHeightM?: number): number {
  if (isTreeObstacleType(type)) {
    return treeObstacleRadiusM(type, treeHeightM ?? DEFAULT_TREE_HEIGHT_M);
  }
  return getObstaclePreviewBounds(type).radiusM;
}

/** Footprint for panel collision — trees use canopy circle; rooftop items use oriented boxes. */
export function toLayoutObstacleFootprint(
  type: string,
  x: number,
  z: number,
  treeHeightM?: number,
  yaw = 0
): {
  x: number;
  z: number;
  radiusM: number;
  halfW?: number;
  halfD?: number;
  yaw?: number;
} {
  const bounds = getObstaclePreviewBounds(type, treeHeightM);
  const radiusM = obstacleFootprintRadiusM(type, treeHeightM);
  if (isTreeObstacleType(type)) {
    return { x, z, radiusM };
  }
  return {
    x,
    z,
    radiusM,
    halfW: bounds.w / 2,
    halfD: bounds.d / 2,
    yaw,
  };
}

export function applyTreeHeight(refs: TreeObstacleRefs, heightM: number): void {
  const scale = Math.max(0.5, heightM / refs.baseHeightM);
  refs.modelGroup.scale?.set(scale, scale, scale);
  refs.shadowDisc.scale?.set(scale, scale, 1);
}

function buildRoundWaterTank(THREE: ThreeLib): ObstacleGroup {
  const group = new THREE.Group() as ObstacleGroup;
  const tankMat = stdMat(THREE, 0x1e3a5f, { roughness: 0.55, metalness: 0.12 });
  const bandMat = stdMat(THREE, 0x94a3b8, { roughness: 0.35, metalness: 0.55 });
  const lidMat = stdMat(THREE, 0x0f172a, { roughness: 0.45, metalness: 0.2 });

  group.add(roofContactPad(THREE, 1.56, 1.56));

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.18, CYL_SEG), bandMat) as ObstacleMesh;
  base.position.y = 0.09;
  shade(base);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.7, 1.35, CYL_SEG), tankMat) as ObstacleMesh;
  body.position.y = 0.85;
  shade(body);

  const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.035, 12, ROUND_SEG), bandMat) as ObstacleMesh;
  band1.position.y = 0.55;
  band1.rotation.x = Math.PI / 2;
  shade(band1);

  const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.03, 12, ROUND_SEG), bandMat) as ObstacleMesh;
  band2.position.y = 1.15;
  band2.rotation.x = Math.PI / 2;
  shade(band2);

  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, SPH_SEG, 18, 0, Math.PI * 2, 0, Math.PI / 2),
    lidMat
  ) as ObstacleMesh;
  lid.position.y = 1.52;
  shade(lid);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), bandMat) as ObstacleMesh;
  cap.position.y = 1.68;
  shade(cap);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 12), bandMat) as ObstacleMesh;
  pipe.position.set!(0.55, 0.45, 0);
  pipe.rotation.z = Math.PI / 2;
  shade(pipe);

  group.add(base, body, band1, band2, lid, cap, pipe);
  return group;
}

function buildSquareWaterTank(THREE: ThreeLib): ObstacleGroup {
  const group = new THREE.Group() as ObstacleGroup;
  const wallMat = stdMat(THREE, 0xd1d5db, { roughness: 0.82 });
  const rimMat = stdMat(THREE, 0x64748b, { roughness: 0.4, metalness: 0.35 });
  const lidMat = stdMat(THREE, 0xf8fafc, { roughness: 0.65 });

  group.add(roofContactPad(THREE, 1.35, 1.35));

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 1.35), rimMat) as ObstacleMesh;
  plinth.position.y = 0.06;
  shade(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.05, 1.22), wallMat) as ObstacleMesh;
  body.position.y = 0.64;
  shade(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.1, 1.28), lidMat) as ObstacleMesh;
  lid.position.y = 1.22;
  shade(lid);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.06, 1.34), rimMat) as ObstacleMesh;
  rim.position.y = 1.15;
  shade(rim);

  const cornerPost = (x: number, z: number) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), rimMat) as ObstacleMesh;
    post.position.set!(x, 0.62, z);
    shade(post);
    group.add(post);
  };
  cornerPost(0.58, 0.58);
  cornerPost(-0.58, 0.58);
  cornerPost(0.58, -0.58);
  cornerPost(-0.58, -0.58);

  const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.45), stdMat(THREE, 0x475569, { metalness: 0.4 }));
  (hatch as ObstacleMesh).position.y = 1.28;
  shade(hatch as ObstacleMesh);

  group.add(plinth, body, lid, rim, hatch);
  return group;
}

function buildStairRoom(THREE: ThreeLib): ObstacleGroup {
  const group = new THREE.Group() as ObstacleGroup;
  const wallMat = stdMat(THREE, 0xe2e8f0, { roughness: 0.88 });
  const roofMat = stdMat(THREE, 0xcbd5e1, { roughness: 0.75 });
  const doorMat = stdMat(THREE, 0x78350f, { roughness: 0.9 });
  const glassMat = stdMat(THREE, 0x7dd3fc, { roughness: 0.15, metalness: 0.1, emissive: 0x0c4a6e, emissiveIntensity: 0.08 });

  group.add(roofContactPad(THREE, 2.5, 3.5));

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 3.5), wallMat) as ObstacleMesh;
  body.position.y = 1.25;
  shade(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.15, 3.7), roofMat) as ObstacleMesh;
  roof.position.y = 2.58;
  shade(roof);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.22, 3.62), wallMat) as ObstacleMesh;
  parapet.position.y = 2.72;
  shade(parapet);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.06), doorMat) as ObstacleMesh;
  door.position.set!(0, 1, 1.76);
  shade(door);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.12, 0.04), stdMat(THREE, 0x57534e, { roughness: 0.7 })) as ObstacleMesh;
  doorFrame.position.set!(0, 1, 1.74);
  shade(doorFrame);

  const window = (x: number, y: number, z: number) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.05), stdMat(THREE, 0x64748b, { metalness: 0.3 })) as ObstacleMesh;
    frame.position.set!(x, y, z);
    shade(frame);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.02), glassMat) as ObstacleMesh;
    pane.position.set!(x, y, z + (z > 0 ? 0.03 : -0.03));
    shade(pane);
    group.add(frame, pane);
  };
  window(0.85, 1.6, 1.76);
  window(-0.85, 1.6, 1.76);

  group.add(body, roof, parapet, door, doorFrame);
  return group;
}

function buildAcUnit(THREE: ThreeLib): ObstacleGroup {
  const group = new THREE.Group() as ObstacleGroup;
  const bodyMat = stdMat(THREE, 0xf1f5f9, { roughness: 0.55, metalness: 0.15 });
  const grilleMat = stdMat(THREE, 0x334155, { roughness: 0.4, metalness: 0.45 });
  const fanMat = stdMat(THREE, 0x1e293b, { roughness: 0.35, metalness: 0.5 });

  group.add(roofContactPad(THREE, 0.95, 0.42));

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.42), bodyMat) as ObstacleMesh;
  body.position.y = 0.36;
  shade(body);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.55, 0.04), grilleMat) as ObstacleMesh;
  grille.position.set!(0, 0.38, 0.23);
  shade(grille);

  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, ROUND_SEG), fanMat) as ObstacleMesh;
  fan.position.set!(0, 0.38, 0.26);
  fan.rotation.x = Math.PI / 2;
  shade(fan);

  const feet = [-0.35, 0.35].map((x) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), grilleMat) as ObstacleMesh;
    foot.position.set!(x, 0.03, 0);
    shade(foot);
    return foot;
  });

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.25, 8), fanMat) as ObstacleMesh;
  pipe.position.set!(-0.42, 0.45, 0);
  pipe.rotation.z = Math.PI / 2;
  shade(pipe);

  group.add(body, grille, fan, pipe, ...feet);
  return group;
}

/**
 * One coconut frond: a tapered rachis that arches up from the crown then droops at the tip,
 * lined with two rows of leaflets so the canopy reads as a feather, not a spike.
 */
function addPalmFrond(
  THREE: ThreeLib,
  parent: ObstacleGroup,
  opts: {
    yaw: number;
    crownY: number;
    length: number;
    rise: number;
    droop: number;
    mats: { rachis: unknown; leaf: unknown; tip: unknown };
  }
): void {
  const { yaw, crownY, length: L, rise, droop, mats } = opts;
  const frond = new THREE.Group() as ObstacleGroup;
  frond.position.set!(0, crownY, 0);
  frond.rotation.y = yaw;
  parent.add(frond);

  // Rachis arch in the frond's local XY plane (x = outward, y = up): rises gently, then droops.
  const archX = (u: number) => L * u;
  const archY = (u: number) => rise * Math.sin(Math.PI * Math.min(u * 1.6, 1) * 0.5) - droop * u * u;

  // Thin, muted spine following the arch — kept slim so it reads as a rib, not a rod.
  const N = 6;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= N; i++) pts.push({ x: archX(i / N), y: archY(i / N) });
  for (let i = 0; i < N; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy) || 1e-4;
    const u = i / N;
    const rachis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022 * (1 - u * 0.7), 0.032 * (1 - u * 0.5), segLen + 0.01, 5),
      mats.rachis
    ) as ObstacleMesh;
    rachis.position.set!((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
    rachis.rotation.z = Math.atan2(-dx, dy);
    rachis.castShadow = false;
    rachis.receiveShadow = false;
    frond.add(rachis);
  }

  // Two dense rows of slim leaflets fan off the rachis — wide and full at the base, swept forward
  // and drooping toward the tip — so the frond reads as a continuous feather, not a few sticks.
  // Leaflets skip shadow casting; the canopy shadow is already drawn by the ground disc.
  const M = 11;
  const du = 0.012;
  for (let k = 1; k <= M; k++) {
    const u = k / (M + 1);
    const at = { x: archX(u), y: archY(u) };
    const tangent = Math.atan2(
      archY(Math.min(u + du, 1)) - archY(Math.max(u - du, 0)),
      archX(Math.min(u + du, 1)) - archX(Math.max(u - du, 0))
    );
    const leafLen = L * (0.34 - u * 0.16);
    const splay = 1.2 - u * 0.72;
    const leafDroop = 0.2 - tangent + u * 0.5;
    const isTip = u > 0.72;
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group() as ObstacleGroup;
      pivot.position.set!(at.x, at.y, 0);
      pivot.rotation.y = side * splay;
      pivot.rotation.z = -leafDroop;
      frond.add(pivot);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(leafLen, 0.008, 0.04),
        isTip ? mats.tip : mats.leaf
      ) as ObstacleMesh;
      blade.position.x = leafLen / 2;
      blade.castShadow = false;
      blade.receiveShadow = false;
      pivot.add(blade);
    }
  }
}

function buildCoconutTreeModel(THREE: ThreeLib): ObstacleGroup {
  const group = new THREE.Group() as ObstacleGroup;
  const barkDark = stdMat(THREE, 0x6b5535, { roughness: 0.95 });
  const barkLight = stdMat(THREE, 0x8a6f47, { roughness: 0.92 });
  const ringMat = stdMat(THREE, 0x5a4329, { roughness: 0.96 });
  const crownShaftMat = stdMat(THREE, 0x5e7233, { roughness: 0.85 });
  const rachisMat = stdMat(THREE, 0x3f6b39, { roughness: 0.88 });
  const frondMat = stdMat(THREE, 0x2e7d4d, { roughness: 0.85, emissive: 0x0f3a22, emissiveIntensity: 0.04 });
  const frondTip = stdMat(THREE, 0x45a05c, { roughness: 0.82, emissive: 0x143f26, emissiveIntensity: 0.05 });
  const coconutMat = stdMat(THREE, 0x4f3a26, { roughness: 0.9 });

  const baseY = 0.0;
  const trunkH = 4.4;
  const segCount = 16;
  // Wider bole flaring out at the ground.
  const bole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.55, CYL_SEG), barkDark) as ObstacleMesh;
  bole.position.y = baseY + 0.27;
  shade(bole);
  group.add(bole);

  // Gently bowed trunk that returns to centre at the crown, so the canopy stays over the base.
  const bow = (t: number) => 0.18 * Math.sin(Math.PI * t);
  const dt = 1 / (segCount - 1);
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const y = baseY + 0.5 + t * trunkH;
    const x = bow(t);
    const rTop = 0.19 - t * 0.06;
    const rBot = rTop + 0.018;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, trunkH / segCount + 0.06, CYL_SEG),
      i % 2 === 0 ? barkDark : barkLight
    ) as ObstacleMesh;
    seg.position.set!(x, y, 0);
    const dx = bow(Math.min(t + dt, 1)) - bow(Math.max(t - dt, 0));
    seg.rotation.z = Math.atan2(-dx, 2 * dt * trunkH);
    shade(seg);
    group.add(seg);
    // Faint leaf-scar rings up the trunk.
    if (i % 2 === 1 && t < 0.92) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(rTop + 0.022, rTop + 0.022, 0.05, CYL_SEG), ringMat) as ObstacleMesh;
      ring.position.set!(x, y, 0);
      ring.rotation.z = seg.rotation.z;
      shade(ring);
      group.add(ring);
    }
  }

  const trunkTopY = baseY + 0.5 + trunkH;
  const trunkTopX = bow(1);

  // Smooth green crown shaft between trunk and fronds.
  const crownShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.72, CYL_SEG), crownShaftMat) as ObstacleMesh;
  crownShaft.position.set!(trunkTopX, trunkTopY + 0.33, 0);
  shade(crownShaft);
  group.add(crownShaft);

  const crownY = trunkTopY + 0.6;

  // Coconut bunch hanging under the crown.
  const bunch = new THREE.Group() as ObstacleGroup;
  bunch.position.set!(trunkTopX, crownY - 0.34, 0);
  group.add(bunch);
  const nutPlaces: [number, number, number][] = [
    [0.0, 0.02, 0.0],
    [0.17, -0.04, 0.06],
    [-0.14, -0.03, 0.11],
    [0.05, -0.19, -0.12],
    [-0.09, -0.21, -0.03],
    [0.15, -0.23, 0.09],
  ];
  nutPlaces.forEach(([nx, ny, nz]) => {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), coconutMat) as ObstacleMesh;
    nut.position.set!(nx, ny, nz);
    nut.scale.set!(1, 1.18, 1);
    shade(nut);
    bunch.add(nut);
  });

  // Crown of arching fronds, staggered in vigour so the canopy isn't perfectly symmetric.
  const frondCount = 12;
  for (let i = 0; i < frondCount; i++) {
    const yaw = (i / frondCount) * Math.PI * 2;
    const v = (i % 3) / 3;
    addPalmFrond(THREE, group, {
      yaw,
      crownY: crownY + 0.05 - v * 0.09,
      length: 2.2 + v * 0.5,
      rise: 0.55 - v * 0.18,
      droop: 1.45 + v * 0.55,
      mats: { rachis: rachisMat, leaf: frondMat, tip: frondTip },
    });
  }

  // Soft round canopy shadow (see buildCanopyShadowCaster) covering the frond spread.
  const palmShadow = buildCanopyShadowCaster(THREE, 2.3, 0.6, crownY - 0.25);
  palmShadow.position.set!(trunkTopX, crownY - 0.25, 0);
  group.add(palmShadow);

  return group;
}

function buildNeemTreeModel(THREE: ThreeLib): ObstacleGroup {
  const group = new THREE.Group() as ObstacleGroup;
  const Vector3 = THREE.Vector3 as new (x?: number, y?: number, z?: number) => {
    x: number;
    y: number;
    z: number;
    length: () => number;
    normalize: () => unknown;
  };
  const barkMat = stdMat(THREE, 0x5a4636, { roughness: 0.95 });
  const barkDark = stdMat(THREE, 0x46362a, { roughness: 0.97 });
  // Dark → light leaf greens (matte; deep enough to keep a rich tone + visible underside
  // shading once ACES tone mapping lightens the sunlit top).
  const greens = [0x123c26, 0x1b5435, 0x256845, 0x317a4f, 0x3d8a58];
  const leafMats = greens.map((c) =>
    stdMat(THREE, c, { roughness: 0.96, metalness: 0, emissive: c, emissiveIntensity: 0.025 })
  );

  // Buttressed, flaring base.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const root = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.46), barkDark) as ObstacleMesh;
    root.position.set!(Math.cos(a) * 0.3, 0.25, Math.sin(a) * 0.3);
    root.rotation.y = a;
    shade(root);
    group.add(root);
  }

  // Sturdy, slightly tapered trunk — neems branch low, so the bole is short.
  const trunkTopY = 2.3;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, trunkTopY, CYL_SEG), barkMat) as ObstacleMesh;
  trunk.position.y = trunkTopY / 2;
  shade(trunk);
  group.add(trunk);

  // A tapered limb from A to B, oriented along its axis with a quaternion.
  const addLimb = (
    from: { x: number; y: number; z: number },
    to: { x: number; y: number; z: number },
    rBase: number,
    rTop: number
  ) => {
    const dir = new Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
    const len = dir.length() || 1e-4;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBase, len, 7), barkMat) as ObstacleMesh;
    limb.position.set!((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    limb.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
    shade(limb);
    group.add(limb);
  };

  // Main limbs fork from the trunk top up into the crown, each splitting into the canopy.
  const fork = { x: 0, y: trunkTopY - 0.15, z: 0 };
  const limbCount = 5;
  for (let i = 0; i < limbCount; i++) {
    const a = (i / limbCount) * Math.PI * 2 + 0.25;
    const reach = 1.05 + (i % 2) * 0.2;
    const mid = { x: Math.cos(a) * reach, y: 3.5 + (i % 3) * 0.18, z: Math.sin(a) * reach };
    addLimb(fork, mid, 0.16, 0.1);
    addLimb(mid, { x: Math.cos(a + 0.35) * (reach + 0.7), y: mid.y + 0.7, z: Math.sin(a + 0.35) * (reach + 0.7) }, 0.09, 0.05);
    addLimb(mid, { x: Math.cos(a - 0.3) * (reach + 0.5), y: mid.y + 0.9, z: Math.sin(a - 0.3) * (reach + 0.5) }, 0.08, 0.05);
  }

  // Dense, rounded crown: many small leaf clumps spread over an oblate dome via a Fibonacci
  // distribution, darker underneath and lighter on top. Clumps skip shadow casting; the ground
  // disc already draws the canopy shadow.
  const cy = 4.95;
  const Rh = 2.5;
  const Rv = 1.7;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const N = 46;
  const placeBlob = (px: number, py: number, pz: number, r: number, matIdx: number, seed: number) => {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMats[matIdx]) as ObstacleMesh;
    blob.position.set!(px, py, pz);
    blob.scale.set!(1.06, 0.9, 1.06);
    blob.rotation.set!(seed * 0.7, seed * 1.3, seed * 0.5);
    blob.castShadow = false;
    blob.receiveShadow = false;
    group.add(blob);
  };
  for (let k = 0; k < N; k++) {
    const sy = 1 - (k / (N - 1)) * 2;
    const rr = Math.sqrt(Math.max(0, 1 - sy * sy));
    const th = k * golden;
    const jitter = 0.8 + 0.2 * Math.sin(k * 2.7);
    const px = Math.cos(th) * rr * Rh * jitter;
    const pz = Math.sin(th) * rr * Rh * jitter;
    const py = cy + sy * Rv * jitter;
    if (py < 3.35) continue; // leave the trunk side of the crown open
    const hNorm = Math.min(Math.max((py - (cy - Rv)) / (2 * Rv), 0), 0.999);
    const r = 0.5 + 0.32 * (1 - Math.abs(sy)) + 0.1 * Math.sin(k * 1.9);
    placeBlob(px, py, pz, r, Math.floor(hNorm * greens.length), k);
  }

  // Interior fillers so the crown is not see-through.
  ([
    [0, 4.8, 0, 1.0, 2],
    [0.5, 5.3, 0.3, 0.8, 3],
    [-0.45, 4.6, -0.4, 0.85, 2],
    [0.2, 5.7, -0.3, 0.7, 3],
  ] as [number, number, number, number, number][]).forEach(([fx, fy, fz, fr, idx], i) => placeBlob(fx, fy, fz, fr, idx, i * 5 + 3));

  group.add(buildCanopyShadowCaster(THREE, Rh + 0.2, Rv * 0.7, cy));
  return group;
}

/**
 * Invisible proxy that casts the canopy's ground shadow. Letting every leaf clump (or every
 * frond) cast its own shadow is costly and reads as spindly; one flattened ellipsoid sized to
 * the crown casts a single soft, rounded shadow that matches the foliage silhouette.
 */
function buildCanopyShadowCaster(THREE: ThreeLib, radiusM: number, halfHeightM: number, centerY: number): ObstacleMesh {
  const proxy = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  ) as ObstacleMesh;
  proxy.scale.set!(radiusM, halfHeightM, radiusM);
  proxy.position.set!(0, centerY, 0);
  proxy.castShadow = true;
  proxy.receiveShadow = false;
  proxy.userData = { exportSkip: true, isShadowProxy: true };
  return proxy;
}

function buildTreeObstacle(
  THREE: ThreeLib,
  type: string,
  heightM: number
): { wrapper: ObstacleGroup; refs: TreeObstacleRefs } {
  const baseHeightM = getTreeBaseHeight(type);
  const canopyRadiusM = type === 'treeCoconut' ? COCONUT_TREE_CANOPY_RADIUS_M : NEEM_TREE_CANOPY_RADIUS_M;
  const modelGroup = new THREE.Group() as ObstacleGroup;
  const treeModel = type === 'treeCoconut' ? buildCoconutTreeModel(THREE) : buildNeemTreeModel(THREE);
  modelGroup.add(treeModel);

  const shadowDisc = groundShadow(THREE, canopyRadiusM);
  const refs: TreeObstacleRefs = { modelGroup, shadowDisc, baseHeightM, canopyRadiusM };
  applyTreeHeight(refs, heightM);

  const wrapper = new THREE.Group() as ObstacleGroup;
  wrapper.add(shadowDisc, modelGroup);

  return { wrapper, refs };
}

/** Builds a shaded, multi-part obstacle group for the 3D site editor. */
export function createSiteObstacleGroup(
  THREE: ThreeLib,
  type: string,
  options: SiteObstacleOptions = {}
): ObstacleGroup {
  if (isTreeObstacleType(type)) {
    const heightM = options.treeHeightM ?? getDefaultTreeHeight(type);
    const { wrapper, refs } = buildTreeObstacle(THREE, type, heightM);

    wrapper.userData = {
      isObject: true,
      type,
      isObstacle: true,
      isTree: true,
      treeHeight: heightM,
      baseTreeHeight: refs.baseHeightM,
      obstacleRadiusM: treeObstacleRadiusM(type, heightM),
      treeRefs: refs,
      updateTreeHeight: (h: number) => {
        const next = Math.max(0.5, h);
        applyTreeHeight(refs, next);
        wrapper.userData.treeHeight = next;
        wrapper.userData.obstacleRadiusM = treeObstacleRadiusM(type, next);
        wrapper.userData.hgt = next;
      },
      updateProps: (_tilt: number, h: number) => {
        (wrapper.userData.updateTreeHeight as (x: number) => void)(h);
      },
      hgt: heightM,
      tilt: 0,
    };
    return wrapper;
  }

  let content: ObstacleGroup;
  switch (type) {
    case 'waterTankRound':
      content = buildRoundWaterTank(THREE);
      break;
    case 'waterTankSquare':
      content = buildSquareWaterTank(THREE);
      break;
    case 'stairRoom':
      content = buildStairRoom(THREE);
      break;
    case 'acUnit':
      content = buildAcUnit(THREE);
      break;
    default: {
      const fallback = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        stdMat(THREE, 0x94a3b8)
      ) as ObstacleMesh;
      shade(fallback);
      content = new THREE.Group() as ObstacleGroup;
      content.add(fallback);
    }
  }

  // Natural built height of this obstacle — height edits scale the model vertically
  // around the roof surface (its footprint, and so panel collision, stays unchanged).
  const bounds = getObstaclePreviewBounds(type);
  const baseHeightM = Math.max(0.2, bounds.h);
  const halfW = Math.max(bounds.w, 0.3) / 2;
  const halfD = Math.max(bounds.d, 0.3) / 2;

  const wrapper = new THREE.Group() as ObstacleGroup;
  wrapper.add(content);

  // Invisible flat plate at the obstacle top so panels can be dropped on it the same way they
  // land on obstacle-area boxes. It rides the wrapper (not the scaled content) and is moved to
  // the current height so the top surface tracks height edits.
  const topPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, halfD * 2),
    new THREE.MeshBasicMaterial({ visible: false })
  ) as ObstacleMesh;
  topPlate.rotation!.x = -Math.PI / 2;
  topPlate.position.y = baseHeightM;
  topPlate.userData = { isObstacleAreaTop: true, exportSkip: true };
  wrapper.add(topPlate);

  const applyObstacleHeight = (h: number) => {
    const next = Math.max(0.2, h);
    content.scale.y = next / baseHeightM;
    topPlate.position.y = next;
    wrapper.userData.obstacleHeight = next;
    wrapper.userData.heightM = next;
    wrapper.userData.hgt = next;
  };

  wrapper.userData = {
    isObject: true,
    type,
    isObstacle: true,
    // Shares the obstacle-area "panel can sit on top" contract so the same pipeline handles it.
    isPanelTop: true,
    obstacleRadiusM: obstacleFootprintRadiusM(type),
    baseObstacleHeight: baseHeightM,
    obstacleHeight: baseHeightM,
    heightM: baseHeightM,
    hgt: baseHeightM,
    tilt: 0,
    obstacleYaw: 0,
    // Footprint for panel auto-layout avoidance + the top placement grid (oriented box).
    footprint: { halfW, halfD, radiusM: bounds.radiusM, yaw: 0 },
    footprintLocal: [
      { x: -halfW, z: -halfD },
      { x: halfW, z: -halfD },
      { x: halfW, z: halfD },
      { x: -halfW, z: halfD },
    ],
    // (tilt, height) — rooftop obstacles ignore tilt; height re-scales vertically.
    updateProps: (_tilt: number, h: number) => applyObstacleHeight(h),
    updateObstacleHeight: applyObstacleHeight,
  };
  return wrapper;
}
