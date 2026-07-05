'use client';
import { DESIGN_SITE_BUFFER_M } from './constants';

/** Layer key matching Reslink-style rooftop designer (map + 3D). */
export function ReslinkDesignLegend({ className = '' }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none rounded-xl border border-white/15 bg-[#0d162f]/85 px-3 py-2.5 text-[10px] text-neutral-300 shadow-xl backdrop-blur-md ${className}`}
    >
      <div className="mb-1.5 font-bold uppercase tracking-wider text-neutral-400">Layers</div>
      <ul className="space-y-1.5">
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[#53b6c9] bg-[#53b6c9]/25" />
          Site margin ({DESIGN_SITE_BUFFER_M} m each side)
        </li>
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-white" />
          Selected roof (white box)
        </li>
      </ul>
    </div>
  );
}
