import type { SatelliteGroundResult } from './satelliteGroundTexture';

export interface LatLng {
  lat: number;
  lng: number;
}

export type EditorMode = 'place' | 'orbit' | 'erase' | 'select';

export type SelectTransformMode = 'translate' | 'rotate';

export type PanelOrientation = 'portrait' | 'landscape';

/** A placed 3D panel, serialized for persistence + rebuild on reopen. */
export interface SavedPanel {
  px: number;
  pz: number;
  brand: string;
  orientation: PanelOrientation;
  tilt: number;
  hgt: number;
  roofMountY: number;
  panelYaw: number;
  surfaceId: string;
}

export type PanelPlaceMode = 'single' | 'row';

export interface PanelSpec {
  wp: number;
  w: number;
  h: number;
  type: string;
}

export interface SelectedObjectProps {
  type: string;
  tilt: number;
  hgt: number;
  /** Parapet wall height (m), when type is an obstacle area. */
  parapet?: number;
  /** Footprint area (m²), when type is an obstacle area. */
  areaM2?: number;
  /** Panel heading in degrees (0–360), when type is panel. */
  yawDeg?: number;
  ref: ThreeObject;
}

/** Minimal Three.js object shape used by the editor. */
export interface ThreeObject {
  userData: Record<string, unknown>;
  position: { x: number; z: number };
  children: unknown[];
  parent?: ThreeObject | null;
}

export interface ThreeEngineRef {
  mode?: EditorMode;
  activeTool?: string;
  panelBrand?: string;
  panelOrientation?: PanelOrientation;
  panelPlaceMode?: PanelPlaceMode;
  rowPanelCount?: number;
  roofTilt?: number;
  structureHeight?: number;
  rowSpacing?: number;
  panelGap?: number;
  structureType?: string;
  /** Rotation (rad) to align panels with traced roof longest edge. */
  buildingYaw?: number;
  buildingRoofMesh?: unknown;
  /** Satellite ground snapshot for GLB export (map context area). */
  exportGroundSnapshot?: SatelliteGroundResult | null;
  renderer?: { render: (scene: unknown, camera: unknown) => void; domElement: HTMLCanvasElement; dispose: () => void };
  scene?: unknown;
  camera?: unknown;
  controls?: { enabled: boolean; update: () => void; getAzimuthalAngle?: () => number };
  transformControl?: {
    attach: (o: ThreeObject) => void;
    detach: () => void;
    object?: ThreeObject | null;
  };
  selectTransformMode?: SelectTransformMode;
  applySelectTransformMode?: () => void;
  updateSun?: (hour: number) => void;
  syncSelectedProps?: (obj: ThreeObject | null) => void;
  /** Custom obstacle-area tracing controller (draw footprint → extrude white box). */
  obstacleArea?: {
    start: () => void;
    cancel: () => void;
    undo: () => void;
    finish: () => void;
    addPoint: (clientX: number, clientY: number) => void;
    isActive: () => boolean;
  };
  /** Recompute placed obstacle-area count + total footprint area into React state. */
  recomputeObstacleStats?: () => void;
  autoLayout?: () => void;
  reorientPanelsForStructure?: () => void;
  /** Snapshot every placed panel so the host can persist the 3D layout. */
  serializePanels?: () => SavedPanel[];
  exportPNG?: () => void | Promise<void>;
  exportGLTF?: () => void | Promise<void>;
  setCameraMode?: (mode: 'top' | 'drone' | 'elevation') => void;
}

declare global {
  interface Window {
    // Three.js is loaded at runtime from a CDN (see utils.ts), so it is untyped here.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    THREE: any;
  }
}
