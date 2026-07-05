// @ts-nocheck
'use client';
// @ts-nocheck — Three.js r128 loaded from CDN; runtime API is fully typed at integration boundary only.
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronLeft, Layers, Target, Grid3X3, Edit3, Camera, Zap, CloudSun, Download, Rows3, Move, RotateCw,
  Hexagon, Check, X, Undo2
} from 'lucide-react';
import {
  INDIAN_PANELS,
  STRUCTURE_TYPES,
  OBSTACLE_TYPES,
  OBSTACLE_AREA_TYPE,
  DEFAULT_OBSTACLE_AREA_HEIGHT_M,
  MIN_OBSTACLE_AREA_HEIGHT_M,
  MAX_OBSTACLE_AREA_HEIGHT_M,
  DEFAULT_OBSTACLE_AREA_PARAPET_M,
  MIN_OBSTACLE_AREA_PARAPET_M,
  MAX_OBSTACLE_AREA_PARAPET_M,
  MIN_OBSTACLE_AREA_M2,
  BUILDING_3D_HEX,
  DESIGN_SITE_BUFFER_M,
  DEFAULT_ROOF_SETBACK_M,
  DEFAULT_PANEL_MOUNT_CLEARANCE_M,
  DEFAULT_ROW_SPACING_M,
  MIN_ROW_SPACING_M,
  MAX_ROW_SPACING_M,
  MIN_PANEL_MOUNT_CLEARANCE_M,
  PANEL_LAYOUT_GAP_M,
  MIN_PANEL_LAYOUT_GAP_M,
  MAX_PANEL_LAYOUT_GAP_M,
  DEFAULT_TREE_HEIGHT_M,
  MIN_TREE_HEIGHT_M,
  MAX_TREE_HEIGHT_M,
  TREE_BUILDING_CLEARANCE_M,
  MIN_OBSTACLE_HEIGHT_M,
  MAX_OBSTACLE_HEIGHT_M,
} from './constants';
import { layoutTheme } from './theme';
import { isPointInPolygonXZ, isTreeGroundPlacementValid } from './polygonGeometry';
import {
  computePanelAutoLayoutPositions,
  computeFittedPanelRowPositions,
  panelFitsUsableRoof,
  panelHitsObstacle,
  panelOverlapsAny,
  panelRowIsValid,
  snapPanelRowAnchor,
  snapPanelToNearestValidSlot,
  panelFootprintHalfDims,
  panelLocalToWorld,
  type LayoutObstacle,
  type PlacedPanelFootprint,
} from './panelAutoLayout';
import { buildRoofFrame, principalYawFromPts, usableBoundsFromPts } from './roofScene';
import { createFootprintBuildingGroup, type FootprintBuildingParams } from './buildingFromFootprint';
import type { SatelliteGroundResult } from './satelliteGroundTexture';
import {
  createSiteObstacleGroup,
  getObstaclePreviewBounds,
  isTreeObstacleType,
  toLayoutObstacleFootprint,
  treeObstacleRadiusM,
} from './siteObstacles';
import { createObstacleAreaGroup, computeObstacleAreaFootprint } from './obstacleArea';
import { createSatelliteGroundTexture } from './satelliteGroundTexture';
import {
  getStructureLayoutPreset,
  resolveLayoutGridYaw,
  resolvePanelYawAtPosition,
} from './structureLayout';
import { loadThreeLibs } from './utils';
import { exportSceneGLB, exportScenePNG } from './sceneExport';
import { Ico, TOOL_ICONS } from './icons';
import StudioSelect from './StudioSelect';
import type { LatLng, EditorMode, PanelOrientation, PanelPlaceMode, SelectedObjectProps, SelectTransformMode, ThreeEngineRef, SavedPanel } from './types';

interface ThreeDEditorProps {
  polygon: LatLng[];
  usablePolygon?: LatLng[];
  contextPolygon?: LatLng[];
  mapCenter?: [number, number];
  roofSetback?: number;
  /** Reslink-style: 3D panel below map (not full screen). */
  embedded?: boolean;
  /** Use same satellite tiles as the 2D map for the 3D ground plane (Reslink-style). */
  mapAsGround?: boolean;
  onClose: () => void;
  /** Fires whenever the placed panel count / derived kW changes, so a host can persist it. */
  onPanelCountChange?: (panelCount: number, kW: number) => void;
  /** Previously saved 3D panel layout to rebuild on open. */
  initialPanels?: SavedPanel[];
  /** Fires whenever placed panels change, so a host can persist the 3D layout. */
  onPanelsChange?: (panels: SavedPanel[]) => void;
}

function btnStyle(active: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    background: active ? layoutTheme.accentMuted : '#ffffff',
    border: `1px solid ${active ? layoutTheme.accentBorder : 'rgba(15,23,42,0.12)'}`,
    borderRadius: 8,
    padding: '7px 12px',
    color: active ? layoutTheme.accent : '#606570',
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 600,
    transition: 'all 0.15s',
  };
}

