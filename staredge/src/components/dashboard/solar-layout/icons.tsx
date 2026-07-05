'use client';
/** Inline SVG path icons for toolbar (matches lucide stroke style). */
export const TOOL_ICONS = {
  Grid: `<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>`,
  Trash: `<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>`,
  Rotate: `<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/>`,
  Cursor: `<polygon points="3 3 10 21 14 14 21 10 3 3"/><line x1="14" y1="14" x2="21" y2="21"/>`,
} as const;

interface IcoProps {
  d: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Ico({ d, size = 16, color = 'currentColor', strokeWidth = 1.75 }: IcoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: d }}
    />
  );
}
