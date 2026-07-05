import { STRUCTURE_TYPES } from './constants';
import {
  DEFAULT_PANEL_MOUNT_CLEARANCE_M,
  DEFAULT_ROW_SPACING_M,
} from './constants';

function worldToPanelLocal(x: number, z: number, yaw: number): { lx: number; lz: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { lx: c * x - s * z, lz: s * x + c * z };
}

export type StructureType = (typeof STRUCTURE_TYPES)[number];

export type CardinalDirection = 'north' | 'south' | 'east' | 'west';

export interface StructureLayoutPreset {
  /** Yaw (rad) used for row/grid snapping. */
  layoutGridYaw: 'building' | CardinalDirection;
  /** Fixed world yaw for all modules on this structure. */
  panelFacing: 'building' | CardinalDirection;
  defaultTiltDeg: number;
  defaultRowSpacingM: number;
  defaultMountClearanceM: number;
}

/** Scene +Z = south. Fixed yaws for each cardinal direction. */
export const CARDINAL_YAW_RAD: Record<CardinalDirection, number> = {
  south: 0,
  north: Math.PI,
  east: Math.PI / 2,
  west: -Math.PI / 2,
};

const PRESETS: Record<StructureType, StructureLayoutPreset> = {
  'RCC Flat Roof (Standard)': {
    layoutGridYaw: 'building',
    panelFacing: 'building',
    defaultTiltDeg: 15,
    defaultRowSpacingM: DEFAULT_ROW_SPACING_M,
    defaultMountClearanceM: DEFAULT_PANEL_MOUNT_CLEARANCE_M,
  },
  'Elevated Structure': {
    layoutGridYaw: 'building',
    panelFacing: 'building',
    defaultTiltDeg: 15,
    defaultRowSpacingM: 1.4,
    defaultMountClearanceM: 1.8,
  },
  'North Facing Structure': {
    layoutGridYaw: 'north',
    panelFacing: 'north',
    defaultTiltDeg: 12,
    defaultRowSpacingM: 1.1,
    defaultMountClearanceM: DEFAULT_PANEL_MOUNT_CLEARANCE_M,
  },
  'South Facing Structure': {
    layoutGridYaw: 'south',
    panelFacing: 'south',
    defaultTiltDeg: 15,
    defaultRowSpacingM: 1.2,
    defaultMountClearanceM: DEFAULT_PANEL_MOUNT_CLEARANCE_M,
  },
  'East Facing Structure': {
    layoutGridYaw: 'east',
    panelFacing: 'east',
    defaultTiltDeg: 10,
    defaultRowSpacingM: 0.9,
    defaultMountClearanceM: DEFAULT_PANEL_MOUNT_CLEARANCE_M,
  },
  'West Facing Structure': {
    layoutGridYaw: 'west',
    panelFacing: 'west',
    defaultTiltDeg: 10,
    defaultRowSpacingM: 0.9,
    defaultMountClearanceM: DEFAULT_PANEL_MOUNT_CLEARANCE_M,
  },
  'High Wind Structure': {
    layoutGridYaw: 'building',
    panelFacing: 'building',
    defaultTiltDeg: 8,
    defaultRowSpacingM: 1.6,
    defaultMountClearanceM: 1.2,
  },
  'Tin Shed Flush Mount': {
    layoutGridYaw: 'building',
    panelFacing: 'building',
    defaultTiltDeg: 5,
    defaultRowSpacingM: 0.6,
    defaultMountClearanceM: 1.0,
  },
};

const LEGACY_STRUCTURE_ALIASES: Record<string, StructureType> = {
  'East-West Structure': 'East Facing Structure',
};

export function getStructureLayoutPreset(structureType: string): StructureLayoutPreset {
  const resolved = LEGACY_STRUCTURE_ALIASES[structureType] ?? structureType;
  return PRESETS[resolved as StructureType] ?? PRESETS['RCC Flat Roof (Standard)'];
}

/** Grid snap axis — cardinal structures use a fixed N/S/E/W grid, not mixed rows. */
export function resolveLayoutGridYaw(structureType: string, buildingYaw: number): number {
  const preset = getStructureLayoutPreset(structureType);
  if (preset.layoutGridYaw === 'building') return buildingYaw;
  return CARDINAL_YAW_RAD[preset.layoutGridYaw];
}

/** World yaw (rad) for a panel group — one uniform direction per structure type. */
export function resolvePanelYaw(
  structureType: string,
  buildingYaw: number,
  _rowIndex = 0
): number {
  const preset = getStructureLayoutPreset(structureType);
  if (preset.panelFacing === 'building') return buildingYaw;
  return CARDINAL_YAW_RAD[preset.panelFacing];
}

export function panelRowIndexFromWorld(
  x: number,
  z: number,
  gridYaw: number,
  panelDepthM: number,
  rowSpacingM: number,
  tiltDeg: number
): number {
  const pitchV = panelDepthM * Math.cos((tiltDeg * Math.PI) / 180) + rowSpacingM;
  if (pitchV <= 1e-6) return 0;
  const { lz } = worldToPanelLocal(x, z, gridYaw);
  return Math.round(lz / pitchV);
}

export function resolvePanelYawAtPosition(
  structureType: string,
  buildingYaw: number,
  _x: number,
  _z: number,
  _panelDepthM: number,
  _rowSpacingM: number,
  _tiltDeg: number
): number {
  return resolvePanelYaw(structureType, buildingYaw);
}
