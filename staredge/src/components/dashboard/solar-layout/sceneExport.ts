import {
  createSolidExportBuildingGroup,
  type FootprintBuildingParams,
} from './buildingFromFootprint';
import type { SatelliteGroundResult } from './satelliteGroundTexture';

// Cap embedded textures so the GLB stays small enough for Android Scene Viewer to open.
const MAX_TEXTURE_PX = 1024;
const GROUND_FALLBACK_HEX = 0x2a3441;
/** Match procedural buildingMaterials.ts tints when textures cannot embed. */
const EXPORT_PLINTH_HEX = 0x94a3b8;
const EXPORT_WALL_TEXTURE_HEX = 0xc4cad1;
const EXPORT_DECK_TEXTURE_HEX = 0xd2d7dc;
const EXPORT_PANEL_GLASS_HEX = 0x0a1526;
const EXPORT_PANEL_FRAME_HEX = 0xe5e7eb;
const EXPORT_METAL_HEX = 0x888888;

type ThreeExport = {
  Group: new () => Object3DLike & { add: (o: Object3DLike) => void };
  Mesh: new (g: unknown, m: unknown) => Object3DLike;
  PlaneGeometry: new (w: number, h: number) => unknown;
  MeshStandardMaterial: new (p: object) => MaterialLike;
  Texture: new () => TextureLike;
  FrontSide: number;
  DoubleSide: number;
  sRGBEncoding?: number;
  GLTFExporter: new () => {
    parse: (
      input: unknown,
      onDone: (result: unknown) => void,
      options?: { binary?: boolean; embedImages?: boolean; truncateDrawRange?: boolean }
    ) => void;
  };
};

type TextureLike = {
  image?: HTMLImageElement | HTMLCanvasElement;
  flipY: boolean;
  needsUpdate: boolean;
  encoding?: number;
};

type Object3DLike = {
  clone: (recursive?: boolean) => Object3DLike;
  traverse: (cb: (node: MeshLike) => void) => void;
  updateMatrixWorld?: (force?: boolean) => void;
  isMesh?: boolean;
  isSprite?: boolean;
  isLine?: boolean;
  visible?: boolean;
  material?: MaterialLike | MaterialLike[];
  userData?: Record<string, unknown>;
  parent?: Object3DLike | null;
  children?: Object3DLike[];
  rotation?: { x: number };
  position?: { set: (x: number, y: number, z: number) => void };
};

type MeshLike = Object3DLike & { isMesh?: boolean };

type MaterialLike = {
  clone?: () => MaterialLike;
  map?: TextureLike | null;
  color?: { getHex: () => number; setHex: (h: number) => void };
  emissive?: { setHex: (h: number) => void; copy?: (c: unknown) => void };
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: number;
  roughness?: number;
  metalness?: number;
};

export type ExportSiteContext = {
  widthM: number;
  depthM: number;
  centerX: number;
  centerZ: number;
};

export type ExportSources = {
  exportBuildingParams?: FootprintBuildingParams | null;
  buildingGroup?: Object3DLike | null;
  roofMesh?: Object3DLike | null;
  objectsGroup?: Object3DLike | null;
  groundMesh?: Object3DLike | null;
  groundSnapshot?: SatelliteGroundResult | null;
  siteContext?: ExportSiteContext | null;
  houseModelGroup?: Object3DLike | null;
};

function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext('2d')?.drawImage(source, 0, 0);
  return copy;
}

function downscaleCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const maxDim = Math.max(source.width, source.height);
  if (maxDim <= MAX_TEXTURE_PX) return cloneCanvas(source);
  const scale = MAX_TEXTURE_PX / maxDim;
  const copy = document.createElement('canvas');
  copy.width = Math.max(1, Math.round(source.width * scale));
  copy.height = Math.max(1, Math.round(source.height * scale));
  const ctx = copy.getContext('2d');
  if (!ctx) return cloneCanvas(source);
  ctx.drawImage(source, 0, 0, copy.width, copy.height);
  return copy;
}