export function ThreeDEditor({
  polygon,
  usablePolygon = [],
  contextPolygon = [],
  mapCenter,
  roofSetback: _roofSetbackProp = DEFAULT_ROOF_SETBACK_M,
  embedded = false,
  mapAsGround = true,
  onClose,
  onPanelCountChange,
  initialPanels,
  onPanelsChange,
}: ThreeDEditorProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const threeRef = useRef<ThreeEngineRef>({});
  // Latest saved layout to restore, read inside the scene closure. `restored`
  // guards against re-adding panels on a resize-triggered re-init.
  const initialPanelsRef = useRef<SavedPanel[] | undefined>(initialPanels);
  initialPanelsRef.current = initialPanels;
  const restoredPanelsRef = useRef(false);
  // Stable callback ref so the emit effect doesn't depend on prop identity.
  const onPanelsChangeRef = useRef(onPanelsChange);
  onPanelsChangeRef.current = onPanelsChange;
  const emitPanels = useCallback(() => {
    onPanelsChangeRef.current?.(threeRef.current.serializePanels?.() ?? []);
  }, []);
  const [libReady, setLibReady] = useState(false);
  const [libError, setLibError] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [sunHour, setSunHour] = useState(12);
  const [panelCount, setPanelCount] = useState(0);
  const [mode, setMode] = useState<EditorMode>('place');
  const [selectTransformMode, setSelectTransformMode] = useState<SelectTransformMode>('translate');
  const [activeTool, setActiveTool] = useState('panel');
  const [panelBrand, setPanelBrand] = useState('Waaree 540Wp');
  const [panelOrientation, setPanelOrientation] = useState<PanelOrientation>('portrait');
  const [panelPlaceMode, setPanelPlaceMode] = useState<PanelPlaceMode>('single');
  const [rowPanelCount, setRowPanelCount] = useState(4);
  const [treePlaceHeight, setTreePlaceHeight] = useState(DEFAULT_TREE_HEIGHT_M);
  /** Always-current placement settings for scene handlers (avoids stale threeRef after re-init). */
  const livePlacementRef = useRef({ panelPlaceMode: 'single' as PanelPlaceMode, rowPanelCount: 4, parapetHeight: 0.6 });
  livePlacementRef.current.panelPlaceMode = panelPlaceMode;
  livePlacementRef.current.rowPanelCount = rowPanelCount;
  const liveTreeHeightRef = useRef(DEFAULT_TREE_HEIGHT_M);
  liveTreeHeightRef.current = treePlaceHeight;
  // Height applied to a rooftop obstacle (tank / stair room / AC) when it is placed.
  const [obstaclePlaceHeight, setObstaclePlaceHeight] = useState(2);
  const liveObstaclePlaceHeightRef = useRef(2);
  liveObstaclePlaceHeightRef.current = obstaclePlaceHeight;
  // Custom "obstacle area": user traces a footprint then extrudes it to this height,
  // with an optional parapet wall raised around the top rim.
  const [obstacleAreaHeight, setObstacleAreaHeight] = useState(DEFAULT_OBSTACLE_AREA_HEIGHT_M);
  const [obstacleAreaParapet, setObstacleAreaParapet] = useState(DEFAULT_OBSTACLE_AREA_PARAPET_M);
  const [areaPointCount, setAreaPointCount] = useState(0);
  // Running tally of placed obstacle areas (count + combined footprint area).
  const [obstacleStats, setObstacleStats] = useState({ count: 0, totalAreaM2: 0 });
  const liveObstacleAreaHeightRef = useRef(DEFAULT_OBSTACLE_AREA_HEIGHT_M);
  liveObstacleAreaHeightRef.current = obstacleAreaHeight;
  const liveObstacleAreaParapetRef = useRef(DEFAULT_OBSTACLE_AREA_PARAPET_M);
  liveObstacleAreaParapetRef.current = obstacleAreaParapet;
  const [structureType, setStructureType] = useState<string>(STRUCTURE_TYPES[0]);
  const [structureHeight, setStructureHeight] = useState(DEFAULT_PANEL_MOUNT_CLEARANCE_M);
  const [roofTilt, setRoofTilt] = useState(15);
  const [parapetHeight, setParapetHeight] = useState(0.6);
  livePlacementRef.current.parapetHeight = parapetHeight;
  const roofSetback = DEFAULT_ROOF_SETBACK_M;
  const [rowSpacing, setRowSpacing] = useState(DEFAULT_ROW_SPACING_M);
  const [panelGap, setPanelGap] = useState(PANEL_LAYOUT_GAP_M);
  const [status, setStatus] = useState('Real-time EPC design engine active');
  const [compassAngle, setCompassAngle] = useState(0);
  const [selectedObjProps, setSelectedObjProps] = useState<SelectedObjectProps | null>(null);
  const [roofMetrics, setRoofMetrics] = useState({ w: '16', d: '12', area: '192' });
  const [houseModelUrl] = useState<string>('');
  const houseModelObjectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLibError(null);
    loadThreeLibs()
      .then(() => {
        if (!cancelled) setLibReady(true);
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setLibError(err.message || 'Failed to load 3D engine');
          setStatus('Failed to load 3D engine');
        }
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    return () => {
      if (houseModelObjectUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(houseModelObjectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!libReady || !mountRef.current) return;

    const THREE = window.THREE;
    const el = mountRef.current;
    let disposed = false;
    let raf = 0;
    let resizeObserver: ResizeObserver | null = null;

    const initScene = () => {
      if (disposed) return;

      const W = el.clientWidth;
      const H = el.clientHeight;
      if (W < 10 || H < 10) return;

      setSceneReady(true);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        logarithmicDepthBuffer: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(W, H);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const useMapGround = mapAsGround;
      scene.background = new THREE.Color(useMapGround ? layoutTheme.sceneSkyHex : layoutTheme.sceneHex);
      scene.fog = useMapGround
        ? null
        : new THREE.FogExp2(layoutTheme.sceneHex, 0.008);
      // Simple environment for better PBR reflections (purely visual).
      try {
        const envUrls = [
          'https://threejs.org/examples/textures/cube/Bridge2/posx.jpg',
          'https://threejs.org/examples/textures/cube/Bridge2/negx.jpg',
          'https://threejs.org/examples/textures/cube/Bridge2/posy.jpg',
          'https://threejs.org/examples/textures/cube/Bridge2/negy.jpg',
          'https://threejs.org/examples/textures/cube/Bridge2/posz.jpg',
          'https://threejs.org/examples/textures/cube/Bridge2/negz.jpg',
        ];
        const envMap = new THREE.CubeTextureLoader().load(envUrls);
        // r128 uses outputEncoding conventions; envMap being set is enough for most models.
        scene.environment = envMap;
      } catch {
        // Ignore environment failures.
      }

      const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 1000);
      camera.position.set(25, 25, 25);

      const controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.05;
      controls.maxPolarAngle = Math.PI / 2.05;
      controls.target.set(0, 2, 0);
      controls.addEventListener('change', () => {
        setCompassAngle(controls.getAzimuthalAngle() * (180 / Math.PI));
      });

      const snapVal = 0.5;

      let transformControl: InstanceType<typeof THREE.TransformControls> | null = null;
      let treeDragOrigin = { x: 0, z: 0 };
      let obstacleDragOrigin = { x: 0, z: 0, yaw: 0 };
      let panelDragOrigin = { x: 0, z: 0, yaw: 0 };
      let panelRotateDrag: { lastRawYaw: number; accumulatedYaw: number } | null = null;
      // Snapshot of everything riding on a dragged obstacle (child obstacles + panels on
      // its top, recursively), captured at drag start so they follow the parent.
      let obstacleDragSubtree:
        | { startX: number; startZ: number; startYaw: number; items: { obj: { position: { x: number; z: number }; rotation: { y: number }; userData?: Record<string, unknown> }; relX: number; relZ: number; startYaw: number }[] }
        | null = null;

      type PanelTransformObj = {
        userData: Record<string, unknown>;
        position: { x: number; z: number };
        rotation: { order: string; set: (x: number, y: number, z: number) => void; y: number };
        quaternion: { w: number; x: number; y: number; z: number };
      };

      const extractPanelYaw = (obj: PanelTransformObj) => {
        const q = obj.quaternion;
        const siny = 2 * (q.w * q.y + q.x * q.z);
        const cosy = 1 - 2 * (q.y * q.y + q.x * q.x);
        return Math.atan2(siny, cosy);
      };

      const applyPanelYaw = (obj: PanelTransformObj, yaw: number) => {
        obj.rotation.order = 'YXZ';
        obj.rotation.set(0, yaw, 0);
        obj.userData.panelYaw = yaw;
      };

      const preparePanelForTransform = (obj: PanelTransformObj) => {
        const yaw = Number(obj.userData.panelYaw ?? extractPanelYaw(obj));
        applyPanelYaw(obj, yaw);
      };

      // Move everything riding on the dragged obstacle to follow its current transform
      // (translate offset + rotation about the obstacle centre).
      const applyObstacleSubtree = (parent: PanelTransformObj) => {
        if (!obstacleDragSubtree) return;
        const curX = parent.position.x;
        const curZ = parent.position.z;
        const curYaw = extractPanelYaw(parent);
        const dYaw = curYaw - obstacleDragSubtree.startYaw;
        const c = Math.cos(dYaw);
        const s = Math.sin(dYaw);
        for (const it of obstacleDragSubtree.items) {
          // Orbit the offset about the parent centre using Three.js's Y-rotation
          // convention (worldX = x·cos + z·sin, worldZ = −x·sin + z·cos).
          it.obj.position.x = curX + (it.relX * c + it.relZ * s);
          it.obj.position.z = curZ + (-it.relX * s + it.relZ * c);
          const newYaw = it.startYaw + dYaw;
          it.obj.rotation.y = newYaw;
          if (it.obj.userData?.isObstacleArea) it.obj.userData.obstacleYaw = newYaw;
          if (it.obj.userData?.type === 'panel') it.obj.userData.panelYaw = newYaw;
        }
      };

      const applySelectTransformMode = () => {
        if (!transformControl) return;
        const gizmoMode = threeRef.current.selectTransformMode ?? 'translate';
        const attached = transformControl.object as {
          userData?: { type?: string };
        } | null;
        const isPanel = attached?.userData?.type === 'panel';

        transformControl.setMode(gizmoMode);
        transformControl.setTranslationSnap(snapVal);

        if (gizmoMode === 'rotate') {
          // Rotate panels AND site obstacles (water tanks, stair rooms, AC units, trees)
          // about the vertical (Y) axis only.
          transformControl.setSpace('world');
          transformControl.showX = false;
          transformControl.showY = true;
          transformControl.showZ = false;
          transformControl.setRotationSnap(null);
          if (isPanel) preparePanelForTransform(attached as PanelTransformObj);
        } else {
          transformControl.showX = true;
          transformControl.showY = false;
          transformControl.showZ = true;
          transformControl.setRotationSnap(null);
        }
      };

      if (THREE.TransformControls) {
        transformControl = new THREE.TransformControls(camera, renderer.domElement);
        transformControl.addEventListener('dragging-changed', (event: { value: boolean }) => {
          controls.enabled = !event.value;
          const obj = transformControl?.object as {
            userData?: { isTree?: boolean; type?: string; treeHeight?: number; brand?: string; orientation?: PanelOrientation };
            position: { x: number; z: number };
            rotation: { x: number; y: number; z: number };
          } | undefined;

          if (obj?.userData?.type === 'panel') {
            const panelObj = obj as PanelTransformObj;
            if (event.value) {
              preparePanelForTransform(panelObj);
              const yaw = Number(panelObj.userData.panelYaw);
              panelDragOrigin = { x: panelObj.position.x, z: panelObj.position.z, yaw };
              if ((threeRef.current.selectTransformMode ?? 'translate') === 'rotate') {
                panelRotateDrag = { lastRawYaw: extractPanelYaw(panelObj), accumulatedYaw: yaw };
              } else {
                panelRotateDrag = null;
              }
              return;
            }
            panelRotateDrag = null;
            const finalYaw = Number(panelObj.userData.panelYaw);
            applyPanelYaw(panelObj, finalYaw);
            const brand = String(panelObj.userData.brand ?? threeRef.current.panelBrand ?? 'Waaree 540Wp');
            const orient = (panelObj.userData.orientation ?? threeRef.current.panelOrientation ?? 'portrait') as PanelOrientation;
            const valid = isPanelSpotValid(
              panelObj.position.x,
              panelObj.position.z,
              brand,
              orient,
              getUsableRoofPts(),
              [],
              panelObj,
              finalYaw
            );
            if (!valid) {
              panelObj.position.x = panelDragOrigin.x;
              panelObj.position.z = panelDragOrigin.z;
              applyPanelYaw(panelObj, panelDragOrigin.yaw);
              setStatus('Panel cannot move/rotate here — overlaps or outside roof');
            } else {
              setStatus('Panel updated');
            }
            return;
          }

          if (obj?.userData?.isObstacle && !obj.userData.isTree) {
            if (event.value) {
              const startYaw = extractPanelYaw(obj as unknown as PanelTransformObj);
              obstacleDragOrigin = { x: obj.position.x, z: obj.position.z, yaw: startYaw };
              // Snapshot the subtree riding on this obstacle so it follows the drag.
              if (obj.userData.isObstacleArea) {
                obstacleDragSubtree = {
                  startX: obj.position.x,
                  startZ: obj.position.z,
                  startYaw,
                  items: collectObstacleSubtree(obj as unknown as ObstacleGroupLike).map((d) => ({
                    obj: d as { position: { x: number; z: number }; rotation: { y: number }; userData?: Record<string, unknown> },
                    relX: d.position.x - obj.position.x,
                    relZ: d.position.z - obj.position.z,
                    startYaw: Number(d.userData?.obstacleYaw ?? d.userData?.panelYaw ?? d.rotation?.y ?? 0),
                  })),
                };
              } else {
                obstacleDragSubtree = null;
              }
              return;
            }
            // Drag ended — keep the obstacle fully inside its base. Drawn obstacle areas
            // must stay within their parent (the roof, or the obstacle they sit on);
            // procedural obstacles must stay on the roof.
            const obsType = String(obj.userData.type ?? '');
            const obsYaw = extractPanelYaw(obj as unknown as PanelTransformObj);
            const isArea = Boolean(obj.userData.isObstacleArea);
            const staysInside = isArea
              ? obstacleStaysOnParent(obj as ObstacleGroupLike, obj.position.x, obj.position.z, obsYaw)
              : obstacleFitsOnRoof(obsType, obj.position.x, obj.position.z, obsYaw);
            if (!staysInside) {
              obj.position.x = obstacleDragOrigin.x;
              obj.position.z = obstacleDragOrigin.z;
              obj.rotation.y = obstacleDragOrigin.yaw;
              obj.userData.obstacleYaw = obstacleDragOrigin.yaw;
              setStatus(
                isArea
                  ? (obj.userData.parentObstacleId != null
                      ? 'Obstacle must stay on top of its parent — kept inside'
                      : 'Obstacle must stay on the roof — kept inside the edge')
                  : 'Object must stay fully on the roof — kept inside the edge'
              );
            }
            // Settle the subtree on the final (possibly reverted) parent transform.
            applyObstacleSubtree(obj as unknown as PanelTransformObj);
            obstacleDragSubtree = null;
            if (threeRef.current.syncSelectedProps) {
              threeRef.current.syncSelectedProps(obj as import('./types').ThreeObject);
            }
            return;
          }

          if (!obj?.userData?.isTree) return;
          if (event.value) {
            treeDragOrigin = { x: obj.position.x, z: obj.position.z };
            return;
          }
          const outerPts = getBuildingFootprintPts();
          const roof = (scene.children as {
            userData?: { isRoof?: boolean; contextPts?: { x: number; y: number }[] };
          }[]).find((c) => c.userData?.isRoof);
          const contextPts = roof?.userData?.contextPts;
          if (!isTreeGroundPlacementValid(obj.position.x, obj.position.z, outerPts, contextPts, TREE_BUILDING_CLEARANCE_M)) {
            obj.position.x = treeDragOrigin.x;
            obj.position.z = treeDragOrigin.z;
            setStatus('Trees must stay on open ground away from the building');
          }
        });
        transformControl.addEventListener('change', () => {
          const obj = transformControl?.object as PanelTransformObj | undefined;
          if (obj?.userData?.type === 'panel' && obj.rotation) {
            if (panelRotateDrag && (threeRef.current.selectTransformMode ?? 'translate') === 'rotate') {
              const rawYaw = extractPanelYaw(obj);
              let delta = rawYaw - panelRotateDrag.lastRawYaw;
              if (delta > Math.PI) delta -= 2 * Math.PI;
              if (delta < -Math.PI) delta += 2 * Math.PI;
              panelRotateDrag.accumulatedYaw += delta;
              panelRotateDrag.lastRawYaw = rawYaw;
              applyPanelYaw(obj, panelRotateDrag.accumulatedYaw);
            } else {
              applyPanelYaw(obj, Number(obj.userData.panelYaw ?? extractPanelYaw(obj)));
            }
          } else if (obj?.userData?.isObstacle) {
            // Persist obstacle yaw so panel auto-layout sees the rotated footprint.
            obj.userData.obstacleYaw = extractPanelYaw(obj);
            // Live-follow: drag the obstacle and everything stacked on it moves too.
            if (obstacleDragSubtree) applyObstacleSubtree(obj);
          }
          if (obj?.userData && threeRef.current.syncSelectedProps) {
            threeRef.current.syncSelectedProps(obj as import('./types').ThreeObject);
          }
        });
        scene.add(transformControl);
      }

    const AmbientLight = THREE.AmbientLight as new (c: number, i: number) => unknown;
    scene.add(new AmbientLight(0x6688aa, 0.4));
    const HemisphereLight = THREE.HemisphereLight as new (sky: number, ground: number, i: number) => { color: { setHex: (h: number) => void } };
    const hemi = new HemisphereLight(0x87ceeb, 0x3d2b1f, 0.4);
    const DirectionalLight = THREE.DirectionalLight as new (c: number, i: number) => {
      castShadow: boolean;
      shadow: { mapSize: { width: number; height: number }; camera: { near: number; far: number; left: number; right: number; top: number; bottom: number }; bias: number };
      position: { set: (x: number, y: number, z: number) => void };
      color: { setHex: (h: number) => void };
      intensity: number;
    };
    const sun = new DirectionalLight(0xfff5e0, 2.5);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 4096;
    sun.shadow.mapSize.height = 4096;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 150;
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const MeshStandardMaterial = THREE.MeshStandardMaterial;
    const MeshBasicMaterial = THREE.MeshBasicMaterial;
    const PlaneGeometry = THREE.PlaneGeometry;
    const CylinderGeometry = THREE.CylinderGeometry;
    const ConeGeometry = THREE.ConeGeometry;
    const SphereGeometry = THREE.SphereGeometry;
    const Mesh = THREE.Mesh;
    const GROUND_SURFACE_Y = 0.08;
    const BACKDROP_SURFACE_Y = -0.25;

    // Push the ground plane slightly AWAY from the camera (positive offset) so that
    // anything sitting on or above it — building walls, roof decals, trees — always
    // wins the depth test at the contact line. A camera-ward (negative) offset gets
    // slope-scaled at grazing view angles and bleeds the satellite ground up the
    // building walls, producing the feathered/"torn" base-corner artifact.
    const applyGroundMaterialStability = (mat: {
      polygonOffset?: boolean;
      polygonOffsetFactor?: number;
      polygonOffsetUnits?: number;
    }) => {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = 2;
      mat.polygonOffsetUnits = 2;
    };

    const resizeBackdrop = (
      mesh: ReturnType<typeof Mesh> & {
        geometry: { dispose?: () => void };
        position: { set: (x: number, y: number, z: number) => void };
      },
      widthM: number,
      depthM: number,
      centerX = 0,
      centerZ = 0
    ) => {
      mesh.geometry.dispose?.();
      mesh.geometry = new PlaneGeometry(widthM, depthM);
      mesh.position.set(centerX, BACKDROP_SURFACE_Y, centerZ);
    };

    const backdropMesh = new Mesh(
      new PlaneGeometry(320, 320),
      new MeshBasicMaterial({ color: layoutTheme.sceneSkyHex })
    ) as ReturnType<typeof Mesh> & {
      rotation: { x: number };
      receiveShadow: boolean;
      renderOrder: number;
      geometry: { dispose?: () => void };
      position: { set: (x: number, y: number, z: number) => void };
    };
    backdropMesh.rotation.x = -Math.PI / 2;
    backdropMesh.receiveShadow = false;
    backdropMesh.renderOrder = 0;
    scene.add(backdropMesh);

    const initialGroundMat = new MeshStandardMaterial({ color: 0x2a3441, roughness: 1 });
    applyGroundMaterialStability(initialGroundMat);
    const groundMesh = new Mesh(
      new PlaneGeometry(200, 200),
      initialGroundMat
    ) as ReturnType<typeof Mesh> & {
      position: { set: (x: number, y: number, z: number) => void };
      rotation: { x: number };
      receiveShadow: boolean;
      renderOrder: number;
      scale: { set: (x: number, y: number, z: number) => void };
    };
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = !mapAsGround;
    groundMesh.renderOrder = 1;
    scene.add(groundMesh);

    const buildingBlockers: { userData?: Record<string, unknown> }[] = [];
    let buildingFootprintPts: { x: number; y: number }[] | undefined;

    const registerBuildingBlocker = (obj: { userData?: Record<string, unknown> }) => {
      obj.userData = { ...(obj.userData ?? {}), blocksTreePlacement: true };
      buildingBlockers.push(obj);
    };

    const raycastHitsBuilding = (obj: unknown): boolean => {
      let node = obj as { userData?: { blocksTreePlacement?: boolean }; parent?: unknown } | null;
      while (node) {
        if (node.userData?.blocksTreePlacement) return true;
        node = node.parent as typeof node;
      }
      return false;
    };

    const getBuildingFootprintPts = (): { x: number; y: number }[] | undefined => {
      const roof = (scene.children as { userData?: { isRoof?: boolean; outerPts?: { x: number; y: number }[] } }[]).find(
        (c) => c.userData?.isRoof
      );
      return roof?.userData?.outerPts ?? buildingFootprintPts;
    };

    let pickTreeGroundPoint: () => { x: number; z: number } | null = () => null;

    const GridHelper = THREE.GridHelper as new (
      s: number,
      d: number,
      c1: number,
      c2: number
    ) => { position: { y: number }; visible: boolean; scale: { set: (x: number, y: number, z: number) => void } };
    const gridHelper = new GridHelper(100, 100, 0x1e3040, 0x1e3040);
    gridHelper.position.y = 0.02;
    gridHelper.visible = false;
    scene.add(gridHelper);

    let buildH = 4;
    let bW = 16;
    let bD = 12;
    let bArea = 192;
    let buildingGroup: unknown = null;
    let fallbackRoofMesh: unknown = null;
    let exportBuildingParams: FootprintBuildingParams | null = null;
    let exportGroundSnapshot: SatelliteGroundResult | null = null;
    let exportSiteContext: { widthM: number; depthM: number; centerX: number; centerZ: number } | null = null;
    const exportOverlayHide: { visible: boolean }[] = [];
    const slabMat = new MeshStandardMaterial({ color: BUILDING_3D_HEX, roughness: 0.75, metalness: 0.02 });
    const wallMat = new MeshStandardMaterial({ color: BUILDING_3D_HEX, roughness: 0.85, metalness: 0.02 });
    let roofRise = 0;
    let roofTopY = buildH;

    if (polygon.length > 2) {
      const frame = buildRoofFrame(polygon, roofSetback, DESIGN_SITE_BUFFER_M);
      if (frame) {
      const {
        frame: mapFrame,
        pts,
        usablePts,
        contextPts,
        bW: fw,
        bD: fd,
        contextW,
        contextD,
        grossArea,
        usableArea,
        siteBufferM,
      } = frame;
      bW = fw;
      bD = fd;
      bArea = usableArea;

      const footprintBuilding = createFootprintBuildingGroup(THREE, {
        pts,
        usablePts,
        roofSetbackM: roofSetback,
        grossAreaM2: grossArea,
        spanW: bW,
        spanD: bD,
      });
      exportBuildingParams = {
        pts,
        usablePts,
        roofSetbackM: roofSetback,
        grossAreaM2: grossArea,
        spanW: bW,
        spanD: bD,
      };
      const eavesY = footprintBuilding.roofDeckY;
      const panelMountY = footprintBuilding.panelMountY;
      buildH = eavesY;
      roofRise = 0;
      roofTopY = eavesY;
      const panelZonePts = footprintBuilding.terracePts;
      const usableBounds = usableBoundsFromPts(panelZonePts);
      const buildingYaw = principalYawFromPts(pts);
      threeRef.current.buildingYaw = buildingYaw;
      const roofY = (_x: number, _z: number) => panelMountY;

      scene.add(footprintBuilding.group);
      buildingGroup = footprintBuilding.group;
      footprintBuilding.group.traverse((child: { isMesh?: boolean }) => {
        if (child.isMesh) registerBuildingBlocker(child);
      });
      buildingFootprintPts = pts;
      threeRef.current.buildingRoofMesh = footprintBuilding.roofDeckMesh;
      threeRef.current.parapetGroup = footprintBuilding.parapetGroup;
      if (threeRef.current.parapetGroup) {
        const pg = threeRef.current.parapetGroup as { scale: { y: number }; visible: boolean };
        pg.scale.y = Math.max(0.0001, livePlacementRef.current.parapetHeight ?? 0.6);
        pg.visible = (livePlacementRef.current.parapetHeight ?? 0.6) > 0.01;
      }

      const ShapeGeometry = THREE.ShapeGeometry as new (s: unknown) => {
        rotateX: (a: number) => void;
        translate: (x: number, y: number, z: number) => void;
      };
      const roofColliderGeo = new ShapeGeometry(footprintBuilding.footprintShape);
      roofColliderGeo.rotateX(-Math.PI / 2);
      roofColliderGeo.translate(0, panelMountY, 0);

      const roofCollider = new Mesh(
        roofColliderGeo,
        new MeshBasicMaterial({ visible: false })
      ) as ReturnType<typeof Mesh>;
      roofCollider.userData = {
        isRoof: true,
        exportSkip: true,
        pts: panelZonePts,
        outerPts: pts,
        contextPts,
        siteBufferM,
        grossArea,
        eavesY,
        panelMountY,
        rise: 0,
        houseTan: 0,
        slopeAxis: 'x',
        minX: usableBounds.minX,
        maxX: usableBounds.maxX,
        minZ: usableBounds.minZ,
        maxZ: usableBounds.maxZ,
        roofSetback,
        roofSurfaceY: roofY,
        buildingYaw,
      };
      scene.add(roofCollider);
      registerBuildingBlocker(roofCollider);

      // No separate tree-exclusion volume: the building mass is a single solid extrusion
      // of the real footprint (registered as a blocker above), so it already stops tree
      // raycasts over the exact outline. An axis-aligned bounding box here would bulge past
      // the walls along every edge-center (and over L-shaped notches), wrongly blocking the
      // open ground there while only touching the footprint at its corners.

      const siteSize = Math.max(contextW, contextD, 24) * 1.08;
      exportSiteContext = {
        widthM: siteSize,
        depthM: siteSize,
        centerX: 0,
        centerZ: 0,
      };
      if (!mapAsGround) {
        groundMesh.scale.set(siteSize / 200, 1, siteSize / 200);
        gridHelper.scale.set(siteSize / 100, 1, siteSize / 100);
        resizeBackdrop(backdropMesh, siteSize * 2.4, siteSize * 2.4);
      } else {
        gridHelper.visible = false;
        scene.fog = null;
        scene.background = new THREE.Color(layoutTheme.sceneSkyHex);
        resizeBackdrop(
          backdropMesh,
          Math.max(contextW, contextD, siteSize) * 2.8,
          Math.max(contextW, contextD, siteSize) * 2.8
        );
        setStatus('Loading satellite map base…');
        const boundsLatLng =
          contextPolygon.length >= 3
            ? contextPolygon
            : polygon.map((p) => ({ lat: p.lat, lng: p.lng }));
        if (mapFrame) {
          createSatelliteGroundTexture(boundsLatLng, mapFrame)
            .then((ground) => {
              if (disposed || !ground) {
                if (!disposed) setStatus('Map base unavailable — using flat ground');
                return;
              }
              const tex = new THREE.CanvasTexture(ground.canvas);
              tex.anisotropy = 8;
              tex.needsUpdate = true;
              const mapMat = new MeshBasicMaterial({ map: tex });
              applyGroundMaterialStability(mapMat);
              const oldGeo = groundMesh.geometry as { dispose?: () => void };
              oldGeo.dispose?.();
              groundMesh.geometry = new PlaneGeometry(ground.widthM, ground.depthM);
              groundMesh.rotation.x = -Math.PI / 2;
              groundMesh.material = mapMat;
              groundMesh.position.set(ground.meshCenterX, GROUND_SURFACE_Y, ground.meshCenterZ);
              groundMesh.scale.set(1, 1, 1);
              resizeBackdrop(
                backdropMesh,
                Math.max(ground.widthM * 2.2, siteSize * 2.4),
                Math.max(ground.depthM * 2.2, siteSize * 2.4),
                ground.meshCenterX,
                ground.meshCenterZ
              );
              groundMesh.userData = { ...(groundMesh.userData ?? {}), mapAligned: true };
              exportGroundSnapshot = ground;
              threeRef.current.exportGroundSnapshot = ground;
              exportSiteContext = {
                widthM: ground.widthM,
                depthM: ground.depthM,
                centerX: ground.meshCenterX,
                centerZ: ground.meshCenterZ,
              };
              setStatus('3D building ready — green zone = panel placement area');
            })
            .catch(() => {
              if (!disposed) setStatus('Could not load map tiles for 3D base');
              groundMesh.scale.set(siteSize / 200, 1, siteSize / 200);
            });
        }
      }

      if (panelZonePts.length > 2) {
        const terraceOverlayPts = pts;
        const roofTop = panelMountY + 0.003;

        const terraceShape = new THREE.Shape();
        terraceOverlayPts.forEach((p, i) => {
          if (i === 0) terraceShape.moveTo(p.x, -p.y);
          else terraceShape.lineTo(p.x, -p.y);
        });
        const terraceFillGeo = new ShapeGeometry(terraceShape);
        terraceFillGeo.rotateX(-Math.PI / 2);
        terraceFillGeo.translate(0, roofTop, 0);
        const terraceFillMat = new MeshBasicMaterial({
          color: layoutTheme.accent,
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const terraceFill = new Mesh(terraceFillGeo, terraceFillMat) as { renderOrder: number; userData?: Record<string, unknown> };
        terraceFill.renderOrder = 14;
        terraceFill.userData = { exportSkip: true };
        scene.add(terraceFill);
        exportOverlayHide.push(terraceFill);
      }

      const fit = Math.max(contextW, contextD, bW, bD, 4);
      const camDist = fit * 0.78;
      camera.position.set(camDist * 0.95, camDist * 0.82, camDist * 0.95);
      controls.target.set(0, eavesY * 0.5, 0);
      controls.update();
      sun.position.set(camDist, camDist * 1.1, camDist * 0.4);
      sun.shadow.camera.left = -fit;
      sun.shadow.camera.right = fit;
      sun.shadow.camera.top = fit;
      sun.shadow.camera.bottom = -fit;

      const cardinalR = Math.max(contextW, contextD, bW, bD) / 2 + 2;
      const cardinalY = panelMountY + 0.15;
      const cardinalGroup = new (THREE.Group as new () => { add: (o: unknown) => void })();
      const makeDirSprite = (label: string, color: string) => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 64;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(6, 6, 116, 52, 8);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.font = 'bold 30px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 64, 32);
        const tex = new (THREE.CanvasTexture as new (c: HTMLCanvasElement) => unknown)(canvas);
        const mat = new (THREE.SpriteMaterial as new (o: object) => unknown)({
          map: tex,
          depthTest: false,
          depthWrite: false,
        });
        const sprite = new (THREE.Sprite as new (m: unknown) => {
          scale: { set: (x: number, y: number, z: number) => void };
          position: { set: (x: number, y: number, z: number) => void };
          renderOrder: number;
        })(mat);
        sprite.scale.set(2.4, 1.2, 1);
        sprite.renderOrder = 30;
        return sprite;
      };
      const dirMarkers = [
        { label: 'N', x: 0, z: -cardinalR, color: '#f87171' },
        { label: 'S', x: 0, z: cardinalR, color: '#22b85a' },
        { label: 'E', x: cardinalR, z: 0, color: '#94a3b8' },
        { label: 'W', x: -cardinalR, z: 0, color: '#94a3b8' },
      ];
      dirMarkers.forEach(({ label, x, z, color }) => {
        const sprite = makeDirSprite(label, color);
        sprite.position.set(x, cardinalY + 0.6, z);
        cardinalGroup.add(sprite);
      });
      scene.add(cardinalGroup);
      exportOverlayHide.push(cardinalGroup);
      }
    } else {
      const Group = THREE.Group;
      const walls = new Group();
      const wallT = 0.25;
      const wFB = new THREE.BoxGeometry(bW, buildH, wallT);
      const fWall = new Mesh(wFB, wallMat) as ReturnType<typeof Mesh> & { position: { set: (x: number, y: number, z: number) => void }; castShadow: boolean; receiveShadow: boolean };
      fWall.position.set(0, buildH / 2, bD / 2 - wallT / 2);
      const bWall = new Mesh(wFB, wallMat) as typeof fWall;
      bWall.position.set(0, buildH / 2, -bD / 2 + wallT / 2);
      const wLR = new THREE.BoxGeometry(wallT, buildH, bD - wallT * 2);
      const lWall = new Mesh(wLR, wallMat) as typeof fWall;
      lWall.position.set(-bW / 2 + wallT / 2, buildH / 2, 0);
      const rWall = new Mesh(wLR, wallMat) as typeof fWall;
      rWall.position.set(bW / 2 - wallT / 2, buildH / 2, 0);
      [fWall, bWall, lWall, rWall].forEach((w) => {
        w.castShadow = true;
        w.receiveShadow = true;
        walls.add(w);
        registerBuildingBlocker(w);
      });
      scene.add(walls);
      buildingGroup = walls;
      buildingFootprintPts = [
        { x: -bW / 2, y: -bD / 2 },
        { x: bW / 2, y: -bD / 2 },
        { x: bW / 2, y: bD / 2 },
        { x: -bW / 2, y: bD / 2 },
      ];
      // Default (no-traced-polygon) building: use a pitched roof surface
      // so the scene looks like a real house, not a flat slab.
      const slopeAxis = bW >= bD ? 'x' : 'z';
      const halfLen = (slopeAxis === 'x' ? bW : bD) / 2;
      const roofTiltRad = (roofTilt * Math.PI) / 180;
      const roofTan = Math.tan(roofTiltRad);
      const maxRise = Math.max(structureHeight * 2, 0.6);
      const houseTan = Math.min(roofTan, maxRise / Math.max(halfLen, 0.001));
      const rise = houseTan * halfLen;
      const eavesY = buildH;
      roofRise = rise;
      roofTopY = eavesY + rise;

      const roofGeo = new THREE.PlaneGeometry(bW, bD, 10, 10);
      const roofPos = roofGeo.attributes.position as {
        count: number;
        getX: (i: number) => number;
        getY: (i: number) => number;
        setZ: (i: number, v: number) => void;
        needsUpdate?: boolean;
      };
      for (let i = 0; i < roofPos.count; i++) {
        const vx = roofPos.getX(i);
        const vy = roofPos.getY(i);
        const coord = slopeAxis === 'x' ? vx : vy;
        const height = eavesY + rise - houseTan * Math.abs(coord);
        // We'll rotate the plane so geometry.z becomes world.y.
        roofPos.setZ(i, -height);
      }
      roofGeo.rotateX(Math.PI / 2);
      roofGeo.computeVertexNormals();
      const roofMat = slabMat.clone();
      roofMat.side = THREE.DoubleSide;
      const roofBase = new Mesh(roofGeo, roofMat) as ReturnType<typeof Mesh> & {
        castShadow: boolean;
        receiveShadow: boolean;
      };
      roofBase.castShadow = true;
      roofBase.receiveShadow = true;
      const inset = roofSetback;
      roofBase.userData = {
        isRoof: true,
        pts: [
          { x: -bW / 2 + inset, y: -bD / 2 + inset },
          { x: bW / 2 - inset, y: -bD / 2 + inset },
          { x: bW / 2 - inset, y: bD / 2 - inset },
          { x: -bW / 2 + inset, y: bD / 2 - inset },
        ],
        outerPts: buildingFootprintPts,
        minX: -bW / 2 + inset,
        maxX: bW / 2 - inset,
        minZ: -bD / 2 + inset,
        maxZ: bD / 2 - inset,
        roofSetback,
      };
      scene.add(roofBase);
      fallbackRoofMesh = roofBase;
      registerBuildingBlocker(roofBase);

      const treeExclusionVol = new Mesh(
        new THREE.BoxGeometry(bW, roofTopY + 1, bD),
        new MeshBasicMaterial({ visible: false })
      ) as ReturnType<typeof Mesh> & { position: { set: (x: number, y: number, z: number) => void } };
      treeExclusionVol.position.set(0, (roofTopY + 1) / 2, 0);
      treeExclusionVol.userData = { ...(treeExclusionVol.userData ?? {}), exportSkip: true };
      registerBuildingBlocker(treeExclusionVol);
      scene.add(treeExclusionVol);

      bArea = Math.max(0, (bW - inset * 2) * (bD - inset * 2));
    }

    // Optional: load a real house/roof GLB/GLTF for better visuals.
    // Panels still use the procedural roof mesh for raycasting/collisions.
    const houseModelGroup = new (THREE.Group as new () => {
      add: (o: unknown) => void;
      children: unknown[];
      remove: (o: unknown) => void;
    })();
    houseModelGroup.userData = { isHouseModel: true };
    scene.add(houseModelGroup);

    const clearHouseModel = () => {
      for (let i = houseModelGroup.children.length - 1; i >= 0; i--) {
        houseModelGroup.remove(houseModelGroup.children[i]);
      }
    };

    const loadHouseModel = (url: string) => {
      if (!THREE.GLTFLoader) {
        setStatus('House model: GLTFLoader missing');
        return;
      }

      clearHouseModel();
      setStatus('Loading house model…');

      const loader = new (THREE.GLTFLoader as new () => { load: any; setDRACOLoader?: (d: unknown) => void })();

      try {
        if (THREE.DRACOLoader) {
          const draco = new (THREE.DRACOLoader as new () => { setDecoderPath: (p: string) => void })();
          // Three.js examples path for decoder files (used only if the glb is Draco-compressed).
          draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/');
          loader.setDRACOLoader?.(draco);
        }
      } catch {
        // Draco is optional.
      }

      loader.load(
        url,
        (gltf: any) => {
          const modelScene = gltf?.scene ?? gltf?.scenes?.[0];
          if (!modelScene) {
            setStatus('House model: missing scene');
            return;
          }

          // Ensure meshes interact nicely with lights/shadows.
          modelScene.traverse?.((node: any) => {
            if (!node?.isMesh) return;
            registerBuildingBlocker(node);
            node.castShadow = true;
            node.receiveShadow = true;
            if (node.material) {
              node.material.envMapIntensity = 1;
              node.material.needsUpdate = true;
            }
          });

          // Fit model to the procedural roof footprint.
          const bb1 = new THREE.Box3().setFromObject(modelScene);
          const size1 = new THREE.Vector3();
          bb1.getSize(size1);

          const safeX = Math.max(size1.x, 0.001);
          const safeZ = Math.max(size1.z, 0.001);
          const scale = Math.min(bW / safeX, bD / safeZ);
          modelScene.scale.multiplyScalar(scale);

          const bb2 = new THREE.Box3().setFromObject(modelScene);
          const center = new THREE.Vector3();
          bb2.getCenter(center);

          modelScene.position.x -= center.x;
          modelScene.position.z -= center.z;

          const bb3 = new THREE.Box3().setFromObject(modelScene);
          modelScene.position.y += roofTopY - bb3.max.y;

          houseModelGroup.add(modelScene);
          setStatus('House model loaded');
        },
        undefined,
        (err: any) => {
          console.error('House model load error', err);
          setStatus('House model failed to load');
        }
      );
    };

    setRoofMetrics({ w: bW.toFixed(1), d: bD.toFixed(1), area: bArea.toFixed(1) });

    const objectsGroup = new (THREE.Group as new () => { add: (o: unknown) => void; children: unknown[]; remove: (o: unknown) => void })();
    scene.add(objectsGroup);
    const objects: { mesh: unknown; type: string }[] = [];

    const createProceduralPanelTexture = (type: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = type.includes('TOPCon') ? '#060c18' : '#0a1526';
      ctx.fillRect(0, 0, 512, 1024);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.15;
      ctx.lineWidth = 1;
      for (let x = 0; x <= 512; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 1024);
        ctx.stroke();
      }
      for (let y = 0; y <= 1024; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#e5e7eb';
      const busbars = type.includes('TOPCon') ? 16 : 10;
      for (let i = 1; i < busbars; i++) ctx.fillRect((512 / busbars) * i - 1, 0, 2, 1024);
      if (type.includes('Half-Cut') || type.includes('TOPCon')) {
        ctx.fillStyle = '#000';
        ctx.globalAlpha = 0.9;
        ctx.fillRect(0, 510, 512, 4);
      }
      const CanvasTexture = THREE.CanvasTexture as new (c: HTMLCanvasElement) => { wrapS: number; wrapT: number; anisotropy: number };
      const tex = new CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping as number;
      tex.wrapT = THREE.RepeatWrapping as number;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tex;
    };

    const getRoofOnlyTargets = () => {
      const colliders = (scene.children as { userData?: { isRoof?: boolean } }[]).filter(
        (c) => c.userData?.isRoof
      );
      const deck = threeRef.current.buildingRoofMesh;
      return deck ? [...colliders, deck] : colliders;
    };

    // Top surfaces of placed obstacle areas — lets a new obstacle be traced (stacked)
    // on top of an existing one, not only on the building roof.
    const getObstacleTopTargets = () => {
      const out: unknown[] = [];
      (objectsGroup.children as { userData?: { isPanelTop?: boolean }; traverse?: (cb: (n: { isMesh?: boolean }) => void) => void }[]).forEach((g) => {
        if (!g?.userData?.isPanelTop) return;
        // The whole obstacle body is a target (not just the exact top face), so hovering
        // anywhere on a tank / room / unit reliably triggers the on-top panel placement —
        // the panel still snaps to the computed top surface and footprint.
        g.traverse?.((n) => { if (n?.isMesh) out.push(n); });
      });
      return out;
    };

    // Surfaces the obstacle-area tracer can land on: building roof + placed obstacle tops.
    const getAreaTraceTargets = () => [...getRoofOnlyTargets(), ...getObstacleTopTargets()];

    // Walk up from a raycast hit to the obstacle-area group it belongs to (or null).
    const findObstacleFromHit = (obj: unknown): { userData?: Record<string, unknown>; position: { x: number; y: number; z: number }; rotation?: { y: number } } | null => {
      let node = obj as { userData?: { isPanelTop?: boolean }; parent?: unknown } | null;
      while (node && !node.userData?.isPanelTop) node = node.parent as typeof node;
      return node?.userData?.isPanelTop ? (node as never) : null;
    };

    // World-space top footprint polygon ({x, y:z}) of an obstacle, honouring drag + yaw.
    const getObstacleTopPolygon = (group: { userData?: Record<string, unknown>; position: { x: number; z: number }; rotation?: { y: number } }): { x: number; y: number }[] | undefined => {
      const local = group.userData?.footprintLocal as { x: number; z: number }[] | undefined;
      if (!local || local.length < 3) return undefined;
      const yaw = Number(group.userData?.obstacleYaw ?? group.rotation?.y ?? 0);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const ox = group.position.x;
      const oz = group.position.z;
      // Three.js Y-rotation convention so the polygon matches the rendered box.
      return local.map((p) => ({ x: ox + p.x * c + p.z * s, y: oz - p.x * s + p.z * c }));
    };

    const getObstacleTopY = (group: { userData?: Record<string, unknown>; position: { y: number } }): number =>
      Number(group.position.y) + Number(group.userData?.heightM ?? group.userData?.hgt ?? 0);

    const obstacleSurfaceId = (group: { userData?: Record<string, unknown> }): string =>
      `obs-${String(group.userData?.obstacleId ?? 'x')}`;

    type ObstacleGroupLike = { userData?: Record<string, unknown>; position: { x: number; y: number; z: number }; rotation?: { y: number } };

    const findObstacleById = (id: unknown): ObstacleGroupLike | null =>
      (objectsGroup.children as ObstacleGroupLike[]).find(
        (c) => c.userData?.isPanelTop && c.userData?.obstacleId === id
      ) ?? null;

    // The obstacle directly under a point (topmost obstacle top), or null for the roof.
    const findObstacleUnderPoint = (x: number, z: number, exclude?: unknown): ObstacleGroupLike | null => {
      const tops = getObstacleTopTargets().filter((t) => findObstacleFromHit(t) !== exclude);
      if (!tops.length) return null;
      const ray = new (THREE.Raycaster as new () => {
        set: (o: unknown, d: unknown) => void;
        intersectObjects: (t: unknown[], r: boolean) => { object: unknown }[];
      })();
      const V3 = THREE.Vector3 as new (x: number, y: number, z: number) => unknown;
      ray.set(new V3(x, buildH + 200, z), new V3(0, -1, 0));
      const hits = ray.intersectObjects(tops, false);
      return hits.length ? findObstacleFromHit(hits[0].object) : null;
    };

    // Boundary an obstacle must stay inside when dragged: its parent obstacle's top,
    // or the usable roof for a roof-level obstacle.
    const getObstacleParentPolygon = (group: ObstacleGroupLike): { x: number; y: number }[] | undefined => {
      const pid = group.userData?.parentObstacleId;
      if (pid != null) {
        const parent = findObstacleById(pid);
        return parent ? getObstacleTopPolygon(parent) : undefined;
      }
      return getUsableRoofPts();
    };

    // Everything riding on an obstacle: panels on its top + child obstacles (and, for
    // those child obstacles, their own panels/children) — gathered recursively.
    const collectObstacleSubtree = (root: ObstacleGroupLike): ObstacleGroupLike[] => {
      const rootId = root.userData?.obstacleId;
      const rootSurface = obstacleSurfaceId(root);
      const kids = objectsGroup.children as ObstacleGroupLike[];
      const out: ObstacleGroupLike[] = [];
      kids.forEach((c) => {
        if (c.userData?.type === 'panel' && c.userData?.surfaceId === rootSurface) out.push(c);
      });
      kids.forEach((c) => {
        const isChildObstacle = c.userData?.isObstacleArea || (c.userData?.isObstacle && !c.userData?.isTree);
        if (isChildObstacle && c.userData?.parentObstacleId === rootId) {
          out.push(c);
          out.push(...collectObstacleSubtree(c));
        }
      });
      return out;
    };

    // True when the whole footprint of an obstacle stays inside its parent boundary.
    const obstacleStaysOnParent = (group: ObstacleGroupLike, x: number, z: number, yaw: number): boolean => {
      const parentPts = getObstacleParentPolygon(group);
      if (!parentPts || parentPts.length < 3) return true; // no known boundary → allow
      const local = group.userData?.footprintLocal as { x: number; z: number }[] | undefined;
      if (!local || local.length < 3) return true;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      // Three.js Y-rotation convention (matches the rendered/rotated footprint).
      return local.every((p) =>
        isPointInPolygonXZ(x + p.x * c + p.z * s, z - p.x * s + p.z * c, parentPts)
      );
    };

    const getUsableRoofPts = (): { x: number; y: number }[] | undefined => {
      const roofMesh = (scene.children as { userData?: { isRoof?: boolean; pts?: { x: number; y: number }[] } }[]).find(
        (c) => c.userData?.isRoof
      );
      return roofMesh?.userData?.pts;
    };

    // True only when an obstacle's whole footprint (oriented box) sits inside the traced
    // roof — the same boundary panels honour, so obstacles never hang over the edge.
    const obstacleFitsOnRoof = (type: string, x: number, z: number, yaw = 0): boolean => {
      if (isTreeObstacleType(type)) return true; // trees live on the ground, validated elsewhere
      // Drawn areas are validated against the roof at trace time; allow free drag-move.
      if (type === OBSTACLE_AREA_TYPE) return true;
      const usable = getUsableRoofPts();
      if (!usable || usable.length <= 2) return true;
      const b = getObstaclePreviewBounds(type);
      const hw = b.w / 2;
      const hd = b.d / 2;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const corners: [number, number][] = [
        [hw, hd],
        [hw, -hd],
        [-hw, hd],
        [-hw, -hd],
      ];
      return corners.every(([dx, dz]) =>
        isPointInPolygonXZ(x + dx * c - dz * s, z + dx * s + dz * c, usable)
      );
    };

    // True when an obstacle's whole footprint fits inside an arbitrary polygon (e.g. another
    // obstacle's top) — used when stacking a tank / unit on top of an obstacle.
    const obstacleFitsOnPolygon = (
      type: string,
      x: number,
      z: number,
      yaw: number,
      polygon?: { x: number; y: number }[]
    ): boolean => {
      if (!polygon || polygon.length < 3) return true;
      const b = getObstaclePreviewBounds(type);
      const hw = b.w / 2;
      const hd = b.d / 2;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const corners: [number, number][] = [
        [hw, hd],
        [hw, -hd],
        [-hw, hd],
        [-hw, -hd],
      ];
      return corners.every(([dx, dz]) =>
        isPointInPolygonXZ(x + dx * c - dz * s, z + dx * s + dz * c, polygon)
      );
    };

    const resolveRoofSurfaceY = (worldX: number, worldZ: number, fallbackY = buildH): number => {
      const roofTargets = getRoofOnlyTargets();
      if (roofTargets.length === 0) return fallbackY;

      const legRaycaster = new (THREE.Raycaster as new () => {
        set: (o: unknown, d: unknown) => void;
        intersectObjects: (t: unknown[], r: boolean) => { point: { y: number } }[];
      })();
      const Vector3Ctor = THREE.Vector3 as new (x: number, y: number, z: number) => unknown;
      legRaycaster.set(new Vector3Ctor(worldX, buildH + 30, worldZ), new Vector3Ctor(0, -1, 0));
      const hits = legRaycaster.intersectObjects(roofTargets, false);
      if (hits.length > 0) return hits[0].point.y;

      const roofMesh = roofTargets[0] as { userData?: { roofSurfaceY?: (x: number, z: number) => number; eavesY?: number } };
      if (roofMesh.userData?.roofSurfaceY) return roofMesh.userData.roofSurfaceY(worldX, worldZ);
      if (roofMesh.userData?.panelMountY != null) return roofMesh.userData.panelMountY;
      if (roofMesh.userData?.eavesY != null) return roofMesh.userData.eavesY;
      return fallbackY;
    };

    // Topmost surface (roof OR a placed obstacle's top cap) directly under a point —
    // a new obstacle area rests on whatever it is drawn over.
    const resolveAreaBaseY = (worldX: number, worldZ: number, fallbackY: number): number => {
      const targets = getAreaTraceTargets();
      if (targets.length === 0) return fallbackY;
      const legRaycaster = new (THREE.Raycaster as new () => {
        set: (o: unknown, d: unknown) => void;
        intersectObjects: (t: unknown[], r: boolean) => { point: { y: number } }[];
      })();
      const Vector3Ctor = THREE.Vector3 as new (x: number, y: number, z: number) => unknown;
      legRaycaster.set(new Vector3Ctor(worldX, buildH + 200, worldZ), new Vector3Ctor(0, -1, 0));
      const hits = legRaycaster.intersectObjects(targets, false);
      if (hits.length > 0) return hits[0].point.y;
      return fallbackY;
    };

    const createPanel = (
      px: number,
      pz: number,
      brandStr: string,
      orientation: PanelOrientation,
      tilt: number,
      hgt: number,
      roofSurfaceY = resolveRoofSurfaceY(px, pz),
      panelYaw?: number,
      surfaceId = 'roof'
    ) => {
      const mountClearance = Math.max(hgt, MIN_PANEL_MOUNT_CLEARANCE_M);
      const parentGroup = new (THREE.Group as new () => {
        add: (o: unknown) => void;
        position: { set: (x: number, y: number, z: number) => void; x: number; z: number };
        userData: Record<string, unknown>;
        children: unknown[];
        remove: (o: unknown) => void;
      })();
      const pData = INDIAN_PANELS[brandStr] || INDIAN_PANELS['Waaree 540Wp'];
      const pW = orientation === 'landscape' ? pData.h : pData.w;
      const pD = orientation === 'landscape' ? pData.w : pData.h;
      const FRAME_T = 0.035;
      const PANEL_H = 0.035;
      const tiltRad = (tilt * Math.PI) / 180;
      const metalMat = new MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.85 });
      const basePlateMat = new MeshStandardMaterial({ color: 0x555555, roughness: 0.7, metalness: 0.5 });
      const moduleGroup = new (THREE.Group as new () => {
        add: (o: unknown) => void;
        rotation: { x: number };
        position: { y: number };
        updateMatrixWorld: (f: boolean) => void;
        matrix: unknown;
      })();
      const tex = createProceduralPanelTexture(pData.type);
      const glass = new Mesh(
        new THREE.BoxGeometry(pW - FRAME_T * 2, PANEL_H, pD - FRAME_T * 2),
        new MeshStandardMaterial({ map: tex, roughness: 0.05, metalness: 0.4, color: 0xffffff })
      ) as ReturnType<typeof Mesh> & { position: { y: number }; castShadow: boolean; receiveShadow: boolean };
      glass.position.y = PANEL_H / 2;
      glass.castShadow = true;
      glass.receiveShadow = true;
      (glass as { renderOrder?: number }).renderOrder = 20;
      moduleGroup.add(glass);
      const frameMat = new MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.3, metalness: 0.9 });
      [
        { w: pW, h: PANEL_H * 1.5, d: FRAME_T, x: 0, z: pD / 2 - FRAME_T / 2 },
        { w: pW, h: PANEL_H * 1.5, d: FRAME_T, x: 0, z: -pD / 2 + FRAME_T / 2 },
        { w: FRAME_T, h: PANEL_H * 1.5, d: pD, x: pW / 2 - FRAME_T / 2, z: 0 },
        { w: FRAME_T, h: PANEL_H * 1.5, d: pD, x: -pW / 2 + FRAME_T / 2, z: 0 },
      ].forEach((f) => {
        const mesh = new Mesh(new THREE.BoxGeometry(f.w, f.h, f.d), frameMat) as ReturnType<typeof Mesh> & {
          position: { set: (x: number, y: number, z: number) => void };
          castShadow: boolean;
          receiveShadow: boolean;
        };
        mesh.position.set(f.x, PANEL_H * 0.75, f.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        moduleGroup.add(mesh);
      });
      const legX = pW / 2 - 0.2;
      [-legX, legX].forEach((xOff) => {
        const rail = new Mesh(new THREE.BoxGeometry(0.04, 0.04, pD), metalMat) as ReturnType<typeof Mesh> & {
          position: { set: (x: number, y: number, z: number) => void };
          castShadow: boolean;
          receiveShadow: boolean;
        };
        rail.position.set(xOff, -0.02, 0);
        rail.castShadow = true;
        rail.receiveShadow = true;
        moduleGroup.add(rail);
      });
      // +tiltRad tilts the panel's front (+Z) edge DOWN so its glass normal points toward +Z.
      // The scene defines +Z = south (yaw 0 = south), so this makes a south-facing preset
      // actually face south; a negative tilt flipped every cardinal 180° (N↔S, E↔W).
      moduleGroup.rotation.x = tiltRad;
      moduleGroup.position.y = mountClearance;
      moduleGroup.updateMatrixWorld(true);

      const structureGroup = new (THREE.Group as new () => { add: (o: unknown) => void })();
      const Vector3 = THREE.Vector3 as new (x?: number, y?: number, z?: number) => {
        x: number;
        y: number;
        z: number;
        clone: () => ReturnType<typeof Vector3>;
        applyMatrix4: (m: unknown) => ReturnType<typeof Vector3>;
      };
      const mountDistZ = (pD / 2) * 0.6;
      const mountPoints = [
        { local: new Vector3(-legX, -0.04, mountDistZ), isFront: true },
        { local: new Vector3(legX, -0.04, mountDistZ), isFront: true },
        { local: new Vector3(-legX, -0.04, -mountDistZ), isFront: false },
        { local: new Vector3(legX, -0.04, -mountDistZ), isFront: false },
      ];
      const Raycaster = THREE.Raycaster as new () => { set: (o: unknown, d: unknown) => void; intersectObjects: (t: unknown[], r: boolean) => { point: { y: number } }[] };
      const legRaycaster = new Raycaster();
      const downVec = new Vector3(0, -1, 0);
      // Legs rest on the building roof OR an obstacle top (when the panel sits on one).
      const roofRayTargets = getAreaTraceTargets();
      const panelYawRad = panelYaw ?? getPanelYawAt(px, pz, pD);
      const cosY = Math.cos(panelYawRad);
      const sinY = Math.sin(panelYawRad);
      const roofPts = getUsableRoofPts();

      mountPoints.forEach((pt, index) => {
        const parentPt = pt.local.clone().applyMatrix4(moduleGroup.matrix);
        const worldX = px + parentPt.x * cosY + parentPt.z * sinY;
        const worldZ = pz + (-parentPt.x * sinY + parentPt.z * cosY);

        if (roofPts && roofPts.length > 2 && !isPointInPolygonXZ(worldX, worldZ, roofPts)) {
          return;
        }

        legRaycaster.set(new Vector3(worldX, roofSurfaceY + 20, worldZ), downVec);
        const hits = legRaycaster.intersectObjects(roofRayTargets, false);
        if (hits.length === 0) return;

        let surfaceY = hits[0].point.y - roofSurfaceY;
        const legH = parentPt.y - surfaceY;
        if (legH > 0) {
          const leg = new Mesh(new THREE.BoxGeometry(0.04, legH, 0.04), metalMat) as ReturnType<typeof Mesh> & {
            position: { set: (x: number, y: number, z: number) => void };
            castShadow: boolean;
            receiveShadow: boolean;
          };
          leg.position.set(parentPt.x, surfaceY + legH / 2, parentPt.z);
          leg.castShadow = true;
          leg.receiveShadow = true;
          structureGroup.add(leg);
          if (!pt.isFront && legH > 0.3) {
            const frontLocal = mountPoints[index - 2].local;
            const frontParent = frontLocal.clone().applyMatrix4(moduleGroup.matrix);
            const frontWorldX = px + frontParent.x * cosY + frontParent.z * sinY;
            const frontWorldZ = pz + (-frontParent.x * sinY + frontParent.z * cosY);
            legRaycaster.set(new Vector3(frontWorldX, roofSurfaceY + 20, frontWorldZ), downVec);
            const fHits = legRaycaster.intersectObjects(roofRayTargets, false);
            if (fHits.length === 0) return;
            let fSurfaceY = fHits[0].point.y - roofSurfaceY;
            const frontBase = new Vector3(frontParent.x, fSurfaceY, frontParent.z);
            const braceVec = new Vector3().subVectors(frontBase, parentPt);
            const braceLen = braceVec.length();
            const brace = new Mesh(new THREE.BoxGeometry(0.02, braceLen, 0.02), metalMat) as ReturnType<typeof Mesh> & {
              position: { copy: (v: unknown) => void; add: (v: unknown) => void };
              quaternion: { setFromUnitVectors: (a: unknown, b: unknown) => void };
              castShadow: boolean;
              receiveShadow: boolean;
            };
            brace.position.copy(parentPt).add(braceVec.clone().multiplyScalar(0.5));
            brace.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), braceVec.clone().normalize());
            brace.castShadow = true;
            brace.receiveShadow = true;
            structureGroup.add(brace);
          }
        }
        const plate = new Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.15), basePlateMat) as ReturnType<typeof Mesh> & {
          position: { set: (x: number, y: number, z: number) => void };
          castShadow: boolean;
          receiveShadow: boolean;
        };
        plate.position.set(parentPt.x, surfaceY + 0.01, parentPt.z);
        plate.castShadow = true;
        plate.receiveShadow = true;
        structureGroup.add(plate);
      });

      parentGroup.add(structureGroup);
      parentGroup.add(moduleGroup);
      parentGroup.rotation.order = 'YXZ';
      parentGroup.rotation.set(0, panelYawRad, 0);
      parentGroup.position.set(px, roofSurfaceY, pz);
      parentGroup.userData = {
        isObject: true,
        type: 'panel',
        wp: pData.wp,
        brand: brandStr,
        orientation,
        tilt,
        hgt: mountClearance,
        roofMountY: roofSurfaceY,
        panelYaw: panelYawRad,
        panelHalfW: pW / 2,
        panelHalfD: pD / 2,
        surfaceId,
        updateProps: (newTilt: number, newHgt: number) => {
          parentGroup.userData.tilt = newTilt;
          parentGroup.userData.hgt = newHgt;
          const currentPx = parentGroup.position.x;
          const currentPz = parentGroup.position.z;
          const currentRoofY = parentGroup.userData.roofMountY as number;
          const currentYaw = parentGroup.userData.panelYaw as number;
          while (parentGroup.children.length > 0) parentGroup.remove(parentGroup.children[0]);
          const newP = createPanel(
            currentPx,
            currentPz,
            brandStr,
            orientation,
            newTilt,
            newHgt,
            currentRoofY,
            currentYaw,
            surfaceId
          );
          (newP as { children: unknown[] }).children.forEach((c) => parentGroup.add(c));
        },
      };
      return parentGroup;
    };

    const createObstacle = (type: string, px: number, pz: number, surfaceY?: number) => {
      const isTree = isTreeObstacleType(type);
      const group = createSiteObstacleGroup(THREE, type, isTree ? { treeHeightM: liveTreeHeightRef.current } : {});
      const mountY = isTree ? 0 : (surfaceY ?? resolveRoofSurfaceY(px, pz));
      group.position.set(px, mountY, pz);
      if (!isTree) {
        group.userData.roofMountY = mountY;
        // Unique id so panels placed on this obstacle's top track its own surface, and apply
        // the chosen placement height so it stands at the size set in the panel.
        group.userData.obstacleId = ++obstacleIdCounter;
        const updateH = group.userData.updateObstacleHeight as ((h: number) => void) | undefined;
        if (typeof updateH === 'function') updateH(liveObstaclePlaceHeightRef.current);
      }
      return group;
    };

    const Vector2 = THREE.Vector2 as new (x?: number, y?: number) => { x: number; y: number };
    const raycaster = new (THREE.Raycaster as new () => {
      set: (o: unknown, c: unknown) => void;
      setFromCamera: (coords: unknown, cam: unknown) => void;
      intersectObjects: (t: unknown[], r: boolean) => { object: unknown; point: { x: number; y: number; z: number } }[];
    })();
    const mouse = new Vector2();
    const snap = (v: number) => Math.round(v / snapVal) * snapVal;

    pickTreeGroundPoint = (): { x: number; z: number } | null => {
      const hits = raycaster.intersectObjects([groundMesh, ...buildingBlockers], true) as {
        distance: number;
        object: unknown;
        point: { x: number; z: number };
      }[];
      if (!hits.length) return null;
      hits.sort((a, b) => a.distance - b.distance);
      if (raycastHitsBuilding(hits[0].object)) return null;
      return { x: hits[0].point.x, z: hits[0].point.z };
    };

    const getPanelDims = (brandStr: string, orientation: PanelOrientation) => {
      const pData = INDIAN_PANELS[brandStr] || INDIAN_PANELS['Waaree 540Wp'];
      const pw = orientation === 'landscape' ? pData.h : pData.w;
      const pd = orientation === 'landscape' ? pData.w : pData.h;
      return { halfW: pw / 2, halfD: pd / 2, pw, pd };
    };

    const getBuildingYaw = () => threeRef.current.buildingYaw ?? 0;

    const getLayoutYaw = () =>
      resolveLayoutGridYaw(threeRef.current.structureType ?? STRUCTURE_TYPES[0], getBuildingYaw());

    const getPanelLayoutSpacing = () => ({
      rowSpacingM: threeRef.current.rowSpacing ?? DEFAULT_ROW_SPACING_M,
      panelGapM: threeRef.current.panelGap ?? PANEL_LAYOUT_GAP_M,
    });

    const getPanelYawAt = (x: number, z: number, panelDepthM: number) =>
      resolvePanelYawAtPosition(
        threeRef.current.structureType ?? STRUCTURE_TYPES[0],
        getBuildingYaw(),
        x,
        z,
        panelDepthM,
        threeRef.current.rowSpacing ?? DEFAULT_ROW_SPACING_M,
        threeRef.current.roofTilt ?? 15
      );

    const reorientPanelsForStructure = () => {
      const brand = threeRef.current.panelBrand ?? panelBrand;
      const orient = threeRef.current.panelOrientation ?? panelOrientation;
      const { pd } = getPanelDims(brand, orient);
      (objectsGroup.children as PanelTransformObj[]).forEach((child) => {
        if (child.userData?.type !== 'panel') return;
        const yaw = getPanelYawAt(child.position.x, child.position.z, pd);
        applyPanelYaw(child, yaw);
      });
    };

    const resolvePanelXZ = (
      hitX: number,
      hitZ: number,
      brandStr: string,
      orientation: PanelOrientation,
      usablePts?: { x: number; y: number }[]
    ): { x: number; z: number; canPlace?: boolean } => {
      const { pw, pd } = getPanelDims(brandStr, orientation);
      const yaw = getLayoutYaw();
      const { rowSpacingM, panelGapM } = getPanelLayoutSpacing();
      const roofTiltDeg = threeRef.current.roofTilt ?? 15;
      if (livePlacementRef.current.panelPlaceMode === 'row') {
        const snapped = snapPanelRowAnchor(
          hitX,
          hitZ,
          yaw,
          pw,
          pd,
          usablePts,
          getPlacedPanelFootprints(),
          roofTiltDeg,
          rowSpacingM,
          panelGapM
        );
        return snapped;
      }

      const panelYaw = getPanelYawAt(hitX, hitZ, pd);
      const slot = snapPanelToNearestValidSlot(
        hitX,
        hitZ,
        yaw,
        pw,
        pd,
        {
          panelYaw,
          usablePts,
          placed: getPlacedPanelFootprints(),
          fitOpts: getPanelFitOpts(brandStr, orientation),
          obstacles: getPlacedObstacles(),
          gapM: panelGapM,
        },
        rowSpacingM,
        roofTiltDeg,
        panelGapM
      );
      return { x: slot.x, z: slot.z, canPlace: slot.valid };
    };

    const getPlacedPanelFootprints = (excludeMesh?: unknown, surfaceId = 'roof'): PlacedPanelFootprint[] => {
      const yawDefault = getLayoutYaw();
      return (objectsGroup.children as {
        userData?: { type?: string; panelHalfW?: number; panelHalfD?: number; panelYaw?: number; surfaceId?: string };
        position: { x: number; z: number };
        rotation?: { y: number };
      }[])
        // Only panels on the same surface collide — roof panels and obstacle-top panels
        // share XZ but live at different heights.
        .filter((c) => c.userData?.type === 'panel' && c !== excludeMesh && (c.userData?.surfaceId ?? 'roof') === surfaceId)
        .map((c) => {
          const halfW = c.userData?.panelHalfW ?? 1;
          const rawHalfD = c.userData?.panelHalfD ?? 1;
          const tiltDeg = (c.userData?.tilt as number | undefined) ?? threeRef.current.roofTilt ?? 15;
          const tiltRad = (tiltDeg * Math.PI) / 180;
          return {
            x: c.position.x,
            z: c.position.z,
            halfW,
            halfD: rawHalfD * Math.cos(tiltRad),
            yaw: c.userData?.panelYaw ?? c.rotation?.y ?? yawDefault,
          };
        });
    };

    const getPanelFitOpts = (brandStr: string, orientation: PanelOrientation) => {
      const { pw, pd } = getPanelDims(brandStr, orientation);
      return {
        panelWidthM: pw,
        panelDepthM: pd,
        tiltDeg: threeRef.current.roofTilt ?? 15,
      };
    };

    const getPlacedObstacles = (): LayoutObstacle[] => {
      const list: LayoutObstacle[] = [];
      (objectsGroup.children as {
        userData?: {
          isObstacle?: boolean;
          isObstacleArea?: boolean;
          type?: string;
          treeHeight?: number;
          obstacleYaw?: number;
          footprint?: { halfW: number; halfD: number; radiusM: number; yaw: number };
          footprintLocal?: { x: number; z: number }[];
        };
        position: { x: number; z: number };
      }[]).forEach((child) => {
        if (!child.userData?.isObstacle) return;
        // Drawn obstacle areas carry their own oriented-box footprint (centroid-local).
        if (child.userData.isObstacleArea && child.userData.footprint) {
          const f = child.userData.footprint;
          const oYaw = Number(child.userData.obstacleYaw ?? f.yaw ?? 0);
          // Exact world footprint polygon so manual snapping avoids only the real shape,
          // matching auto-fill (not the larger world-axis-aligned bounding box).
          const fpLocal = child.userData.footprintLocal;
          const polygon =
            fpLocal && fpLocal.length >= 3
              ? fpLocal.map((pt) => {
                  const w = panelLocalToWorld(pt.x, pt.z, oYaw);
                  return { x: child.position.x + w.x, y: child.position.z + w.z };
                })
              : undefined;
          list.push({
            x: child.position.x,
            z: child.position.z,
            radiusM: f.radiusM,
            halfW: f.halfW,
            halfD: f.halfD,
            yaw: oYaw,
            polygon,
          });
          return;
        }
        const obsType = child.userData.type ?? '';
        list.push(
          toLayoutObstacleFootprint(
            obsType,
            child.position.x,
            child.position.z,
            child.userData.treeHeight,
            Number(child.userData.obstacleYaw ?? 0)
          )
        );
      });
      return list;
    };

    const isPanelSpotValid = (
      px: number,
      pz: number,
      brandStr: string,
      orientation: PanelOrientation,
      usablePts: { x: number; y: number }[] | undefined,
      batchFootprints: PlacedPanelFootprint[] = [],
      excludeMesh?: unknown,
      yawOverride?: number
    ) => {
      const { pw, pd } = getPanelDims(brandStr, orientation);
      const tiltDeg = threeRef.current.roofTilt ?? 15;
      const fitOpts = getPanelFitOpts(brandStr, orientation);
      const { halfW, halfD } = panelFootprintHalfDims(pw, pd, tiltDeg);
      const { panelGapM } = getPanelLayoutSpacing();
      const excluded = excludeMesh as { rotation?: { y: number }; userData?: { panelYaw?: number } } | undefined;
      const yaw =
        yawOverride
        ?? excluded?.userData?.panelYaw
        ?? excluded?.rotation?.y
        ?? getPanelYawAt(px, pz, pd);
      if (usablePts && usablePts.length > 2) {
        if (!panelFitsUsableRoof(px, pz, halfW, halfD, yaw, usablePts, fitOpts)) {
          return false;
        }
      }
      if (panelHitsObstacle(px, pz, halfW, halfD, yaw, getPlacedObstacles())) {
        return false;
      }
      const placed = [...getPlacedPanelFootprints(excludeMesh), ...batchFootprints];
      return !panelOverlapsAny(px, pz, halfW, halfD, yaw, placed, panelGapM);
    };

    const panelPlacementBlocked = (
      px: number,
      pz: number,
      brandStr: string,
      orientation: PanelOrientation,
      excludeMesh?: unknown
    ) => !isPanelSpotValid(px, pz, brandStr, orientation, getUsableRoofPts(), [], excludeMesh);

    const placePanelRowAt = (
      anchorX: number,
      anchorZ: number,
      count: number,
      roofY: number,
      usablePts: { x: number; y: number }[] | undefined
    ) => {
      const brand = threeRef.current.panelBrand!;
      const orient = threeRef.current.panelOrientation!;
      const clearance = threeRef.current.structureHeight ?? DEFAULT_PANEL_MOUNT_CLEARANCE_M;
      const tilt = threeRef.current.roofTilt ?? 15;
      const { pw, pd } = getPanelDims(brand, orient);
      const layoutYaw = getLayoutYaw();
      const panelYaw = getPanelYawAt(anchorX, anchorZ, pd);
      const existing = getPlacedPanelFootprints();
      const obstacles = getPlacedObstacles();
      const { rowSpacingM, panelGapM } = getPanelLayoutSpacing();
      const positions = computeFittedPanelRowPositions(
        anchorX,
        anchorZ,
        count,
        layoutYaw,
        pw,
        pd,
        usablePts,
        existing,
        panelGapM,
        tilt,
        rowSpacingM,
        obstacles
      );
      const fitOpts = { panelWidthM: pw, panelDepthM: pd, tiltDeg: tilt };
      const rowValid =
        positions.length === count &&
        panelRowIsValid(positions, panelYaw, usablePts, existing, panelGapM, fitOpts, obstacles);
      let placed = 0;

      if (rowValid) {
        for (const pos of positions) {
          const obj = createPanel(pos.x, pos.z, brand, orient, tilt, clearance, roofY, panelYaw);
          objectsGroup.add(obj);
          objects.push({ mesh: obj, type: 'panel' });
          placed++;
        }
      }

      setPanelCount(objects.filter((o) => o.type === 'panel').length);
      if (placed === 0) {
        setStatus(`Row of ${count} does not fit here — try fewer modules or another position`);
      } else {
        setStatus(`Row placed — ${placed} modules in line`);
      }
    };

    threeRef.current.syncSelectedProps = (obj) => {
      if (!obj) {
        setSelectedObjProps(null);
        return;
      }
      const ud = obj.userData;
      const objType = String(ud.type ?? '');
      const rotY = Number((obj as { rotation?: { y?: number } }).rotation?.y ?? ud.panelYaw ?? ud.obstacleYaw ?? 0);
      const yawDeg = ((rotY * 180) / Math.PI + 360) % 360;
      const isTree = isTreeObstacleType(objType);
      // Rotation is meaningful for panels and rooftop obstacles (boxes), but not for
      // radially-symmetric trees.
      const showYaw = objType === 'panel' || (Boolean(ud.isObstacle) && !isTree);
      setSelectedObjProps({
        type: objType,
        tilt: Number(ud.tilt ?? 0),
        hgt: Number(
          ud.treeHeight
          ?? ud.hgt
          ?? (isTree ? DEFAULT_TREE_HEIGHT_M : 0)
        ),
        parapet: objType === OBSTACLE_AREA_TYPE ? Number(ud.parapetM ?? 0) : undefined,
        areaM2: objType === OBSTACLE_AREA_TYPE ? Number(ud.areaM2 ?? 0) : undefined,
        yawDeg: showYaw ? Math.round(yawDeg) : undefined,
        ref: obj,
      });
    };

    // ---- Obstacle area: trace a footprint on the roof, then extrude to a height ----
    const LineBasicMaterial = THREE.LineBasicMaterial;
    const areaLineGoodMat = new LineBasicMaterial({ color: layoutTheme.ghostHex, transparent: true, opacity: 0.95, depthTest: false });
    const areaLineBadMat = new LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.95, depthTest: false });
    const areaPreviewGroup = new (THREE.Group as new () => {
      children: { geometry?: { dispose?: () => void }; }[];
      add: (o: unknown) => void;
      remove: (o: unknown) => void;
      userData: Record<string, unknown>;
      renderOrder: number;
    })();
    areaPreviewGroup.userData = { exportSkip: true };
    areaPreviewGroup.renderOrder = 45;
    scene.add(areaPreviewGroup);

    // Reusable pool of camera-facing length labels for the in-progress trace. Pooled
    // (not rebuilt) so dragging the cursor only redraws a canvas, never reallocates.
    const areaLabelGroup = new (THREE.Group as new () => { add: (o: unknown) => void; userData: Record<string, unknown> })();
    areaLabelGroup.userData = { exportSkip: true };
    scene.add(areaLabelGroup);
    type AreaLabel = {
      sprite: { visible: boolean; position: { set: (x: number, y: number, z: number) => void } };
      canvas: HTMLCanvasElement;
      ctx: CanvasRenderingContext2D;
      tex: { needsUpdate: boolean; dispose: () => void };
      text: string;
    };
    const areaLabelPool: AreaLabel[] = [];
    const makeAreaLabel = (): AreaLabel => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d')!;
      const tex = new (THREE.CanvasTexture as new (c: HTMLCanvasElement) => AreaLabel['tex'] & { anisotropy: number })(canvas);
      tex.anisotropy = 4;
      const mat = new (THREE.SpriteMaterial as new (o: object) => unknown)({ map: tex, depthTest: false, depthWrite: false, transparent: true });
      const sprite = new (THREE.Sprite as new (m: unknown) => AreaLabel['sprite'] & { scale: { set: (x: number, y: number, z: number) => void }; renderOrder: number })(mat);
      sprite.scale.set(1.7, 0.64, 1);
      sprite.renderOrder = 52;
      sprite.visible = false;
      areaLabelGroup.add(sprite);
      return { sprite, canvas, ctx, tex, text: '' };
    };
    const formatAreaLen = (m: number) => (m >= 100 ? `${m.toFixed(1)} m` : `${m.toFixed(2)} m`);
    const setAreaLabel = (i: number, text: string, x: number, y: number, z: number) => {
      while (areaLabelPool.length <= i) areaLabelPool.push(makeAreaLabel());
      const entry = areaLabelPool[i];
      const { sprite, ctx, canvas, tex } = entry;
      // Only redraw the canvas/texture when the text actually changed (the live
      // rubber-band segment); stable side labels just re-show without re-uploading.
      if (entry.text !== text) {
        entry.text = text;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = 'rgba(43, 167, 116, 0.95)';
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
        tex.needsUpdate = true;
      }
      sprite.position.set(x, y, z);
      sprite.visible = true;
    };
    const hideAreaLabelsFrom = (i: number) => {
      for (let k = i; k < areaLabelPool.length; k++) areaLabelPool[k].sprite.visible = false;
    };

    const areaDraw = {
      active: false,
      points: [] as { x: number; z: number }[],
      baseY: 0,
      cursor: { x: 0, z: 0, valid: false },
    };
    let obstacleIdCounter = 0;

    const clearAreaPreview = () => {
      areaPreviewGroup.children.slice().forEach((c) => {
        c.geometry?.dispose?.();
        areaPreviewGroup.remove(c);
      });
      hideAreaLabelsFrom(0);
    };

    const addPreviewLine = (pts: { x: number; y: number; z: number }[], bad: boolean) => {
      const Vector3 = THREE.Vector3 as new (x: number, y: number, z: number) => unknown;
      const geo = new (THREE.BufferGeometry as new () => { setFromPoints: (p: unknown[]) => unknown })();
      geo.setFromPoints(pts.map((p) => new Vector3(p.x, p.y, p.z)));
      const line = new (THREE.Line as new (g: unknown, m: unknown) => { renderOrder: number })(
        geo,
        bad ? areaLineBadMat : areaLineGoodMat
      );
      line.renderOrder = 46;
      areaPreviewGroup.add(line);
    };

    const areaRefreshPreview = () => {
      clearAreaPreview();
      if (!areaDraw.active) {
        hideAreaLabelsFrom(0);
        return;
      }
      const y = areaDraw.baseY + 0.06;
      const labelY = areaDraw.baseY + 0.12;
      let li = 0;
      // Outline only — no round corner markers.
      // Closed outline through the placed corners.
      if (areaDraw.points.length >= 2) {
        const ring = areaDraw.points.map((p) => ({ x: p.x, y, z: p.z }));
        if (areaDraw.points.length >= 3) ring.push({ x: areaDraw.points[0].x, y, z: areaDraw.points[0].z });
        addPreviewLine(ring, false);
      }
      // Length label on each already-placed side.
      for (let i = 0; i + 1 < areaDraw.points.length; i++) {
        const a = areaDraw.points[i];
        const b = areaDraw.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        setAreaLabel(li++, formatAreaLen(len), (a.x + b.x) / 2, labelY, (a.z + b.z) / 2);
      }
      // Rubber-band segment from the last corner to the cursor + its live length.
      if (areaDraw.points.length >= 1 && areaDraw.cursor.valid) {
        const last = areaDraw.points[areaDraw.points.length - 1];
        addPreviewLine(
          [
            { x: last.x, y, z: last.z },
            { x: areaDraw.cursor.x, y, z: areaDraw.cursor.z },
          ],
          false
        );
        const len = Math.hypot(areaDraw.cursor.x - last.x, areaDraw.cursor.z - last.z);
        if (len > 1e-3) {
          setAreaLabel(
            li++,
            formatAreaLen(len),
            (last.x + areaDraw.cursor.x) / 2,
            labelY,
            (last.z + areaDraw.cursor.z) / 2
          );
        }
      }
      hideAreaLabelsFrom(li);
    };

    const areaPickRoof = (clientX: number, clientY: number): { x: number; z: number; y: number } | null => {
      const rect = el.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      // Land on the building roof OR the top of an already-placed obstacle (stacking).
      const hits = raycaster.intersectObjects(getAreaTraceTargets(), false);
      if (!hits.length) return null;
      return { x: snap(hits[0].point.x), z: snap(hits[0].point.z), y: hits[0].point.y };
    };

    const areaStart = () => {
      areaDraw.active = true;
      areaDraw.points = [];
      areaDraw.cursor = { x: 0, z: 0, valid: false };
      areaDraw.baseY = resolveRoofSurfaceY(0, 0);
      setAreaPointCount(0);
      clearAreaPreview();
      setStatus('Obstacle area: click roof corners, then double-click (or Finish) to extrude');
    };

    const areaCancel = () => {
      areaDraw.active = false;
      areaDraw.points = [];
      areaDraw.cursor.valid = false;
      clearAreaPreview();
      setAreaPointCount(0);
    };

    const areaUndo = () => {
      if (!areaDraw.active || areaDraw.points.length === 0) return;
      areaDraw.points.pop();
      setAreaPointCount(areaDraw.points.length);
      areaRefreshPreview();
      setStatus(`Obstacle area: ${areaDraw.points.length} corner${areaDraw.points.length === 1 ? '' : 's'}`);
    };

    const areaAddPoint = (clientX: number, clientY: number) => {
      if (!areaDraw.active) areaStart();
      const pick = areaPickRoof(clientX, clientY);
      if (!pick) {
        setStatus('Click on the roof to drop an obstacle corner');
        return;
      }
      const last = areaDraw.points[areaDraw.points.length - 1];
      // Same snapped cell as the previous point (e.g. the 2nd click of a double-click) — skip.
      if (last && Math.abs(last.x - pick.x) < 1e-3 && Math.abs(last.z - pick.z) < 1e-3) return;
      if (areaDraw.points.length === 0) areaDraw.baseY = pick.y;
      areaDraw.points.push({ x: pick.x, z: pick.z });
      areaDraw.cursor = { x: pick.x, z: pick.z, valid: true };
      setAreaPointCount(areaDraw.points.length);
      areaRefreshPreview();
      setStatus(
        areaDraw.points.length < 3
          ? `Obstacle area: ${areaDraw.points.length} corner${areaDraw.points.length === 1 ? '' : 's'} — add at least 3`
          : `Obstacle area: ${areaDraw.points.length} corners — double-click or Finish to extrude`
      );
    };

    const recomputeObstacleStats = () => {
      let count = 0;
      let totalAreaM2 = 0;
      (objectsGroup.children as { userData?: { isObstacleArea?: boolean; areaM2?: number } }[]).forEach((c) => {
        if (c.userData?.isObstacleArea) {
          count += 1;
          totalAreaM2 += Number(c.userData.areaM2 ?? 0);
        }
      });
      setObstacleStats({ count, totalAreaM2 });
    };
    threeRef.current.recomputeObstacleStats = recomputeObstacleStats;
    recomputeObstacleStats(); // reset to 0 for a freshly (re)built scene

    const areaFinish = () => {
      if (!areaDraw.active) return;
      if (areaDraw.points.length < 3) {
        setStatus('Trace at least 3 corners before extruding the obstacle area');
        return;
      }
      const fp = computeObstacleAreaFootprint(areaDraw.points);
      if (fp.areaM2 < MIN_OBSTACLE_AREA_M2) {
        setStatus('Obstacle area too small — trace a larger footprint');
        return;
      }
      // Rest on whatever is under the centroid — the roof, or the top of a stacked obstacle.
      const baseY = resolveAreaBaseY(fp.centerX, fp.centerZ, areaDraw.baseY);
      const group = createObstacleAreaGroup(THREE, {
        pointsXZ: areaDraw.points.slice(),
        heightM: liveObstacleAreaHeightRef.current,
        parapetM: liveObstacleAreaParapetRef.current,
        baseY,
      });
      // Unique id so panels placed on this box only collide with each other.
      group.userData.obstacleId = ++obstacleIdCounter;
      // Remember what this obstacle was drawn on, so drag-move stays within that base
      // (the parent obstacle's top, or the roof when there is none).
      const parent = findObstacleUnderPoint(fp.centerX, fp.centerZ);
      group.userData.parentObstacleId = parent ? parent.userData?.obstacleId : null;
      objectsGroup.add(group);
      objects.push({ mesh: group, type: OBSTACLE_AREA_TYPE });
      recomputeObstacleStats();
      const h = liveObstacleAreaHeightRef.current;
      const par = liveObstacleAreaParapetRef.current;
      setStatus(
        `Obstacle area placed — ${fp.areaM2.toFixed(1)} m² × ${h.toFixed(1)} m high` +
          (par > 0.01 ? ` + ${par.toFixed(1)} m parapet` : '')
      );
      // Reset so the next trace starts fresh while staying in the tool.
      areaDraw.active = true;
      areaDraw.points = [];
      areaDraw.cursor.valid = false;
      clearAreaPreview();
      setAreaPointCount(0);
    };

    threeRef.current.obstacleArea = {
      start: areaStart,
      cancel: areaCancel,
      undo: areaUndo,
      finish: areaFinish,
      addPoint: areaAddPoint,
      isActive: () => areaDraw.active,
    };

    // Single panel on an obstacle top: snap to grid, check it fits the box top and
    // doesn't overlap another panel already on that same box.
    const obstacleTopPanelPlan = (
      obstacle: { userData?: Record<string, unknown>; position: { x: number; y: number; z: number }; rotation?: { y: number } },
      hitX: number,
      hitZ: number
    ) => {
      const topPts = getObstacleTopPolygon(obstacle);
      if (!topPts) return null;
      const brand = threeRef.current.panelBrand!;
      const orient = threeRef.current.panelOrientation!;
      const tiltDeg = threeRef.current.roofTilt ?? 15;
      const { pw, pd } = getPanelDims(brand, orient);
      const { halfW, halfD } = panelFootprintHalfDims(pw, pd, tiltDeg);
      // Match the roof array's direction so a top panel faces the same way.
      const yaw = getLayoutYaw();
      const px = snap(hitX);
      const pz = snap(hitZ);
      const surfaceId = obstacleSurfaceId(obstacle);
      const fits = panelFitsUsableRoof(px, pz, halfW, halfD, yaw, topPts, { panelWidthM: pw, panelDepthM: pd, tiltDeg });
      const overlaps = panelOverlapsAny(px, pz, halfW, halfD, yaw, getPlacedPanelFootprints(undefined, surfaceId));
      return { px, pz, yaw, brand, orient, tiltDeg, pw, pd, surfaceId, topY: getObstacleTopY(obstacle), canPlace: fits && !overlaps };
    };

    const placePanelOnObstacleTop = (
      obstacle: { userData?: Record<string, unknown>; position: { x: number; y: number; z: number }; rotation?: { y: number } },
      hitX: number,
      hitZ: number
    ) => {
      const plan = obstacleTopPanelPlan(obstacle, hitX, hitZ);
      if (!plan) {
        setStatus('Cannot read the obstacle top surface');
        return;
      }
      if (!plan.canPlace) {
        setStatus('Not enough clear space on the obstacle top for this panel');
        return;
      }
      const clearance = threeRef.current.structureHeight ?? DEFAULT_PANEL_MOUNT_CLEARANCE_M;
      const obj = createPanel(plan.px, plan.pz, plan.brand, plan.orient, plan.tiltDeg, clearance, plan.topY, plan.yaw, plan.surfaceId);
      objectsGroup.add(obj);
      objects.push({ mesh: obj, type: 'panel' });
      setPanelCount(objects.filter((o) => o.type === 'panel').length);
      setStatus('Panel placed on obstacle top');
    };

    const handleInteract = (clientX: number, clientY: number) => {
      // Obstacle-area tracing handles its own clicks; a double-click extrudes the trace.
      if (threeRef.current.activeTool === OBSTACLE_AREA_TYPE && threeRef.current.mode === 'place') {
        areaFinish();
        return;
      }
      const rect = el.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      if (threeRef.current.mode === 'select') {
        const objHits = raycaster.intersectObjects(objectsGroup.children, true);
        if (objHits.length > 0) {
          let node = objHits[0].object as { parent?: { userData?: { isObject?: boolean } }; userData?: { isObject?: boolean } };
          while (node.parent && !node.userData?.isObject) node = node.parent as typeof node;
          if (node.userData?.isObject) {
            if (node.userData?.type === 'panel') {
              preparePanelForTransform(node as PanelTransformObj);
            }
            transformControl?.attach(node);
            applySelectTransformMode();
            threeRef.current.syncSelectedProps?.(node);
          }
        } else {
          transformControl?.detach();
          setSelectedObjProps(null);
        }
        return;
      }
      const isTree = (threeRef.current.activeTool ?? '').startsWith('tree');

      if (isTree && threeRef.current.mode === 'place') {
        const pick = pickTreeGroundPoint();
        if (!pick) {
          setStatus('Trees must be placed on open ground — not on the building');
          return;
        }
        const px = snap(pick.x);
        const pz = snap(pick.z);
        const roofMesh = (scene.children as {
          userData?: { isRoof?: boolean; contextPts?: { x: number; y: number }[]; siteBufferM?: number };
        }[]).find((c) => c.userData?.isRoof);
        const contextPts = roofMesh?.userData?.contextPts as { x: number; y: number }[] | undefined;
        const outerPts = getBuildingFootprintPts();
        const siteM = roofMesh?.userData?.siteBufferM ?? DESIGN_SITE_BUFFER_M;
        if (contextPts && contextPts.length > 2 && !isPointInPolygonXZ(px, pz, contextPts)) {
          setStatus(`Outside ${siteM} m site margin — stay inside cyan boundary`);
          return;
        }
        const treeType = threeRef.current.activeTool ?? 'treeNeem';
        if (!isTreeGroundPlacementValid(px, pz, outerPts, contextPts, TREE_BUILDING_CLEARANCE_M)) {
          if (outerPts && outerPts.length > 2 && isPointInPolygonXZ(px, pz, outerPts)) {
            setStatus('Trees must be placed on open ground — not on the building');
          } else {
            setStatus('Tree too close to building — move further from the structure');
          }
          return;
        }
        const obj = createObstacle(treeType, px, pz);
        objectsGroup.add(obj);
        objects.push({ mesh: obj, type: treeType });
        setStatus(`${treeType.toUpperCase()} placed`);
        return;
      }

      const isPanelTool = threeRef.current.activeTool === 'panel';
      // Panels can also land on obstacle tops; other tools stay on the roof.
      // Roof + obstacle tops for both panels and obstacles, so a tank / unit can be dropped
      // on top of another obstacle (e.g. the obstacle-area box) the same way panels can.
      const hits = raycaster.intersectObjects(getAreaTraceTargets(), false);
      // Panel dropped onto an obstacle top → place it there (single panel) and stop.
      if (isPanelTool && threeRef.current.mode === 'place' && hits.length > 0 && livePlacementRef.current.panelPlaceMode !== 'row') {
        const hitObstacle = findObstacleFromHit(hits[0].object);
        if (hitObstacle) {
          placePanelOnObstacleTop(hitObstacle, hits[0].point.x, hits[0].point.z);
          return;
        }
      }
      if (hits.length > 0 && threeRef.current.mode === 'place') {
        const isPanelPlace = threeRef.current.activeTool === 'panel';
        const brand = threeRef.current.panelBrand!;
        const orient = threeRef.current.panelOrientation!;
        const roofMesh = (scene.children as {
          userData?: {
            isRoof?: boolean;
            pts?: { x: number; y: number }[];
            contextPts?: { x: number; y: number }[];
            siteBufferM?: number;
          };
        }[]).find((c) => c.userData?.isRoof);
        const usablePts = roofMesh?.userData?.pts as { x: number; y: number }[] | undefined;
        const snapped = isPanelPlace
          ? resolvePanelXZ(hits[0].point.x, hits[0].point.z, brand, orient, usablePts)
          : { x: snap(hits[0].point.x), z: snap(hits[0].point.z) };
        const px = snapped.x;
        const pz = snapped.z;
        const contextPts = roofMesh?.userData?.contextPts as { x: number; y: number }[] | undefined;
        const siteM = roofMesh?.userData?.siteBufferM ?? DESIGN_SITE_BUFFER_M;
        if (
          contextPts &&
          contextPts.length > 2 &&
          !isPointInPolygonXZ(px, pz, contextPts)
        ) {
          setStatus(`Outside ${siteM} m site margin — stay inside cyan boundary`);
          return;
        }
        if (
          threeRef.current.activeTool === 'panel' &&
          usablePts &&
          usablePts.length > 2 &&
          !isPointInPolygonXZ(px, pz, usablePts)
        ) {
          setStatus('Outside roof boundary — move panel inside traced area');
          return;
        }
        let obj: unknown;
        if (isPanelPlace) {
          const roofY = resolveRoofSurfaceY(px, pz, hits[0].point.y);
          if (livePlacementRef.current.panelPlaceMode === 'row') {
            const rowCount = Math.max(2, Math.min(24, livePlacementRef.current.rowPanelCount));
            placePanelRowAt(px, pz, rowCount, roofY, usablePts);
            return;
          }
          if (snapped.canPlace === false) {
            setStatus('Panel blocked — overlaps obstacle, another module, or roof edge');
            return;
          }
          const clearance = threeRef.current.structureHeight ?? DEFAULT_PANEL_MOUNT_CLEARANCE_M;
          obj = createPanel(
            px,
            pz,
            threeRef.current.panelBrand!,
            threeRef.current.panelOrientation!,
            threeRef.current.roofTilt!,
            clearance,
            roofY
          );
        } else {
          const tool = threeRef.current.activeTool!;
          const parentObstacle = findObstacleFromHit(hits[0].object) as ObstacleGroupLike | null;
          if (parentObstacle && parentObstacle.userData?.obstacleId != null) {
            // Stack the obstacle on top of another obstacle (e.g. a tank on the area box).
            const topPts = getObstacleTopPolygon(parentObstacle);
            if (!obstacleFitsOnPolygon(tool, px, pz, 0, topPts)) {
              setStatus('Place the object fully on the obstacle top');
              return;
            }
            obj = createObstacle(tool, px, pz, getObstacleTopY(parentObstacle));
            (obj as { userData: Record<string, unknown> }).userData.parentObstacleId = parentObstacle.userData.obstacleId;
            setStatus(`${tool.toUpperCase()} placed on obstacle top`);
          } else {
            // Keep the whole obstacle on the roof — don't let it hang over the edge.
            if (!obstacleFitsOnRoof(tool, px, pz, 0)) {
              setStatus('Place the object fully on the roof — it would hang over the edge');
              return;
            }
            // Mount obstacles on the roof surface at their snapped position via a
            // straight-down ray — not the angled click hit, which can land on a side
            // wall of the solid building mass and sink the obstacle into the roof.
            obj = createObstacle(tool, px, pz, resolveRoofSurfaceY(px, pz, hits[0].point.y));
          }
        }
        if (obj) {
          objectsGroup.add(obj);
          objects.push({ mesh: obj, type: threeRef.current.activeTool! });
          if (threeRef.current.activeTool === 'panel') setPanelCount(objects.filter((o) => o.type === 'panel').length);
          setStatus(`${(threeRef.current.activeTool ?? '').toUpperCase()} placed`);
        }
      } else if (hits.length > 0 && threeRef.current.mode === 'erase') {
        const objHits = raycaster.intersectObjects(objectsGroup.children, true);
        if (objHits.length > 0) {
          let node = objHits[0].object as { parent?: { userData?: { isObject?: boolean } }; userData?: { isObject?: boolean } };
          while (node.parent && !node.userData?.isObject) node = node.parent as typeof node;
          if (node.userData?.isObject) {
            transformControl?.detach();
            setSelectedObjProps(null);
            objectsGroup.remove(node);
            const idx = objects.findIndex((o) => o.mesh === node);
            if (idx > -1) objects.splice(idx, 1);
            // Removing an obstacle also clears any panels mounted on its top.
            if ((node as { userData?: { isObstacleArea?: boolean } }).userData?.isObstacleArea) {
              const surfaceId = obstacleSurfaceId(node as { userData?: Record<string, unknown> });
              (objectsGroup.children as { userData?: { type?: string; surfaceId?: string } }[])
                .filter((c) => c.userData?.type === 'panel' && c.userData?.surfaceId === surfaceId)
                .forEach((p) => {
                  objectsGroup.remove(p as unknown as object);
                  const pi = objects.findIndex((o) => o.mesh === p);
                  if (pi > -1) objects.splice(pi, 1);
                });
              recomputeObstacleStats();
            }
            setPanelCount(objects.filter((o) => o.type === 'panel').length);
            setStatus('Item removed');
          }
        }
      }
    };

    const ghostMatOk = new MeshBasicMaterial({
      color: layoutTheme.ghostHex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    type PanelGhostSlot = {
      root: { visible: boolean; position: { set: (x: number, y: number, z: number) => void }; rotation: { y: number } };
      tiltGroup: { rotation: { x: number }; position: { y: number } };
      mesh: { scale: { set: (x: number, y: number, z: number) => void } };
    };

    const makePanelGhostSlot = (): PanelGhostSlot => {
      const root = new (THREE.Group as new () => PanelGhostSlot['root'])();
      const tiltGroup = new (THREE.Group as new () => PanelGhostSlot['tiltGroup'])();
      const mesh = new Mesh(new THREE.BoxGeometry(1, 0.035, 1), ghostMatOk.clone()) as ReturnType<typeof Mesh> & {
        scale: { set: (x: number, y: number, z: number) => void };
      };
      tiltGroup.add(mesh);
      root.add(tiltGroup);
      root.visible = false;
      scene.add(root);
      return { root, tiltGroup, mesh };
    };

    const panelGhost = makePanelGhostSlot();
    const rowGhostSlots: PanelGhostSlot[] = Array.from({ length: 24 }, () => makePanelGhostSlot());

    const hideAllGhosts = () => {
      panelGhost.root.visible = false;
      rowGhostSlots.forEach((slot) => {
        slot.root.visible = false;
      });
      treeGhost.visible = false;
      obstacleGhost.visible = false;
    };

    const treeGhost = new Mesh(new THREE.BoxGeometry(1, 1, 1), ghostMatOk.clone()) as ReturnType<typeof Mesh> & {
      visible: boolean;
      scale: { set: (x: number, y: number, z: number) => void };
      position: { set: (x: number, y: number, z: number) => void };
    };
    treeGhost.visible = false;
    scene.add(treeGhost);

    const obstacleGhost = new Mesh(new THREE.BoxGeometry(1, 1, 1), ghostMatOk.clone()) as ReturnType<typeof Mesh> & {
      visible: boolean;
      scale: { set: (x: number, y: number, z: number) => void };
      position: { set: (x: number, y: number, z: number) => void };
    };
    obstacleGhost.visible = false;
    scene.add(obstacleGhost);

    const previewState = {
      active: false,
      mode: 'none' as 'none' | 'panel' | 'panelRow' | 'tree' | 'obstacle',
      canPlace: true,
      roofY: 0,
      mountClearance: DEFAULT_PANEL_MOUNT_CLEARANCE_M,
      tiltDeg: 15,
      pw: 1,
      pd: 1,
      yaw: 0,
      targetX: 0,
      targetZ: 0,
      currentX: 0,
      currentZ: 0,
      rowCount: 0,
      rowPositions: [] as { x: number; z: number }[],
      rowYaw: 0,
      treeScale: { x: 1, y: 1, z: 1 },
      treeY: 0,
      lastStatusKey: '',
    };

    const applyGhostMaterial = (slot: PanelGhostSlot, ok: boolean) => {
      const mat = slot.mesh.material as { color?: { setHex: (h: number) => void }; opacity?: number };
      if (mat.color) mat.color.setHex(ok ? layoutTheme.ghostHex : 0xef4444);
      if (mat.opacity != null) mat.opacity = ok ? 0.42 : 0.52;
    };

    const updatePreviewGhosts = () => {
      if (!previewState.active) {
        hideAllGhosts();
        return;
      }

      if (previewState.mode === 'tree') {
        hideAllGhosts();
        treeGhost.visible = true;
        treeGhost.scale.set(previewState.treeScale.x, previewState.treeScale.y, previewState.treeScale.z);
        treeGhost.position.set(previewState.currentX, previewState.treeY, previewState.currentZ);
        const mat = treeGhost.material as { color?: { setHex: (h: number) => void } };
        mat.color?.setHex(previewState.canPlace ? layoutTheme.ghostHex : 0xef4444);
        return;
      }

      if (previewState.mode === 'obstacle') {
        hideAllGhosts();
        const tool = threeRef.current.activeTool ?? 'waterTankRound';
        const bounds = getObstaclePreviewBounds(tool, liveTreeHeightRef.current);
        obstacleGhost.visible = true;
        obstacleGhost.scale.set(bounds.w, bounds.h, bounds.d);
        obstacleGhost.position.set(
          previewState.currentX,
          previewState.roofY + bounds.h * 0.5,
          previewState.currentZ
        );
        const mat = obstacleGhost.material as { color?: { setHex: (h: number) => void } };
        mat.color?.setHex(previewState.canPlace ? layoutTheme.ghostHex : 0xef4444);
        return;
      }

      treeGhost.visible = false;
      obstacleGhost.visible = false;
      const tiltRad = (previewState.tiltDeg * Math.PI) / 180;
      const mountY = Math.max(previewState.mountClearance, MIN_PANEL_MOUNT_CLEARANCE_M);

      if (previewState.mode === 'panelRow') {
        panelGhost.root.visible = false;
        rowGhostSlots.forEach((slot, i) => {
          if (i >= previewState.rowCount) {
            slot.root.visible = false;
            return;
          }
          const pos = previewState.rowPositions[i];
          slot.root.visible = true;
          slot.root.position.set(pos.x, previewState.roofY, pos.z);
          slot.root.rotation.y = previewState.rowYaw;
          slot.tiltGroup.rotation.x = tiltRad;
          slot.tiltGroup.position.y = mountY;
          slot.mesh.scale.set(previewState.pw, 1, previewState.pd);
          applyGhostMaterial(slot, previewState.canPlace);
        });
        return;
      }

      rowGhostSlots.forEach((slot) => {
        slot.root.visible = false;
      });

      if (previewState.mode === 'panel') {
        panelGhost.root.visible = true;
        panelGhost.root.position.set(previewState.targetX, previewState.roofY, previewState.targetZ);
        panelGhost.root.rotation.y = previewState.yaw;
        panelGhost.tiltGroup.rotation.x = tiltRad;
        panelGhost.tiltGroup.position.y = mountY;
        panelGhost.mesh.scale.set(previewState.pw, 1, previewState.pd);
        applyGhostMaterial(panelGhost, previewState.canPlace);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (threeRef.current.mode !== 'place') {
        previewState.active = false;
        previewState.mode = 'none';
        return;
      }

      const rect = el.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

      // Obstacle-area tracing: rubber-band preview, no panel/obstacle ghost.
      if (threeRef.current.activeTool === OBSTACLE_AREA_TYPE) {
        previewState.active = false;
        previewState.mode = 'none';
        hideAllGhosts();
        if (areaDraw.active) {
          const hits = raycaster.intersectObjects(getAreaTraceTargets(), false);
          if (hits.length) {
            areaDraw.cursor = { x: snap(hits[0].point.x), z: snap(hits[0].point.z), valid: true };
          } else {
            areaDraw.cursor.valid = false;
          }
          areaRefreshPreview();
        }
        return;
      }

      const isTree = (threeRef.current.activeTool ?? '').startsWith('tree');

      if (isTree) {
        const pick = pickTreeGroundPoint();
        if (!pick) {
          previewState.active = false;
          return;
        }
        const px = snap(pick.x);
        const pz = snap(pick.z);
        const roofMesh = (scene.children as { userData?: { isRoof?: boolean; contextPts?: { x: number; y: number }[] } }[]).find(
          (c) => c.userData?.isRoof
        );
        const contextPts = roofMesh?.userData?.contextPts as { x: number; y: number }[] | undefined;
        const outerPts = getBuildingFootprintPts();
        const treeType = threeRef.current.activeTool ?? 'treeNeem';
        const treeH = liveTreeHeightRef.current;
        const canopyR = treeObstacleRadiusM(treeType, treeH);
        previewState.active = true;
        previewState.mode = 'tree';
        if (previewState.currentX === 0 && previewState.currentZ === 0) {
          previewState.currentX = px;
          previewState.currentZ = pz;
        }
        previewState.targetX = px;
        previewState.targetZ = pz;
        previewState.treeY = treeH * 0.45;
        previewState.treeScale = { x: canopyR * 1.5, y: treeH * 0.9, z: canopyR * 1.5 };
        previewState.canPlace = isTreeGroundPlacementValid(px, pz, outerPts, contextPts, TREE_BUILDING_CLEARANCE_M);
        return;
      }

      const isPanelTool = threeRef.current.activeTool === 'panel';
      // Roof + obstacle tops for both panels and obstacles, so a tank / unit can be dropped
      // on top of another obstacle (e.g. the obstacle-area box) the same way panels can.
      const hits = raycaster.intersectObjects(getAreaTraceTargets(), false);
      if (hits.length === 0) {
        previewState.active = false;
        return;
      }

      // Ghost a single panel on an obstacle top when hovering one.
      if (isPanelTool && livePlacementRef.current.panelPlaceMode !== 'row') {
        const hoverObstacle = findObstacleFromHit(hits[0].object);
        if (hoverObstacle) {
          const plan = obstacleTopPanelPlan(hoverObstacle, hits[0].point.x, hits[0].point.z);
          if (plan) {
            previewState.active = true;
            previewState.mode = 'panel';
            previewState.rowCount = 0;
            previewState.roofY = plan.topY;
            previewState.mountClearance = threeRef.current.structureHeight ?? DEFAULT_PANEL_MOUNT_CLEARANCE_M;
            previewState.tiltDeg = plan.tiltDeg;
            previewState.targetX = plan.px;
            previewState.targetZ = plan.pz;
            previewState.pw = plan.pw;
            previewState.pd = plan.pd;
            previewState.yaw = plan.yaw;
            previewState.canPlace = plan.canPlace;
            const statusKey = plan.canPlace ? 'obstop-ok' : 'obstop-blocked';
            if (statusKey !== previewState.lastStatusKey) {
              previewState.lastStatusKey = statusKey;
              setStatus(plan.canPlace ? 'Panel fits on obstacle top — double-click to place' : 'No clear space on this obstacle top');
            }
            return;
          }
        }
      }

      const hit = hits[0];
      const isPanelPlace = isPanelTool;
      const brand = threeRef.current.panelBrand!;
      const orient = threeRef.current.panelOrientation!;
      const roofMesh = (scene.children as {
        userData?: { isRoof?: boolean; pts?: { x: number; y: number }[] };
      }[]).find((c) => c.userData?.isRoof);
      const usablePts = roofMesh?.userData?.pts as { x: number; y: number }[] | undefined;
      const snapped = isPanelPlace
        ? resolvePanelXZ(hit.point.x, hit.point.z, brand, orient, usablePts)
        : { x: snap(hit.point.x), z: snap(hit.point.z) };
      const px = snapped.x;
      const pz = snapped.z;
      const roofY = isPanelPlace ? resolveRoofSurfaceY(px, pz, hit.point.y) : hit.point.y;
      const mountClearance = threeRef.current.structureHeight ?? DEFAULT_PANEL_MOUNT_CLEARANCE_M;
      const tiltDeg = threeRef.current.roofTilt ?? 15;

      previewState.active = true;
      previewState.roofY = roofY;
      previewState.mountClearance = mountClearance;
      previewState.tiltDeg = tiltDeg;
      previewState.targetX = px;
      previewState.targetZ = pz;

      if (isPanelPlace) {
        const { pw, pd } = getPanelDims(brand, orient);
        const layoutYaw = getLayoutYaw();
        const panelYaw = getPanelYawAt(px, pz, pd);
        const fitOpts = getPanelFitOpts(brand, orient);
        previewState.pw = pw;
        previewState.pd = pd;
        previewState.yaw = panelYaw;

        if (livePlacementRef.current.panelPlaceMode === 'row') {
          const rowCount = Math.max(2, Math.min(24, livePlacementRef.current.rowPanelCount));
          const existing = getPlacedPanelFootprints();
          const obstacles = getPlacedObstacles();
          const { rowSpacingM, panelGapM } = getPanelLayoutSpacing();
          const rowPositions = computeFittedPanelRowPositions(
            px,
            pz,
            rowCount,
            layoutYaw,
            pw,
            pd,
            usablePts,
            existing,
            panelGapM,
            tiltDeg,
            rowSpacingM,
            obstacles
          );
          previewState.mode = 'panelRow';
          previewState.rowCount = rowPositions.length;
          previewState.rowPositions = rowPositions;
          previewState.rowYaw = panelYaw;
          previewState.canPlace =
            rowPositions.length === rowCount &&
            panelRowIsValid(rowPositions, panelYaw, usablePts, existing, panelGapM, fitOpts, obstacles);
        } else {
          previewState.mode = 'panel';
          previewState.rowCount = 0;
          previewState.canPlace =
            snapped.canPlace ?? isPanelSpotValid(px, pz, brand, orient, usablePts);
        }

        const statusKey = previewState.canPlace ? 'panel-ok' : 'panel-blocked';
        if (statusKey !== previewState.lastStatusKey) {
          previewState.lastStatusKey = statusKey;
          setStatus(
            previewState.canPlace
              ? 'Panel placement valid — double-click to place'
              : 'Blocked — overlaps obstacle, another panel, or roof edge'
          );
        }
        return;
      }

      previewState.mode = 'obstacle';
      previewState.rowCount = 0;
      previewState.currentX = px;
      previewState.currentZ = pz;
      // If hovering another obstacle's top, ghost sits on that top and validates against it.
      const overObstacle = findObstacleFromHit(hit.object) as ObstacleGroupLike | null;
      let onTop = false;
      if (overObstacle && overObstacle.userData?.obstacleId != null) {
        const topPts = getObstacleTopPolygon(overObstacle);
        previewState.roofY = getObstacleTopY(overObstacle);
        previewState.canPlace = obstacleFitsOnPolygon(threeRef.current.activeTool!, px, pz, 0, topPts);
        onTop = true;
      } else {
        const insideUsable =
          !usablePts || usablePts.length < 3 || isPointInPolygonXZ(px, pz, usablePts);
        previewState.canPlace = insideUsable;
      }
      const statusKey = previewState.canPlace ? (onTop ? 'obstacle-top-ok' : 'obstacle-ok') : 'obstacle-blocked';
      if (statusKey !== previewState.lastStatusKey) {
        previewState.lastStatusKey = statusKey;
        setStatus(
          previewState.canPlace
            ? onTop
              ? 'On obstacle top — double-click to place'
              : 'Obstacle placement valid — double-click to place'
            : onTop
              ? 'Too big for this obstacle top — move or shrink'
              : 'Outside roof boundary — move obstacle inside traced area'
        );
      }
    };

    const onDblClick = (e: MouseEvent) => handleInteract(e.clientX, e.clientY);

    // Single tap (pointer pressed + released without dragging) drops an obstacle-area
    // corner. We track the down position so an orbit drag is never read as a tap.
    const tapDown = { x: 0, y: 0, active: false };
    const onPointerDown = (e: PointerEvent) => {
      if (threeRef.current.activeTool !== OBSTACLE_AREA_TYPE || threeRef.current.mode !== 'place') {
        tapDown.active = false;
        return;
      }
      tapDown.x = e.clientX;
      tapDown.y = e.clientY;
      tapDown.active = true;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!tapDown.active) return;
      tapDown.active = false;
      if (threeRef.current.activeTool !== OBSTACLE_AREA_TYPE || threeRef.current.mode !== 'place') return;
      if (Math.hypot(e.clientX - tapDown.x, e.clientY - tapDown.y) > 6) return; // orbit drag, not a tap
      areaAddPoint(e.clientX, e.clientY);
    };
    const onAreaKeyDown = (e: KeyboardEvent) => {
      if (threeRef.current.activeTool !== OBSTACLE_AREA_TYPE || !areaDraw.active) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        areaFinish();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        areaCancel();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        areaUndo();
      }
    };

    el.addEventListener('mousemove', onMouseMove);
    el.addEventListener('dblclick', onDblClick);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onAreaKeyDown);

    threeRef.current.autoLayout = () => {
      const roof = (scene.children as {
        userData?: {
          isRoof?: boolean;
          pts?: { x: number; y: number }[];
          buildingYaw?: number;
        };
      }[]).find((c) => c.userData?.isRoof);
      const usablePts = roof?.userData?.pts;
      if (!usablePts || usablePts.length < 3) {
        setStatus('Draw a roof boundary before auto-fill');
        return;
      }

      // Clear ALL panels (roof + obstacle tops) so auto-fill re-packs every surface
      // into one clean, uniform grid from scratch.
      transformControl?.detach();
      setSelectedObjProps(null);
      (objectsGroup.children as { userData?: { type?: string } }[])
        .filter((c) => c.userData?.type === 'panel')
        .forEach((p) => objectsGroup.remove(p as unknown as object));
      for (let i = objects.length - 1; i >= 0; i--) {
        if (objects[i].type === 'panel') objects.splice(i, 1);
      }

      const pData = INDIAN_PANELS[threeRef.current.panelBrand!];
      const isL = threeRef.current.panelOrientation === 'landscape';
      const pw = isL ? pData.h : pData.w;
      const pd = isL ? pData.w : pData.h;
      const buildingYaw = roof?.userData?.buildingYaw ?? threeRef.current.buildingYaw ?? 0;
      const layoutYaw = resolveLayoutGridYaw(
        threeRef.current.structureType ?? STRUCTURE_TYPES[0],
        buildingYaw
      );
      const structureType = threeRef.current.structureType ?? STRUCTURE_TYPES[0];
      const rowSpacingM = threeRef.current.rowSpacing ?? DEFAULT_ROW_SPACING_M;
      const panelGapM = threeRef.current.panelGap ?? PANEL_LAYOUT_GAP_M;
      const roofTiltDeg = threeRef.current.roofTilt ?? 10;
      const brand = threeRef.current.panelBrand!;
      const orient = threeRef.current.panelOrientation!;
      const existingPanels = getPlacedPanelFootprints();

      const obstacles: LayoutObstacle[] = [];
      (objectsGroup.children as {
        userData?: {
          isObstacle?: boolean;
          isObstacleArea?: boolean;
          type?: string;
          treeHeight?: number;
          obstacleYaw?: number;
          footprint?: { halfW: number; halfD: number; radiusM: number; yaw: number };
          footprintLocal?: { x: number; z: number }[];
        };
        position: { x: number; z: number };
      }[]).forEach((c) => {
        if (c.userData?.isObstacle) {
          const obsType = c.userData.type ?? '';
          if (c.userData.isObstacleArea && c.userData.footprint) {
            const f = c.userData.footprint;
            const oYaw = Number(c.userData.obstacleYaw ?? f.yaw ?? 0);
            // Exact world footprint polygon (centroid-local corners rotated by the
            // obstacle yaw, then offset to its position) so panel avoidance matches the
            // real drawn shape instead of its larger world-axis-aligned bounding box.
            const fpLocal = c.userData.footprintLocal;
            const polygon =
              fpLocal && fpLocal.length >= 3
                ? fpLocal.map((pt) => {
                    const w = panelLocalToWorld(pt.x, pt.z, oYaw);
                    return { x: c.position.x + w.x, y: c.position.z + w.z };
                  })
                : undefined;
            obstacles.push({
              x: c.position.x,
              z: c.position.z,
              radiusM: f.radiusM,
              halfW: f.halfW,
              halfD: f.halfD,
              yaw: oYaw,
              polygon,
            });
          } else {
            obstacles.push(
              toLayoutObstacleFootprint(
                obsType,
                c.position.x,
                c.position.z,
                c.userData.treeHeight,
                Number(c.userData.obstacleYaw ?? 0)
              )
            );
          }
          objects.push({ mesh: c, type: obsType });
        }
      });

      const placements = computePanelAutoLayoutPositions({
        usablePts,
        buildingYaw: layoutYaw,
        roofBuildingYaw: buildingYaw,
        structureType,
        panelWidthM: pw,
        panelDepthM: pd,
        rowSpacingM,
        panelGapM,
        roofTiltDeg,
        obstacles,
        existingPanels,
      });

      const roofMountY =
        (roof?.userData as { panelMountY?: number; eavesY?: number } | undefined)?.panelMountY
        ?? (roof?.userData as { eavesY?: number } | undefined)?.eavesY
        ?? buildH;

      const mountClearance = threeRef.current.structureHeight ?? DEFAULT_PANEL_MOUNT_CLEARANCE_M;
      let added = 0;
      for (const { x, z } of placements) {
        const panelYaw = getPanelYawAt(x, z, pd);
        const obj = createPanel(
          x,
          z,
          brand,
          orient,
          roofTiltDeg,
          mountClearance,
          resolveRoofSurfaceY(x, z, roofMountY),
          panelYaw
        );
        objectsGroup.add(obj);
        objects.push({ mesh: obj, type: 'panel' });
        added++;
      }

      // --- Also pack panels onto each obstacle top (its own aligned grid) ---------
      const topGroups = (objectsGroup.children as {
        userData?: { isPanelTop?: boolean; obstacleYaw?: number; footprint?: { halfW: number; halfD: number; radiusM: number; yaw: number }; footprintLocal?: { x: number; z: number }[] };
        position: { x: number; y: number; z: number };
        rotation?: { y: number };
      }[]).filter((c) => c.userData?.isPanelTop);
      let topAdded = 0;
      for (const g of topGroups) {
        const topPts = getObstacleTopPolygon(g);
        if (!topPts || topPts.length < 3) continue;
        const topY = getObstacleTopY(g);
        const surfaceId = obstacleSurfaceId(g);
        // Align the top grid to the SAME building/roof orientation as the roof array,
        // so obstacle-top panels face the same direction (not the box's own axes).
        // Avoid any other obstacle stacked on THIS top.
        const topObstacles: LayoutObstacle[] = topGroups
          .filter((o) => o !== g && Math.abs(Number(o.position.y) - topY) < 0.1 && o.userData?.footprint)
          .map((o) => {
            const f = o.userData!.footprint!;
            const oYaw = Number(o.userData?.obstacleYaw ?? f.yaw ?? 0);
            const fpLocal = o.userData?.footprintLocal;
            const polygon =
              fpLocal && fpLocal.length >= 3
                ? fpLocal.map((pt) => {
                    const w = panelLocalToWorld(pt.x, pt.z, oYaw);
                    return { x: o.position.x + w.x, y: o.position.z + w.z };
                  })
                : undefined;
            return { x: o.position.x, z: o.position.z, radiusM: f.radiusM, halfW: f.halfW, halfD: f.halfD, yaw: oYaw, polygon };
          });
        const topPlacements = computePanelAutoLayoutPositions({
          usablePts: topPts,
          buildingYaw: layoutYaw,
          roofBuildingYaw: buildingYaw,
          structureType,
          panelWidthM: pw,
          panelDepthM: pd,
          rowSpacingM,
          panelGapM,
          roofTiltDeg,
          obstacles: topObstacles,
          existingPanels: [],
        });
        for (const { x, z } of topPlacements) {
          const obj = createPanel(x, z, brand, orient, roofTiltDeg, mountClearance, topY, getPanelYawAt(x, z, pd), surfaceId);
          objectsGroup.add(obj);
          objects.push({ mesh: obj, type: 'panel' });
          topAdded++;
        }
      }

      const totalPanels = objects.filter((o) => o.type === 'panel').length;
      setPanelCount(totalPanels);
      const totalAdded = added + topAdded;
      setStatus(
        totalAdded > 0
          ? `Auto-fill placed ${totalAdded} panel${totalAdded === 1 ? '' : 's'}` +
            (topAdded > 0 ? ` (${added} on roof, ${topAdded} on obstacle tops)` : '') +
            ` — ${totalPanels} total`
          : totalPanels > 0
            ? 'Already full — no empty grid slots remain'
            : 'No panels fit — reduce edge clearance or row spacing'
      );
    };

    const updateSun = (hour: number) => {
      const angle = ((hour - 6) / 12) * Math.PI;
      const r = 80;
      sun.position.set(-Math.cos(angle) * r, Math.sin(angle) * r, -r * 0.4);
      const warmth = hour < 8 || hour > 16 ? 0xffb86c : hour < 9 || hour > 15 ? 0xffd580 : 0xffffff;
      sun.color.setHex(warmth);
      hemi.color.setHex(hour < 8 || hour > 16 ? 0xff9f4a : 0x87ceeb);
      sun.intensity = Math.max(0.1, Math.sin(angle) * 3);
    };
    updateSun(12);

    let raf = 0;
    const PREVIEW_LERP = 0.32;
    let lastCameraNear = camera.near;
    let lastCameraFar = camera.far;
    // Show an obstacle area's per-edge length labels only while it is the selected
    // (transform-attached) object — mirrors the 2D map's edge-distance readout.
    let labeledObstacle: { userData?: { setEdgeLabelsVisible?: (v: boolean) => void; isObstacleArea?: boolean } } | null = null;
    const syncObstacleEdgeLabels = () => {
      const sel = (transformControl?.object ?? null) as typeof labeledObstacle;
      const next = sel?.userData?.isObstacleArea ? sel : null;
      if (next === labeledObstacle) return;
      labeledObstacle?.userData?.setEdgeLabelsVisible?.(false);
      next?.userData?.setEdgeLabelsVisible?.(true);
      labeledObstacle = next;
    };
    const syncCameraDepthRange = () => {
      const dist = camera.position.distanceTo(controls.target);
      const near = Math.max(0.35, dist / 600);
      const far = Math.max(1500, dist * 18);
      if (Math.abs(lastCameraNear - near) > near * 0.06 || Math.abs(lastCameraFar - far) > far * 0.04) {
        camera.near = near;
        camera.far = far;
        camera.updateProjectionMatrix();
        lastCameraNear = near;
        lastCameraFar = far;
      }
    };
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (previewState.active && previewState.mode === 'tree') {
        previewState.currentX += (previewState.targetX - previewState.currentX) * PREVIEW_LERP;
        previewState.currentZ += (previewState.targetZ - previewState.currentZ) * PREVIEW_LERP;
      } else if (previewState.active && previewState.mode === 'obstacle') {
        previewState.currentX += (previewState.targetX - previewState.currentX) * PREVIEW_LERP;
        previewState.currentZ += (previewState.targetZ - previewState.currentZ) * PREVIEW_LERP;
      }
      syncCameraDepthRange();
      updatePreviewGhosts();
      syncObstacleEdgeLabels();
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    threeRef.current = {
      ...threeRef.current,
      renderer,
      scene,
      camera,
      controls,
      transformControl: transformControl ?? undefined,
      selectTransformMode: 'translate' as SelectTransformMode,
      applySelectTransformMode,
      updateSun,
      mode: 'place',
      activeTool: 'panel',
      panelBrand,
      panelOrientation,
      panelPlaceMode,
      rowPanelCount,
      roofTilt,
      structureHeight,
      rowSpacing,
      panelGap,
      structureType,
      reorientPanelsForStructure,
      loadHouseModel,
      setCameraMode: (camMode) => {
        // Frame by the actual building size. Set BOTH the camera position and the
        // OrbitControls target, then controls.update() — otherwise the animate loop's
        // controls.update() re-aims the camera at the stale target and the view is wrong.
        const span = Math.max(bW, bD, 12);
        const topY = roofTopY || buildH || 4;
        if (camMode === 'top') {
          controls.target.set(0, topY, 0);
          camera.position.set(0, topY + span * 1.6, 0.001);
        } else if (camMode === 'elevation') {
          controls.target.set(0, topY * 0.5, 0);
          camera.position.set(0, topY * 0.5 + 1, span * 1.7);
        } else if (camMode === 'drone') {
          controls.target.set(0, topY * 0.5, 0);
          camera.position.set(span * 0.9, topY + span * 0.85, span * 0.9);
        }
        camera.updateProjectionMatrix();
        controls.update();
      },
      exportPNG: async () => {
        setStatus('Capturing render…');
        const hideDuringCapture = [
          ...(transformControl ? [{ object: transformControl as { visible: boolean }, visible: transformControl.visible }] : []),
          { object: panelGhost.root, visible: panelGhost.root.visible },
          ...rowGhostSlots.map((slot) => ({ object: slot.root, visible: slot.root.visible })),
          { object: treeGhost, visible: treeGhost.visible },
          { object: obstacleGhost, visible: obstacleGhost.visible },
          { object: areaPreviewGroup as unknown as { visible: boolean }, visible: (areaPreviewGroup as unknown as { visible: boolean }).visible },
          { object: gridHelper, visible: gridHelper.visible },
          ...exportOverlayHide.map((obj) => ({ object: obj, visible: obj.visible })),
        ];

        let result = await exportScenePNG({
          renderer,
          scene,
          camera,
          hideDuringCapture,
        });

        if (!result.ok) {
          result = await exportScenePNG({
            renderer,
            scene,
            camera,
            hideDuringCapture: [
              ...hideDuringCapture,
              { object: groundMesh, visible: groundMesh.visible },
            ],
          });
        }

        setStatus(result.ok ? `Render saved as ${result.filename}` : result.message);
      },
      exportGLTF: async () => {
        if (!exportBuildingParams && !buildingGroup) {
          setStatus('Trace a roof on the map before exporting.');
          return;
        }
        setStatus('Exporting 3D model…');
        const result = await exportSceneGLB({
          THREE,
          sources: {
            exportBuildingParams,
            buildingGroup: buildingGroup as object,
            roofMesh: fallbackRoofMesh as object,
            objectsGroup,
            groundMesh,
            groundSnapshot: exportGroundSnapshot ?? threeRef.current.exportGroundSnapshot ?? null,
            siteContext: exportSiteContext,
            houseModelGroup,
          },
        });
        setStatus(
          result.ok
            ? `Downloaded ${result.filename} — open in Preview, Blender, or gltf-viewer.donmccurdy.com`
            : result.message
        );
      },
    };

    // Snapshot every placed panel (position + userData) so the host can persist
    // the 3D layout and rebuild it later via createPanel().
    threeRef.current.serializePanels = () =>
      objects
        .filter((o) => o.type === 'panel')
        .map((o) => {
          const m = o.mesh as {
            position: { x: number; z: number };
            userData: Record<string, unknown>;
          };
          const ud = m.userData || {};
          return {
            px: m.position.x,
            pz: m.position.z,
            brand: String(ud.brand ?? threeRef.current.panelBrand ?? 'Waaree 540Wp'),
            orientation: (ud.orientation as PanelOrientation) ?? 'portrait',
            tilt: Number(ud.tilt ?? 0),
            hgt: Number(ud.hgt ?? MIN_PANEL_MOUNT_CLEARANCE_M),
            roofMountY: Number(ud.roofMountY ?? 0),
            panelYaw: Number(ud.panelYaw ?? 0),
            surfaceId: String(ud.surfaceId ?? 'roof'),
          };
        });

    // Rebuild a previously saved layout once, now that the roof/ground exist.
    if (!restoredPanelsRef.current && initialPanelsRef.current?.length) {
      restoredPanelsRef.current = true;
      for (const p of initialPanelsRef.current) {
        try {
          const obj = createPanel(
            p.px, p.pz, p.brand, p.orientation, p.tilt, p.hgt, p.roofMountY, p.panelYaw, p.surfaceId
          );
          objectsGroup.add(obj);
          objects.push({ mesh: obj, type: 'panel' });
        } catch {
          // Skip a panel that fails to rebuild rather than aborting the whole restore.
        }
      }
      setPanelCount(objects.filter((o) => o.type === 'panel').length);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onAreaKeyDown);
      el.removeEventListener('mousemove', onMouseMove);
      el.removeEventListener('dblclick', onDblClick);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointerup', onPointerUp);
      areaLabelPool.forEach((l) => l.tex.dispose());
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
      renderer.dispose();
      setSceneReady(false);
    };
  };

    let sceneCleanup: (() => void) | null = null;
    const tryInit = () => {
      if (disposed || sceneCleanup) return;
      if (el.clientWidth < 10 || el.clientHeight < 10) return;
      sceneCleanup = initScene();
    };

    tryInit();
    resizeObserver = new ResizeObserver(tryInit);
    resizeObserver.observe(el);
    requestAnimationFrame(tryInit);

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      sceneCleanup?.();
      setSceneReady(false);
    };
  }, [libReady, polygon, contextPolygon, mapAsGround]);

  useEffect(() => {
    if (!sceneReady) return;
    if (!houseModelUrl) return;
    threeRef.current?.loadHouseModel?.(houseModelUrl);
  }, [sceneReady, houseModelUrl]);

  useEffect(() => {
    if (threeRef.current) threeRef.current.selectTransformMode = selectTransformMode;
    threeRef.current?.applySelectTransformMode?.();
  }, [selectTransformMode, sceneReady]);

  useEffect(() => {
    if (threeRef.current) threeRef.current.mode = mode;
    if (threeRef.current?.transformControl && mode !== 'select') {
      threeRef.current.transformControl.detach();
      setSelectedObjProps(null);
    }
    if (mode !== 'place') {
      threeRef.current?.obstacleArea?.cancel?.();
      setAreaPointCount(0);
    }
  }, [mode]);

  useEffect(() => {
    if (!threeRef.current) return;
    threeRef.current.activeTool = activeTool;
    if (activeTool === OBSTACLE_AREA_TYPE) {
      threeRef.current.obstacleArea?.start?.();
    } else {
      threeRef.current.obstacleArea?.cancel?.();
      setAreaPointCount(0);
    }
  }, [activeTool, sceneReady]);
  useEffect(() => { if (threeRef.current) threeRef.current.panelBrand = panelBrand; }, [panelBrand]);
  useEffect(() => { if (threeRef.current) threeRef.current.panelOrientation = panelOrientation; }, [panelOrientation]);
  useEffect(() => { if (threeRef.current) threeRef.current.panelPlaceMode = panelPlaceMode; }, [panelPlaceMode]);
  useEffect(() => { if (threeRef.current) threeRef.current.rowPanelCount = rowPanelCount; }, [rowPanelCount]);
  useEffect(() => { if (threeRef.current) threeRef.current.roofTilt = roofTilt; }, [roofTilt]);
  useEffect(() => { if (threeRef.current) threeRef.current.structureHeight = structureHeight; }, [structureHeight]);
  useEffect(() => {
    const pg = threeRef.current?.parapetGroup as { scale?: { y: number }; visible?: boolean } | undefined;
    if (pg?.scale) {
      pg.scale.y = Math.max(0.0001, parapetHeight);
      pg.visible = parapetHeight > 0.01;
    }
  }, [parapetHeight, sceneReady]);
  useEffect(() => { if (threeRef.current) threeRef.current.rowSpacing = rowSpacing; }, [rowSpacing]);
  useEffect(() => { if (threeRef.current) threeRef.current.panelGap = panelGap; }, [panelGap]);
  // When a rooftop-obstacle tool is picked, default its placement height to the model's natural
  // height so each one starts proportioned right (the user can then adjust the slider).
  useEffect(() => {
    const isRooftopObstacle =
      OBSTACLE_TYPES.some((o) => o.id === activeTool) && !activeTool.startsWith('tree');
    if (isRooftopObstacle) setObstaclePlaceHeight(Number(getObstaclePreviewBounds(activeTool).h.toFixed(1)));
  }, [activeTool]);
  useEffect(() => {
    if (structureType === 'East-West Structure' || !(STRUCTURE_TYPES as readonly string[]).includes(structureType)) {
      setStructureType('East Facing Structure');
    }
  }, []);
  useEffect(() => {
    if (threeRef.current) threeRef.current.structureType = structureType;
    const preset = getStructureLayoutPreset(structureType);
    setRoofTilt(preset.defaultTiltDeg);
    setRowSpacing(preset.defaultRowSpacingM);
    setStructureHeight(preset.defaultMountClearanceM);
    if (sceneReady) {
      threeRef.current?.reorientPanelsForStructure?.();
      setStatus(`Structure: ${structureType}`);
    }
  }, [structureType, sceneReady]);
  useEffect(() => { if (threeRef.current?.updateSun) threeRef.current.updateSun(sunHour); }, [sunHour]);

  const handlePropChange = useCallback((prop: 'tilt' | 'hgt', val: string) => {
    if (!selectedObjProps?.ref) return;
    const v = parseFloat(val);
    setSelectedObjProps((p) => (p ? { ...p, [prop]: v } : p));
    const ud = selectedObjProps.ref.userData as { updateProps?: (t: number, h: number) => void; tilt?: number; hgt?: number };
    if (ud.updateProps) {
      ud.updateProps(prop === 'tilt' ? v : Number(ud.tilt ?? selectedObjProps.tilt), prop === 'hgt' ? v : Number(ud.hgt ?? selectedObjProps.hgt));
      emitPanels(); // tilt/height edits change the saved layout too
    }
  }, [selectedObjProps, emitPanels]);

  const handleObstacleParapetChange = useCallback((val: string) => {
    if (!selectedObjProps?.ref) return;
    const v = parseFloat(val);
    if (!Number.isFinite(v)) return;
    setSelectedObjProps((p) => (p ? { ...p, parapet: v } : p));
    const ud = selectedObjProps.ref.userData as { setParapet?: (p: number) => void };
    ud.setParapet?.(v);
  }, [selectedObjProps]);

  const currentBrand = INDIAN_PANELS[panelBrand] || INDIAN_PANELS['Waaree 540Wp'];
  const kW = +(panelCount * (currentBrand.wp / 1000)).toFixed(2);
  const simulatedShadingLoss = sunHour < 9 || sunHour > 15 ? 10 : 2;

  // Surface placed-panel results to a host (dashboard) so the layout can be persisted.
  useEffect(() => {
    onPanelCountChange?.(panelCount, kW);
    // Panel count changing means panels were added/removed/auto-laid-out — re-emit
    // the serialized layout so the host always has the current set to save.
    emitPanels();
  }, [panelCount, kW, onPanelCountChange, emitPanels]);
  const efficiency = 1 - simulatedShadingLoss / 100;
  const kWh = Math.round(kW * 4 * 365 * efficiency);

  // Sun position for the compass widget (N-hemisphere model): sunrise E (06:00),
  // noon due S, sunset W (18:00); altitude peaks ~83° at solar noon.
  const sunDayFrac = (sunHour - 6) / 12;
  const sunAzimuthDeg = (90 + sunDayFrac * 180 + 360) % 360;
  const sunAltitudeDeg = Math.max(0, Math.round(Math.sin(sunDayFrac * Math.PI) * 83));
  const SUN_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const sunCardinal = SUN_DIRS[Math.round(sunAzimuthDeg / 45) % 8];

  const accent = layoutTheme.accent;

  return (
    <div
      style={{
        background: layoutTheme.darkBg,
        height: embedded ? '100%' : '100dvh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--font-sans), ui-sans-serif, sans-serif',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: embedded ? '6px 10px' : '10px 16px',
          borderBottom: `1px solid ${layoutTheme.borderSubtle}`,
          background: '#ffffff',
          backdropFilter: 'blur(10px)',
          zIndex: 10,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" onClick={onClose} style={{ ...btnStyle(false), padding: '6px 10px' }}>
            <ChevronLeft size={14} color="#374151" />
            <span style={{ color: '#1f2937' }}>{embedded ? 'Close 3D' : 'Exit Editor'}</span>
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: embedded ? 24 : 28,
                height: embedded ? 24 : 28,
                background: `linear-gradient(135deg, ${layoutTheme.accent}, ${layoutTheme.accentSecondary})`,
                borderRadius: 6,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Layers size={14} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: embedded ? 11 : 12, fontWeight: 700, color: '#0f172a', letterSpacing: 0.5 }}>
                {embedded ? '3D panel layout' : 'Staredge 3D Designer'}
              </div>
              {!embedded && (
                <div style={{ fontSize: 10, color: layoutTheme.textDim, letterSpacing: 0.3 }}>Layout &amp; shadow engine</div>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { label: 'Place', icon: TOOL_ICONS.Grid, key: 'place' as const },
              { label: 'Select', icon: TOOL_ICONS.Cursor, key: 'select' as const },
              { label: 'Orbit', icon: TOOL_ICONS.Rotate, key: 'orbit' as const },
              { label: 'Erase', icon: TOOL_ICONS.Trash, key: 'erase' as const },
            ] as const
          ).map(({ label, icon, key }) => (
            <button key={key} type="button" style={btnStyle(mode === key)} onClick={() => setMode(key)}>
              <Ico d={icon} size={13} color={mode === key ? accent : layoutTheme.textMuted} />
              {label}
            </button>
          ))}
          {mode === 'select' && (
            <>
              <div style={{ width: 1, background: layoutTheme.borderLight, margin: '0 4px' }} />
              <button
                type="button"
                style={btnStyle(selectTransformMode === 'translate')}
                onClick={() => setSelectTransformMode('translate')}
                title="Move selected panel or object"
              >
                <Move size={13} /> Move
              </button>
              <button
                type="button"
                style={btnStyle(selectTransformMode === 'rotate')}
                onClick={() => setSelectTransformMode('rotate')}
                title="Rotate selected panel or site obstacle (Y axis)"
              >
                <RotateCw size={13} /> Rotate
              </button>
            </>
          )}
          <div style={{ width: 1, background: layoutTheme.borderLight, margin: '0 4px' }} />
          <button
            type="button"
            style={btnStyle(false)}
            disabled={!sceneReady}
            onClick={() => {
              void threeRef.current?.exportPNG?.();
            }}
          >
            <Camera size={13} /> Render
          </button>
          <button
            type="button"
            style={btnStyle(false)}
            disabled={!sceneReady}
            onClick={() => {
              void threeRef.current?.exportGLTF?.();
            }}
          >
            <Download size={13} /> Export 3D
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
          <div
            ref={mountRef}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              cursor: mode === 'place' ? 'crosshair' : mode === 'erase' ? 'not-allowed' : 'default',
            }}
          />
          {(!libReady || !sceneReady) && !libError && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                background: layoutTheme.darkBg,
                zIndex: 5,
              }}
            >
              <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-white/10 border-t-[#22b85a]" />
              <span style={{ fontSize: 12, color: '#9ca3af', fontWeight: 600 }}>
                {libReady ? 'Initializing 3D scene…' : 'Loading 3D engine…'}
              </span>
            </div>
          )}
          {libError && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                background: layoutTheme.darkBg,
                padding: 24,
                zIndex: 5,
                textAlign: 'center',
              }}
            >
              <p style={{ color: '#f87171', fontSize: 14, fontWeight: 600 }}>Could not load 3D engine</p>
              <p style={{ color: '#9ca3af', fontSize: 12 }}>{libError}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{ ...btnStyle(true), marginTop: 8 }}
              >
                Retry
              </button>
            </div>
          )}
          <div
            style={{
              position: 'absolute',
              top: 16,
              left: 16,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
              pointerEvents: 'none',
            }}
          >
            {/* Compass dial — cardinals + sun marker rotate with the camera heading */}
            <div style={{ position: 'relative', width: 104, height: 104 }}>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  background: 'rgba(10,12,18,0.72)',
                  backdropFilter: 'blur(4px)',
                  border: `1px solid ${'rgba(255,255,255,0.1)'}`,
                  boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transform: `rotate(${-compassAngle}deg)`,
                  transition: 'transform 0.1s',
                }}
              >
                {([['N', 0, '#ef4444'], ['E', 90, '#cbd5e1'], ['S', 180, '#cbd5e1'], ['W', 270, '#cbd5e1']] as [string, number, string][]).map(
                  ([label, ang, col]) => (
                    <div
                      key={label}
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        transform: `translate(-50%,-50%) rotate(${ang}deg) translateY(-44px) rotate(${compassAngle - ang}deg)`,
                        fontSize: 10,
                        fontWeight: 700,
                        color: col,
                      }}
                    >
                      {label}
                    </div>
                  )
                )}
                {/* North needle */}
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 9,
                    transform: 'translateX(-50%)',
                    width: 0,
                    height: 0,
                    borderLeft: '5px solid transparent',
                    borderRight: '5px solid transparent',
                    borderBottom: '13px solid #ef4444',
                  }}
                />
                {/* Sun marker at its azimuth */}
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: `translate(-50%,-50%) rotate(${sunAzimuthDeg}deg) translateY(-30px)`,
                  }}
                >
                  <div
                    style={{
                      width: 15,
                      height: 15,
                      borderRadius: '50%',
                      background: '#fbbf24',
                      boxShadow: '0 0 10px 3px rgba(251,191,36,0.55)',
                    }}
                  />
                </div>
              </div>
              {/* Fixed center dot */}
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%,-50%)',
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#e2e8f0',
                }}
              />
            </div>
            {/* Sun azimuth + altitude readout */}
            <div
              style={{
                background: 'rgba(10,12,18,0.82)',
                borderRadius: 8,
                padding: '6px 12px',
                textAlign: 'center',
                border: `1px solid ${'rgba(255,255,255,0.1)'}`,
                minWidth: 72,
              }}
            >
              <div style={{ color: '#fbbf24', fontWeight: 700, fontSize: 15, lineHeight: 1.1 }}>
                {Math.round(sunAzimuthDeg)}° {sunCardinal}
              </div>
              <div style={{ color: '#9ca3af', fontSize: 11, marginTop: 2 }}>
                Alt: {sunAltitudeDeg}°
              </div>
            </div>
          </div>
          <div
            style={{
              position: 'absolute',
              top: 120,
              left: 16,
              background: 'rgba(0,0,0,0.6)',
              backdropFilter: 'blur(4px)',
              border: `1px solid ${'rgba(255,255,255,0.1)'}`,
              borderRadius: 8,
              padding: 10,
              fontSize: 11,
              color: '#d1d5db',
            }}
          >
            <div style={{ color: accent, fontWeight: 'bold', marginBottom: 4, borderBottom: `1px solid ${'rgba(255,255,255,0.1)'}`, paddingBottom: 4 }}>SITE DIMENSIONS</div>
            <div>Roof area: {roofMetrics.area} m²</div>
            <div>Width: {roofMetrics.w} m</div>
            <div>Length: {roofMetrics.d} m</div>
            <div style={{ marginTop: 8, paddingTop: 6, borderTop: `1px solid ${'rgba(255,255,255,0.1)'}`, fontSize: 10, color: '#9ca3af' }}>
              <span style={{ color: '#f87171' }}>N</span> · <span style={{ color: '#22b85a' }}>S</span> · E · W on roof
            </div>
          </div>
          <div style={{ position: 'absolute', top: 16, right: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(['top', 'elevation', 'drone'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => threeRef.current?.setCameraMode?.(v)}
                style={{
                  background: 'rgba(0,0,0,0.6)',
                  border: `1px solid ${'rgba(255,255,255,0.1)'}`,
                  color: '#fff',
                  fontSize: 10,
                  padding: '6px 12px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {v} view
              </button>
            ))}
          </div>
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(0,0,0,0.6)',
              backdropFilter: 'blur(8px)',
              border: `1px solid ${'rgba(255,255,255,0.1)'}`,
              borderRadius: 20,
              padding: '5px 16px',
              fontSize: 11,
              color: '#d1d5db',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Target size={11} color={accent} />
            {status}
          </div>
        </div>

        <div
          style={{
            width: 320,
            borderLeft: `1px solid ${layoutTheme.borderSubtle}`,
            display: 'flex',
            flexDirection: 'column',
            background: '#ffffff',
            overflowY: 'auto',
          }}
        >
          {selectedObjProps && (
            <div style={{ padding: '14px 16px', background: layoutTheme.accentMuted, borderBottom: `1px solid ${layoutTheme.accentBorder}` }}>
              <div style={{ fontSize: 11, color: accent, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Edit3 size={14} /> Live object editor
              </div>
              {selectedObjProps.type === 'panel' && (
                <>
                  {selectedObjProps.yawDeg != null && (
                    <div style={{ marginBottom: 12, fontSize: 10, color: layoutTheme.textBody, display: 'flex', justifyContent: 'space-between' }}>
                      <span>Panel rotation</span>
                      <span>{selectedObjProps.yawDeg}°</span>
                    </div>
                  )}
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, marginBottom: 4 }}>
                      <span>Module tilt</span>
                      <span>{selectedObjProps.tilt}°</span>
                    </div>
                    <input type="range" min={0} max={45} step={1} value={selectedObjProps.tilt} onChange={(e) => handlePropChange('tilt', e.target.value)} style={{ width: '100%', accentColor: accent }} />
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, marginBottom: 4 }}>
                      <span>Height above roof</span>
                      <span>{selectedObjProps.hgt}m</span>
                    </div>
                    <input type="range" min={MIN_PANEL_MOUNT_CLEARANCE_M} max={3} step={0.1} value={selectedObjProps.hgt} onChange={(e) => handlePropChange('hgt', e.target.value)} style={{ width: '100%', accentColor: accent }} />
                  </div>
                </>
              )}
              {selectedObjProps.type.startsWith('tree') && (
                <div style={{ marginBottom: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, marginBottom: 4 }}>
                    <span>Tree height</span>
                    <span>{selectedObjProps.hgt.toFixed(1)} m</span>
                  </div>
                  <input
                    type="range"
                    min={MIN_TREE_HEIGHT_M}
                    max={MAX_TREE_HEIGHT_M}
                    step={0.5}
                    value={selectedObjProps.hgt}
                    onChange={(e) => handlePropChange('hgt', e.target.value)}
                    style={{ width: '100%', accentColor: accent }}
                  />
                  <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 6, lineHeight: 1.4 }}>
                    Scales trunk and canopy — taller trees cast a larger shadow zone.
                  </p>
                </div>
              )}
              {OBSTACLE_TYPES.some((o) => o.id === selectedObjProps.type) &&
                !selectedObjProps.type.startsWith('tree') && (
                <div style={{ marginBottom: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, marginBottom: 4 }}>
                    <span>Obstacle height</span>
                    <span>{selectedObjProps.hgt.toFixed(1)} m</span>
                  </div>
                  <input
                    type="range"
                    min={MIN_OBSTACLE_HEIGHT_M}
                    max={MAX_OBSTACLE_HEIGHT_M}
                    step={0.1}
                    value={selectedObjProps.hgt}
                    onChange={(e) => handlePropChange('hgt', e.target.value)}
                    style={{ width: '100%', accentColor: accent }}
                  />
                  <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 6, lineHeight: 1.4 }}>
                    Sets how tall this obstacle stands on the roof. Footprint stays the same.
                  </p>
                </div>
              )}
              {selectedObjProps.type === OBSTACLE_AREA_TYPE && (
                <div style={{ marginBottom: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f1f5f9', borderRadius: 6, padding: '6px 8px', marginBottom: 10 }}>
                    <span style={{ fontSize: 10, color: layoutTheme.textDim, textTransform: 'uppercase' }}>Footprint area</span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: accent }}>{(selectedObjProps.areaM2 ?? 0).toFixed(1)} <span style={{ fontSize: 9, color: layoutTheme.textDim }}>m²</span></span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, marginBottom: 4 }}>
                    <span>Obstacle height</span>
                    <span>{selectedObjProps.hgt.toFixed(1)} m</span>
                  </div>
                  <input
                    type="range"
                    min={MIN_OBSTACLE_AREA_HEIGHT_M}
                    max={MAX_OBSTACLE_AREA_HEIGHT_M}
                    step={0.1}
                    value={selectedObjProps.hgt}
                    onChange={(e) => handlePropChange('hgt', e.target.value)}
                    style={{ width: '100%', accentColor: accent }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, margin: '12px 0 4px' }}>
                    <span>Parapet height</span>
                    <span>{(selectedObjProps.parapet ?? 0).toFixed(1)} m</span>
                  </div>
                  <input
                    type="range"
                    min={MIN_OBSTACLE_AREA_PARAPET_M}
                    max={MAX_OBSTACLE_AREA_PARAPET_M}
                    step={0.05}
                    value={selectedObjProps.parapet ?? 0}
                    onChange={(e) => handleObstacleParapetChange(e.target.value)}
                    style={{ width: '100%', accentColor: accent }}
                  />
                  <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 6, lineHeight: 1.4 }}>
                    Re-extrudes the white box and the parapet rim around its top.
                  </p>
                </div>
              )}
              {selectedObjProps.type !== 'panel' && selectedObjProps.yawDeg != null && (
                <div style={{ marginTop: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody }}>
                    <span>Rotation</span>
                    <span>{selectedObjProps.yawDeg}°</span>
                  </div>
                  <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 6, lineHeight: 1.4 }}>
                    Pick the <b>Rotate</b> tool, then drag the ring to turn this obstacle.
                  </p>
                </div>
              )}
            </div>
          )}

          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${layoutTheme.borderSubtle}` }}>
            <button
              type="button"
              onClick={() => threeRef.current?.autoLayout?.()}
              style={{
                width: '100%',
                background: `linear-gradient(135deg, ${layoutTheme.accent}, ${layoutTheme.accentSecondary})`,
                color: '#fff',
                padding: 10,
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 'bold',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 8,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <Grid3X3 size={16} /> Auto-fill roof layout
            </button>
          </div>

          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${layoutTheme.borderSubtle}` }}>
            <div style={{ fontSize: 11, color: layoutTheme.textMuted, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10 }}>Module database</div>
            <div style={{ marginBottom: 8 }}>
              <StudioSelect
                ariaLabel="Module brand"
                value={panelBrand}
                onChange={(v) => { setPanelBrand(v); setActiveTool('panel'); }}
                options={Object.keys(INDIAN_PANELS).map((brand) => ({ value: brand, label: brand }))}
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={() => setPanelOrientation('portrait')} style={{ ...btnStyle(panelOrientation === 'portrait'), flex: 1, justifyContent: 'center' }}>Portrait</button>
              <button type="button" onClick={() => setPanelOrientation('landscape')} style={{ ...btnStyle(panelOrientation === 'landscape'), flex: 1, justifyContent: 'center' }}>Landscape</button>
            </div>
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 10, color: layoutTheme.textBody, marginBottom: 6 }}>Placement mode</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => { setPanelPlaceMode('single'); setActiveTool('panel'); setMode('place'); }}
                  style={{ ...btnStyle(panelPlaceMode === 'single'), flex: 1, justifyContent: 'center' }}
                >
                  Single
                </button>
                <button
                  type="button"
                  onClick={() => { setPanelPlaceMode('row'); setActiveTool('panel'); setMode('place'); }}
                  style={{ ...btnStyle(panelPlaceMode === 'row'), flex: 1, justifyContent: 'center' }}
                >
                  <Rows3 size={14} /> Row
                </button>
              </div>
              {panelPlaceMode === 'row' && (
                <div style={{ marginTop: 10 }}>
                  <label style={{ fontSize: 10, color: layoutTheme.textBody, display: 'block', marginBottom: 4 }}>
                    Modules per row: {rowPanelCount}
                  </label>
                  <input
                    type="range"
                    min={2}
                    max={24}
                    step={1}
                    value={rowPanelCount}
                    onChange={(e) => setRowPanelCount(parseInt(e.target.value, 10))}
                    style={{ width: '100%', accentColor: accent }}
                  />
                  <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 6, lineHeight: 1.4 }}>
                    Double-click roof — places a centered line along the roof edge (E–W axis).
                  </p>
                </div>
              )}
            </div>
          </div>

          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${layoutTheme.borderSubtle}` }}>
            <div style={{ fontSize: 11, color: layoutTheme.textMuted, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10 }}>Structure</div>
            <div style={{ marginBottom: 8 }}>
              <StudioSelect
                ariaLabel="Structure type"
                value={structureType}
                onChange={(v) => setStructureType(v)}
                options={STRUCTURE_TYPES.map((type) => ({ value: type, label: type }))}
              />
            </div>
            <p style={{ fontSize: 10, color: layoutTheme.textDim, marginBottom: 12, lineHeight: 1.4 }}>
              Choose one facing: North, South, East, or West — all modules use the same direction (no mixed rows). Standard / elevated follow roof edges.
            </p>
            <label style={{ fontSize: 10, color: layoutTheme.textBody, display: 'block', marginBottom: 4 }}>Height above roof deck: {structureHeight.toFixed(2)} m</label>
            <input type="range" min={MIN_PANEL_MOUNT_CLEARANCE_M} max={3} step={0.05} value={structureHeight} onChange={(e) => setStructureHeight(+e.target.value)} style={{ width: '100%', accentColor: accent }} />
            <label style={{ fontSize: 10, color: layoutTheme.textBody, display: 'block', margin: '12px 0 4px' }}>Module tilt: {roofTilt}°</label>
            <input type="range" min={0} max={45} step={1} value={roofTilt} onChange={(e) => setRoofTilt(+e.target.value)} style={{ width: '100%', accentColor: layoutTheme.accentSecondary }} />
            <label style={{ fontSize: 10, color: layoutTheme.textBody, display: 'block', margin: '12px 0 4px' }}>
              Parapet height: {parapetHeight === 0 ? 'None' : `${parapetHeight.toFixed(2)} m`}
            </label>
            <input type="range" min={0} max={2} step={0.05} value={parapetHeight} onChange={(e) => setParapetHeight(+e.target.value)} style={{ width: '100%', accentColor: accent }} />
            <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 6, lineHeight: 1.4 }}>
              Low wall around the roof edge. Set to 0 for an open terrace.
            </p>
            <label style={{ fontSize: 10, color: layoutTheme.textBody, display: 'block', margin: '12px 0 4px' }}>
              Row spacing (clearance between rows): {rowSpacing.toFixed(2)} m
            </label>
            <input
              type="range"
              min={MIN_ROW_SPACING_M}
              max={MAX_ROW_SPACING_M}
              step={0.05}
              value={rowSpacing}
              onChange={(e) => setRowSpacing(+e.target.value)}
              style={{ width: '100%', accentColor: accent }}
            />
            <label style={{ fontSize: 10, color: layoutTheme.textBody, display: 'block', margin: '12px 0 4px' }}>
              Panel gap (clearance in same row): {panelGap.toFixed(2)} m
            </label>
            <input
              type="range"
              min={MIN_PANEL_LAYOUT_GAP_M}
              max={MAX_PANEL_LAYOUT_GAP_M}
              step={0.01}
              value={panelGap}
              onChange={(e) => setPanelGap(+e.target.value)}
              style={{ width: '100%', accentColor: accent }}
            />
            <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 8, lineHeight: 1.4 }}>
              Row spacing is the open gap behind each tilted row. Panel gap is the space between modules side-by-side. Both apply to manual place, row mode, and auto-fill.
            </p>
          </div>

          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${layoutTheme.borderSubtle}` }}>
            <div style={{ fontSize: 11, color: layoutTheme.textMuted, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10 }}>Site obstacles</div>
            <StudioSelect
              ariaLabel="Placement tool"
              value={activeTool}
              onChange={(v) => { setActiveTool(v); setMode('place'); }}
              options={[
                { value: 'panel', label: '— Place solar panel —' },
                ...OBSTACLE_TYPES.map((obs) => ({ value: obs.id, label: obs.name })),
                { value: OBSTACLE_AREA_TYPE, label: 'Obstacle Area (trace + height)' },
              ]}
            />
            {activeTool.startsWith('tree') && (
              <div style={{ marginTop: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, marginBottom: 4 }}>
                  <span>Tree height (new placements)</span>
                  <span>{treePlaceHeight.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min={MIN_TREE_HEIGHT_M}
                  max={MAX_TREE_HEIGHT_M}
                  step={0.5}
                  value={treePlaceHeight}
                  onChange={(e) => setTreePlaceHeight(parseFloat(e.target.value))}
                  style={{ width: '100%', accentColor: accent }}
                />
              </div>
            )}
            {OBSTACLE_TYPES.some((o) => o.id === activeTool) && !activeTool.startsWith('tree') && (
              <div style={{ marginTop: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, marginBottom: 4 }}>
                  <span>Obstacle height (new placements)</span>
                  <span>{obstaclePlaceHeight.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min={MIN_OBSTACLE_HEIGHT_M}
                  max={MAX_OBSTACLE_HEIGHT_M}
                  step={0.1}
                  value={obstaclePlaceHeight}
                  onChange={(e) => setObstaclePlaceHeight(parseFloat(e.target.value))}
                  style={{ width: '100%', accentColor: accent }}
                />
                <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 6, lineHeight: 1.4 }}>
                  Sets how tall the next tank / room / unit stands. Select a placed one to re-edit,
                  and drop panels on its flat top.
                </p>
              </div>
            )}
            {activeTool === OBSTACLE_AREA_TYPE && (
              <div style={{ marginTop: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: accent, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
                  <Hexagon size={13} /> Draw obstacle footprint
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, marginBottom: 4 }}>
                  <span>Height</span>
                  <span>{obstacleAreaHeight.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min={MIN_OBSTACLE_AREA_HEIGHT_M}
                  max={MAX_OBSTACLE_AREA_HEIGHT_M}
                  step={0.1}
                  value={obstacleAreaHeight}
                  onChange={(e) => setObstacleAreaHeight(parseFloat(e.target.value))}
                  style={{ width: '100%', accentColor: accent }}
                />
                <input
                  type="number"
                  min={MIN_OBSTACLE_AREA_HEIGHT_M}
                  max={MAX_OBSTACLE_AREA_HEIGHT_M}
                  step={0.1}
                  value={obstacleAreaHeight}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      setObstacleAreaHeight(Math.min(MAX_OBSTACLE_AREA_HEIGHT_M, Math.max(MIN_OBSTACLE_AREA_HEIGHT_M, v)));
                    }
                  }}
                  style={{ width: '100%', marginTop: 8, background: '#f1f5f9', border: `1px solid ${layoutTheme.borderLight}`, color: '#1f2937', padding: 6, borderRadius: 8, fontSize: 12 }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: layoutTheme.textBody, margin: '12px 0 4px' }}>
                  <span>Parapet height</span>
                  <span>{obstacleAreaParapet.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min={MIN_OBSTACLE_AREA_PARAPET_M}
                  max={MAX_OBSTACLE_AREA_PARAPET_M}
                  step={0.05}
                  value={obstacleAreaParapet}
                  onChange={(e) => setObstacleAreaParapet(parseFloat(e.target.value))}
                  style={{ width: '100%', accentColor: accent }}
                />
                <input
                  type="number"
                  min={MIN_OBSTACLE_AREA_PARAPET_M}
                  max={MAX_OBSTACLE_AREA_PARAPET_M}
                  step={0.05}
                  value={obstacleAreaParapet}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      setObstacleAreaParapet(Math.min(MAX_OBSTACLE_AREA_PARAPET_M, Math.max(MIN_OBSTACLE_AREA_PARAPET_M, v)));
                    }
                  }}
                  style={{ width: '100%', marginTop: 8, background: '#f1f5f9', border: `1px solid ${layoutTheme.borderLight}`, color: '#1f2937', padding: 6, borderRadius: 8, fontSize: 12 }}
                />
                <div style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 6, lineHeight: 1.4 }}>
                  Set 0 for no parapet. Applies to the next obstacle you draw.
                </div>
                <div style={{ fontSize: 10, color: layoutTheme.textBody, margin: '10px 0 8px' }}>
                  Corners placed: <span style={{ color: accent, fontWeight: 700 }}>{areaPointCount}</span>
                  {areaPointCount > 0 && areaPointCount < 3 ? ' (need ≥ 3)' : ''}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => threeRef.current?.obstacleArea?.finish?.()}
                    disabled={areaPointCount < 3}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      background: areaPointCount < 3 ? '#eef2f6' : accent,
                      border: `1px solid ${areaPointCount < 3 ? layoutTheme.borderLight : accent}`,
                      color: areaPointCount < 3 ? '#9aa1ad' : '#fff',
                      padding: '7px 8px',
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: areaPointCount < 3 ? 'not-allowed' : 'pointer',
                      opacity: areaPointCount < 3 ? 0.5 : 1,
                    }}
                  >
                    <Check size={13} /> Finish
                  </button>
                  <button
                    type="button"
                    title="Undo last corner (Backspace)"
                    onClick={() => threeRef.current?.obstacleArea?.undo?.()}
                    disabled={areaPointCount === 0}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#f1f5f9',
                      border: `1px solid ${layoutTheme.borderLight}`,
                      color: '#606570',
                      padding: '7px 10px',
                      borderRadius: 8,
                      cursor: areaPointCount === 0 ? 'not-allowed' : 'pointer',
                      opacity: areaPointCount === 0 ? 0.5 : 1,
                    }}
                  >
                    <Undo2 size={13} />
                  </button>
                  <button
                    type="button"
                    title="Clear current trace (Esc)"
                    onClick={() => threeRef.current?.obstacleArea?.start?.()}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(239,68,68,0.12)',
                      border: '1px solid rgba(239,68,68,0.4)',
                      color: '#dc2626',
                      padding: '7px 10px',
                      borderRadius: 8,
                      cursor: 'pointer',
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
                <p style={{ fontSize: 10, color: layoutTheme.textDim, marginTop: 8, lineHeight: 1.4 }}>
                  Click roof corners to outline the obstacle, then double-click (or Finish) to
                  raise a white box of the chosen height and parapet.
                </p>
              </div>
            )}
            {obstacleStats.count > 0 && (
              <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                <div style={{ flex: 1, background: '#f8fafc', border: `1px solid ${layoutTheme.borderSubtle}`, borderRadius: 8, padding: '7px 10px' }}>
                  <div style={{ fontSize: 9, color: layoutTheme.textDim, textTransform: 'uppercase' }}>Obstacles</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                    {obstacleStats.count} <span style={{ fontSize: 9, color: layoutTheme.textDim }}>pcs</span>
                  </div>
                </div>
                <div style={{ flex: 1, background: '#f8fafc', border: `1px solid ${layoutTheme.borderSubtle}`, borderRadius: 8, padding: '7px 10px' }}>
                  <div style={{ fontSize: 9, color: layoutTheme.textDim, textTransform: 'uppercase' }}>Total area</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: accent }}>
                    {obstacleStats.totalAreaM2.toFixed(1)} <span style={{ fontSize: 9, color: layoutTheme.textDim }}>m²</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${layoutTheme.borderSubtle}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, fontSize: 11, color: layoutTheme.textMuted, fontWeight: 600, textTransform: 'uppercase' }}>
              <CloudSun size={14} color="#d97706" /> Shadow analysis
            </div>
            <div style={{ fontSize: 13, color: '#b45309', fontWeight: 700, marginBottom: 8 }}>
              {Math.floor(sunHour)}:{String(Math.round((sunHour % 1) * 60)).padStart(2, '0')}
            </div>
            <input type="range" min={5} max={19} step={0.25} value={sunHour} onChange={(e) => setSunHour(parseFloat(e.target.value))} style={{ width: '100%', accentColor: '#d97706' }} />
          </div>

          <div style={{ padding: '14px 16px', flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, fontSize: 11, color: layoutTheme.textMuted, fontWeight: 600, textTransform: 'uppercase' }}>
              <Zap size={14} color={accent} /> System output
            </div>
            {[
              { l: 'Modules', v: panelCount, u: 'pcs', c: '#0f172a' },
              { l: 'DC capacity', v: kW.toFixed(2), u: 'kWp', c: accent },
              { l: 'Net generation', v: kWh.toLocaleString('en-IN'), u: 'kWh/yr', c: layoutTheme.accentSecondary },
            ].map(({ l, v, u, c }) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', borderRadius: 8, padding: '7px 10px', border: `1px solid ${layoutTheme.borderSubtle}`, marginBottom: 6 }}>
                <span style={{ fontSize: 10, color: layoutTheme.textDim, textTransform: 'uppercase' }}>{l}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: c }}>{v} <span style={{ fontSize: 10, color: layoutTheme.textDim }}>{u}</span></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
