import type { PanelSpec } from './types';

export const INDIAN_PANELS: Record<string, PanelSpec> = {
  'Waaree 540Wp': { wp: 540, w: 1.13, h: 2.27, type: 'Mono PERC Half-Cut' },
  'Adani 540Wp': { wp: 540, w: 1.13, h: 2.27, type: 'Mono PERC' },
  'Tata Power 600Wp': { wp: 600, w: 1.3, h: 2.38, type: 'TOPCon' },
  'Vikram 590Wp': { wp: 590, w: 1.13, h: 2.38, type: 'Bifacial Glass-Glass' },
  'Loom Solar 550Wp': { wp: 550, w: 1.13, h: 2.27, type: 'Mono PERC' },
  'Jakson 575Wp': { wp: 575, w: 1.13, h: 2.27, type: 'Mono PERC' },
  'Rayzon 650Wp': { wp: 650, w: 1.3, h: 2.38, type: 'TOPCon' },
  'RenewSys 550Wp': { wp: 550, w: 1.13, h: 2.27, type: 'Mono PERC' },
};

export const STRUCTURE_TYPES = [
  'RCC Flat Roof (Standard)',
  'Elevated Structure',
  'North Facing Structure',
  'South Facing Structure',
  'East Facing Structure',
  'West Facing Structure',
  'High Wind Structure',
  'Tin Shed Flush Mount',
] as const;

export const OBSTACLE_TYPES = [
  { id: 'waterTankRound', name: 'Round Water Tank' },
  { id: 'waterTankSquare', name: 'Square Water Tank' },
  { id: 'stairRoom', name: 'Staircase Room' },
  { id: 'acUnit', name: 'AC Outdoor Unit' },
  { id: 'treeCoconut', name: 'Coconut Tree' },
  { id: 'treeNeem', name: 'Neem Tree' },
] as const;

/**
 * Custom drawn obstacle: user traces a polygon footprint on the roof and enters a
 * height — the editor extrudes it into a white box with corner markers and a height
 * dimension label. Kept distinct from the procedural OBSTACLE_TYPES above.
 */
export const OBSTACLE_AREA_TYPE = 'obstacleArea';
export const DEFAULT_OBSTACLE_AREA_HEIGHT_M = 1.5;
export const MIN_OBSTACLE_AREA_HEIGHT_M = 0.2;
export const MAX_OBSTACLE_AREA_HEIGHT_M = 12;
/** Parapet wall raised around the top rim of the obstacle box. */
export const DEFAULT_OBSTACLE_AREA_PARAPET_M = 0.3;
export const MIN_OBSTACLE_AREA_PARAPET_M = 0;
export const MAX_OBSTACLE_AREA_PARAPET_M = 2;
/** Thickness of that parapet wall (inset from the footprint edge, m). */
export const OBSTACLE_AREA_PARAPET_THICKNESS_M = 0.15;
/** Minimum corner-to-corner footprint area before a trace can be extruded (m²). */
export const MIN_OBSTACLE_AREA_M2 = 0.25;

/** White extruded mass + dark outline edges + light parapet rim. */
export const OBSTACLE_AREA_FILL_HEX = 0xffffff;
export const OBSTACLE_AREA_EDGE_HEX = 0x334155;
export const OBSTACLE_AREA_PARAPET_HEX = 0xf1f5f9;

/** Adjustable height range for procedural rooftop obstacles (tanks, stair room, AC). */
export const MIN_OBSTACLE_HEIGHT_M = 0.3;
export const MAX_OBSTACLE_HEIGHT_M = 6;

/** Reference model height (m) — trees scale uniformly from this base. */
export const COCONUT_TREE_BASE_HEIGHT_M = 6;
export const NEEM_TREE_BASE_HEIGHT_M = 7;
export const DEFAULT_TREE_HEIGHT_M = 8;
export const MIN_TREE_HEIGHT_M = 4;
export const MAX_TREE_HEIGHT_M = 20;
/** Shadow / layout clearance radius at base height (m). */
export const COCONUT_TREE_CANOPY_RADIUS_M = 2.2;
export const NEEM_TREE_CANOPY_RADIUS_M = 2.8;
/**
 * Minimum gap from the building footprint edge to a tree's trunk (m).
 * Only the thin trunk must stay clear of the wall — the canopy is allowed to
 * overhang the structure (as real trees do), so trees can sit right beside it.
 */
export const TREE_BUILDING_CLEARANCE_M = 0.5;

export const DEFAULT_MAP_CENTER: [number, number] = [18.922, 72.8347];
export const DEFAULT_SEARCH = '400001';

/** Outward margin around traced roof — map + 3D site context (meters, all sides). */
export const DESIGN_SITE_BUFFER_M = 30;

/** Default parapet / edge clearance when cutting usable roof area (meters). */
export const DEFAULT_ROOF_SETBACK_M = 0;
export const MIN_ROOF_SETBACK_M = 0;
export const MAX_ROOF_SETBACK_M = 2;

/** Selected roof / building mass (Reslink-style white box on map + 3D). */
export const BUILDING_FILL_COLOR = '#ffffff';
export const BUILDING_FILL_OPACITY = 0.92;
export const BUILDING_EDGE_COLOR = '#cbd5e1';
export const BUILDING_3D_HEX = 0xffffff;
export const BUILDING_WALL_3D_HEX = 0xf1f5f9;
export const BUILDING_ROOF_DECK_HEX = 0xf8fafc;
export const BUILDING_PARAPET_HEX = 0xe2e8f0;

/** Ground-level plinth band (m). */
export const BUILDING_PLINTH_HEIGHT_M = 0.38;
/** Flat RCC roof slab thickness (m). */
export const BUILDING_ROOF_SLAB_M = 0.15;
/** Parapet wall above roof deck — typical Indian terrace (m). */
export const BUILDING_PARAPET_HEIGHT_M = 0.55;
export const BUILDING_MIN_HEIGHT_M = 3;
export const BUILDING_MAX_HEIGHT_M = 5.5;

export const BUILDING_COPING_HEIGHT_M = 0.08;
export const BUILDING_WALL_THICKNESS_M = 0.20;

export const DEFAULT_ROW_SPACING_M = 1.2;
export const MIN_ROW_SPACING_M = 0;
export const MAX_ROW_SPACING_M = 3;
export const PANEL_LAYOUT_EDGE_INSET_M = 0.05;
export const PANEL_LAYOUT_GAP_M = 0.02;
export const MIN_PANEL_LAYOUT_GAP_M = 0;
export const MAX_PANEL_LAYOUT_GAP_M = 0.5;

export const DEFAULT_PANEL_MOUNT_CLEARANCE_M = 1.0;
export const MIN_PANEL_MOUNT_CLEARANCE_M = 1.0;