function textureFromCanvas(THREE: ThreeExport, canvas: HTMLCanvasElement): Promise<TextureLike> {
  const scaled = downscaleCanvas(canvas);
  return new Promise((resolve, reject) => {
    let dataUrl: string;
    try {
      // JPEG keeps the embedded image small (a satellite tile as 2048² PNG is several MB and
      // makes the GLB too big for Android Scene Viewer); opaque site textures don't need alpha.
      dataUrl = scaled.toDataURL('image/jpeg', 0.85);
    } catch {
      reject(new Error('Map texture is too large to export'));
      return;
    }
    const img = new Image();
    img.onload = () => {
      const tex = new THREE.Texture();
      tex.image = img;
      // Match editor CanvasTexture (default flipY) so map north aligns with building.
      tex.flipY = true;
      if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => reject(new Error('Could not load export texture'));
    img.src = dataUrl;
  });
}

function toStandardMaterial(
  THREE: ThreeExport,
  opts: {
    color: number;
    map?: TextureLike;
    transparent?: boolean;
    opacity?: number;
    side?: number;
    roughness?: number;
    metalness?: number;
    emissiveIntensity?: number;
  }
): MaterialLike {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.color,
    map: opts.map,
    transparent: opts.transparent === true,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    roughness: opts.roughness ?? 0.85,
    metalness: opts.metalness ?? 0.05,
  });
  // Light it with the viewer's environment (Scene Viewer, model-viewer and Blender all supply
  // image-based lighting). The previous strong self-emissive tint blew light surfaces out to a
  // flat pure white; keep emissive off and let normal PBR shading carry the form.
  mat.emissiveIntensity = opts.emissiveIntensity ?? 0;
  return mat;
}

function shouldSkipNode(node: MeshLike): boolean {
  if (node.isSprite || node.isLine) return true;
  if (node.visible === false) return true;
  if (node.userData?.exportSkip === true) return true;
  if (node.userData?.isShadowDisc === true) return true;
  return false;
}

function pruneSkippedNodes(root: Object3DLike): void {
  const removeQueue: Object3DLike[] = [];
  root.traverse((node) => {
    if (node === root) return;
    if (shouldSkipNode(node)) removeQueue.push(node);
  });
  for (const node of removeQueue) {
    const parent = node.parent as (Object3DLike & { remove?: (c: Object3DLike) => void }) | undefined;
    parent?.remove?.(node);
  }
}

function inferExportColor(node: MeshLike, src: MaterialLike): number {
  const role = node.userData?.exportMaterialRole as string | undefined;
  if (role === 'plinth') return EXPORT_PLINTH_HEX;
  if (role === 'wall') return EXPORT_WALL_TEXTURE_HEX;
  if (role === 'roof' || node.userData?.isRoofDeck) return EXPORT_DECK_TEXTURE_HEX;

  const hex = src.color?.getHex() ?? 0xffffff;
  if (hex === 0x888888 || hex === 0x555555) return EXPORT_METAL_HEX;
  if (hex === 0xe5e7eb) return EXPORT_PANEL_FRAME_HEX;
  if (node.userData?.type === 'panel' || node.parent?.userData?.type === 'panel') {
    return hex !== 0xffffff ? hex : EXPORT_PANEL_GLASS_HEX;
  }
  if (hex !== 0xffffff) return hex;
  if (node.userData?.isRoofDeck) return EXPORT_DECK_TEXTURE_HEX;
  return EXPORT_WALL_TEXTURE_HEX;
}

function canvasFromMap(map?: TextureLike | null): HTMLCanvasElement | null {
  const img = map?.image;
  if (img instanceof HTMLCanvasElement) return img;
  if (img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0) {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d')?.drawImage(img, 0, 0);
    return canvas;
  }
  return null;
}

