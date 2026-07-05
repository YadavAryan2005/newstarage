/** Staredge design tokens for the 3D layout studio (dark engineering UI). */
export const layoutTheme = {
  accent: '#22b85a',
  accentLight: '#eafff5',
  accentSecondary: '#53b6c9',
  navy: '#0d162f',
  grey: '#606570',
  darkBg: '#0d162f',
  darkPanel: 'rgba(0,0,0,0.4)',
  darkSurface: '#0d1117',
  accentRgb: '34, 184, 90',
  accentMuted: 'rgba(34, 184, 90, 0.15)',
  accentBorder: 'rgba(34, 184, 90, 0.5)',
  // Chrome (top bar + right panel) follows the light app theme; the 3D scene and the
  // on-canvas overlays keep their own dark values inline.
  borderSubtle: 'rgba(15,23,42,0.08)',
  borderLight: 'rgba(15,23,42,0.12)',
  textMuted: '#606570',
  textDim: '#94a3b8',
  textBody: '#374151',
  sceneHex: 0x0d162f,
  /** Horizon / backdrop when satellite map is active — avoids white wash on zoom-out. */
  sceneSkyHex: 0x2a3441,
  ghostHex: 0x22b85a,
} as const;