async function prepareMeshMaterials(
  THREE: ThreeExport,
  node: MeshLike,
  embedTextures: boolean
): Promise<void> {
  if (!node.isMesh || !node.material) return;
  const mats = Array.isArray(node.material) ? node.material : [node.material];
  const prepared: MaterialLike[] = [];

  for (const src of mats) {
    let map: TextureLike | undefined;
    if (embedTextures) {
      const canvas = canvasFromMap(src.map ?? undefined);
      if (canvas) {
        try {
          map = await textureFromCanvas(THREE, canvas);
        } catch {
          map = undefined;
        }
      }
    }

    // Preserve the editor material's own colour, map, roughness and metalness so the export
    // matches the in-app 3D. Fall back to a concrete tint only when a near-white textured
    // surface loses its texture (no-image pass) — otherwise it would read as flat pure white.
    const srcColor = src.color?.getHex() ?? 0xffffff;
    const color = map ? srcColor : srcColor === 0xffffff ? inferExportColor(node, src) : srcColor;
    prepared.push(
      toStandardMaterial(THREE, {
        color,
        map,
        transparent: src.transparent,
        opacity: src.opacity,
        side: src.side,
        roughness: src.roughness ?? (map ? 0.9 : 0.82),
        metalness: src.metalness ?? (node.userData?.type === 'panel' ? 0.3 : 0.03),
        emissiveIntensity: 0,
      })
    );
  }

  node.material = prepared.length === 1 ? prepared[0] : prepared;
}

async function cloneExportSubtree(
  THREE: ThreeExport,
  src: Object3DLike,
  embedTextures: boolean
): Promise<Object3DLike> {
  const clone = src.clone(true);
  clone.traverse((node) => {
    if (node.userData?.type === 'panel' || node.userData?.isObstacle) return;
    const parent = node.parent as MeshLike | undefined;
    if (parent?.userData?.type === 'panel') {
      node.userData = { ...node.userData, type: 'panel' };
    }
    if (parent?.userData?.isObstacle) {
      node.userData = {
        ...node.userData,
        isObstaclePart: true,
        obstacleType: parent.userData.type,
      };
    }
  });
  pruneSkippedNodes(clone);
  const meshes: MeshLike[] = [];
  clone.traverse((node) => {
    if (node.isMesh) meshes.push(node);
  });
  await Promise.all(meshes.map((node) => prepareMeshMaterials(THREE, node, embedTextures)));
  return clone;
}

function buildColorGroundMesh(
  THREE: ThreeExport,
  ctx: ExportSiteContext | SatelliteGroundResult,
  color = GROUND_FALLBACK_HEX
): Object3DLike {
  const centerX = 'meshCenterX' in ctx ? ctx.meshCenterX : ctx.centerX;
  const centerZ = 'meshCenterZ' in ctx ? ctx.meshCenterZ : ctx.centerZ;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ctx.widthM, ctx.depthM),
    toStandardMaterial(THREE, { color, roughness: 1, metalness: 0, side: THREE.DoubleSide })
  ) as Object3DLike;
  if (mesh.rotation) mesh.rotation.x = -Math.PI / 2;
  mesh.position?.set(centerX, 0.02, centerZ);
  return mesh;
}

async function buildSatelliteGroundMesh(
  THREE: ThreeExport,
  ground: SatelliteGroundResult
): Promise<Object3DLike> {
  try {
    const map = await textureFromCanvas(THREE, ground.canvas);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ground.widthM, ground.depthM),
      toStandardMaterial(THREE, {
        color: 0xffffff,
        map,
        roughness: 1,
        metalness: 0,
        emissiveIntensity: 0.1,
        side: THREE.DoubleSide,
      })
    ) as Object3DLike;
    if (mesh.rotation) mesh.rotation.x = -Math.PI / 2;
    mesh.position?.set(ground.meshCenterX, 0.02, ground.meshCenterZ);
    return mesh;
  } catch {
    return buildColorGroundMesh(THREE, ground, GROUND_FALLBACK_HEX);
  }
}

async function buildGroundForExport(
  THREE: ThreeExport,
  sources: ExportSources,
  embedTextures: boolean
): Promise<Object3DLike | null> {
  // Prefer the live editor ground mesh — already georeferenced to the traced roof.
  if (sources.groundMesh && sources.groundSnapshot) {
    return cloneExportSubtree(THREE, sources.groundMesh, embedTextures);
  }
  if (sources.groundSnapshot) {
    return embedTextures
      ? await buildSatelliteGroundMesh(THREE, sources.groundSnapshot)
      : buildColorGroundMesh(THREE, sources.groundSnapshot, GROUND_FALLBACK_HEX);
  }
  if (sources.siteContext) {
    return buildColorGroundMesh(THREE, sources.siteContext, GROUND_FALLBACK_HEX);
  }
  if (sources.groundMesh) {
    return cloneExportSubtree(THREE, sources.groundMesh, embedTextures);
  }
  return null;
}

export async function buildExportRoot(
  THREE: ThreeExport,
  sources: ExportSources,
  embedTextures = true
): Promise<Object3DLike> {
  const root = new THREE.Group();

  const ground = await buildGroundForExport(THREE, sources, embedTextures);
  if (ground) root.add(ground);

  // Export the editor's ACTUAL building (one watertight solid extrusion + parapet) so the
  // download matches the in-app 3D exactly. Only fall back to rebuilding a solid from params
  // if the live building group isn't available — the rebuilt version stacks plinth/wall/roof
  // extrusions, which read as seams/banding and differ from what the user sees on screen.
  if (sources.buildingGroup) {
    root.add(await cloneExportSubtree(THREE, sources.buildingGroup, embedTextures));
  } else if (sources.exportBuildingParams) {
    const solidBuilding = createSolidExportBuildingGroup(
      THREE as unknown as Parameters<typeof createSolidExportBuildingGroup>[0],
      sources.exportBuildingParams
    ) as Object3DLike;
    const buildingMeshes: MeshLike[] = [];
    solidBuilding.traverse((node) => {
      if (node.isMesh) buildingMeshes.push(node);
    });
    await Promise.all(
      buildingMeshes.map((node) => prepareMeshMaterials(THREE, node, embedTextures))
    );
    root.add(solidBuilding);
  }

  if (sources.roofMesh && !sources.buildingGroup && !sources.exportBuildingParams) {
    root.add(await cloneExportSubtree(THREE, sources.roofMesh, embedTextures));
  }

  if (sources.houseModelGroup && (sources.houseModelGroup.children?.length ?? 0) > 0) {
    root.add(await cloneExportSubtree(THREE, sources.houseModelGroup, embedTextures));
  }

  if (sources.objectsGroup) {
    root.add(await cloneExportSubtree(THREE, sources.objectsGroup, embedTextures));
  }

  return root;
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 2000);
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => anchor.remove(), 500);
}

type HideEntry = { object?: { visible: boolean } | null; visible: boolean };

export async function exportScenePNG(options: {
  renderer: { render: (scene: unknown, camera: unknown) => void; domElement: HTMLCanvasElement };
  scene: unknown;
  camera: unknown;
  hideDuringCapture: HideEntry[];
  filename?: string;
}): Promise<{ ok: true; filename: string } | { ok: false; message: string }> {
  const { renderer, scene, camera, hideDuringCapture, filename = 'staredge-site-render.png' } = options;

  hideDuringCapture.forEach((entry) => {
    if (entry.object) entry.object.visible = false;
  });
  renderer.render(scene, camera);

  try {
    const blob = await new Promise<Blob | null>((resolve) => {
      if (!renderer.domElement.toBlob) {
        resolve(null);
        return;
      }
      renderer.domElement.toBlob((b) => resolve(b), 'image/png', 1);
    });
    if (blob && blob.size > 0) {
      triggerFileDownload(blob, filename);
    } else {
      triggerDataUrlDownload(renderer.domElement.toDataURL('image/png'), filename);
    }
    hideDuringCapture.forEach((entry) => {
      if (entry.object) entry.object.visible = entry.visible;
    });
    renderer.render(scene, camera);
    return { ok: true, filename };
  } catch (err) {
    hideDuringCapture.forEach((entry) => {
      if (entry.object) entry.object.visible = entry.visible;
    });
    renderer.render(scene, camera);
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not capture render',
    };
  }
}

export async function ensureGLTFExporter(): Promise<boolean> {
  if (window.THREE?.GLTFExporter) return true;
  const src = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/exporters/GLTFExporter.js';
  await new Promise<void>((resolve, reject) => {
    if (window.THREE?.GLTFExporter) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.onload = () => {
      script.setAttribute('data-loaded', 'true');
      resolve();
    };
    script.onerror = () => reject(new Error('GLTFExporter failed to load'));
    document.head.appendChild(script);
  });
  return Boolean(window.THREE?.GLTFExporter);
}

function toArrayBuffer(result: unknown): ArrayBuffer | null {
  if (result instanceof ArrayBuffer) return result;
  if (ArrayBuffer.isView(result)) {
    return result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength) as ArrayBuffer;
  }
  return null;
}

function resolveExporterClass(THREE: ThreeExport): ThreeExport['GLTFExporter'] | null {
  const fromWindow = window.THREE?.GLTFExporter as ThreeExport['GLTFExporter'] | undefined;
  return fromWindow ?? THREE.GLTFExporter ?? null;
}

function parseToGLB(
  THREE: ThreeExport,
  root: Object3DLike,
  embedImages: boolean
): Promise<ArrayBuffer | null> {
  const Exporter = resolveExporterClass(THREE);
  if (!Exporter) return Promise.resolve(null);

  root.updateMatrixWorld?.(true);

  return new Promise((resolve) => {
    try {
      const exporter = new Exporter();
      // Three.js r128: parse(input, onDone, options) — no separate onError callback.
      exporter.parse(
        root,
        (result: unknown) => {
          const buffer = toArrayBuffer(result);
          resolve(buffer && buffer.byteLength >= 12 ? buffer : null);
        },
        { binary: true, embedImages, truncateDrawRange: true }
      );
    } catch (err) {
      console.warn('GLTFExporter parse failed:', err);
      resolve(null);
    }
  });
}

export async function exportSceneGLB(options: {
  THREE: ThreeExport;
  sources: ExportSources;
  filename?: string;
}): Promise<{ ok: true; filename: string } | { ok: false; message: string }> {
  const { THREE, sources, filename = 'staredge-layout.glb' } = options;

  const ready = await ensureGLTFExporter();
  if (!ready || !resolveExporterClass(THREE)) {
    return { ok: false, message: '3D exporter failed to load. Check your connection and try again.' };
  }

  if (!sources.exportBuildingParams && !sources.buildingGroup) {
    return { ok: false, message: 'Nothing to export — trace a roof on the map first.' };
  }

  const passes: { embedTextures: boolean; embedImages: boolean; label: string }[] = [
    { embedTextures: true, embedImages: true, label: 'full' },
    { embedTextures: true, embedImages: false, label: 'geometry+uv' },
    { embedTextures: false, embedImages: false, label: 'colors' },
  ];

  for (const pass of passes) {
    try {
      const exportRoot = await buildExportRoot(THREE, sources, pass.embedTextures);
      let meshCount = 0;
      exportRoot.traverse((node) => {
        if (node.isMesh) meshCount += 1;
      });
      if (meshCount === 0) continue;

      const buffer = await parseToGLB(THREE, exportRoot, pass.embedImages);
      if (buffer && buffer.byteLength >= 12) {
        triggerFileDownload(new Blob([buffer], { type: 'model/gltf-binary' }), filename);
        return { ok: true, filename };
      }
    } catch (err) {
      console.warn(`Export pass "${pass.label}" failed:`, err);
    }
  }

  return {
    ok: false,
    message: 'GLB export failed. Reload the 3D view, wait for the map to load, then try again.',
  };
}
