"use client";

import { useEffect, useRef, useState } from "react";
import type { Signature } from "@/lib/surveyApi";
import { TrashIcon } from "@/components/dashboard/icons";

// Canvas-based signature capture (PRD §5). Supports mouse + touch, exports a
// base64 PNG. Re-hydrates an existing signature image on mount.
export default function SignaturePad({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: Signature;
  onChange: (sig: Signature) => void;
  disabled?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [name, setName] = useState(value?.name || "");
  const [hasInk, setHasInk] = useState(Boolean(value?.dataUrl));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
    // Re-draw a previously saved signature.
    if (value?.dataUrl) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.src = value.dataUrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const point = "touches" in e ? e.touches[0] : (e as React.MouseEvent);
    return {
      x: ((point.clientX - rect.left) / rect.width) * canvas.width,
      y: ((point.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const start = (e: React.MouseEvent | React.TouchEvent) => {
    if (disabled) return;
    e.preventDefault();
    drawing.current = true;
    const ctx = canvasRef.current!.getContext("2d")!;
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const move = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing.current || disabled) return;
    e.preventDefault();
    const ctx = canvasRef.current!.getContext("2d")!;
    const { x, y } = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasInk(true);
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    commit(name);
  };

  const commit = (nm: string) => {
    const canvas = canvasRef.current!;
    const dataUrl = hasInk ? canvas.toDataURL("image/png") : "";
    onChange({ name: nm, dataUrl, signedAt: dataUrl ? new Date().toISOString() : null });
  };

  const clear = () => {
    const canvas = canvasRef.current!;
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    onChange({ name, dataUrl: "", signedAt: null });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-muted">{label}</span>
        {!disabled && (
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-rose-600"
          >
            <TrashIcon className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </div>
      <input
        className="mb-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-brand-green"
        placeholder="Full name"
        value={name}
        disabled={disabled}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => commit(name)}
      />
      <canvas
        ref={canvasRef}
        width={480}
        height={160}
        className={`h-40 w-full touch-none rounded-lg border border-dashed border-slate-300 bg-slate-50 ${
          disabled ? "opacity-70" : "cursor-crosshair"
        }`}
        onMouseDown={start}
        onMouseMove={move}
        onMouseUp={end}
        onMouseLeave={end}
        onTouchStart={start}
        onTouchMove={move}
        onTouchEnd={end}
      />
      {!hasInk && (
        <p className="mt-1 text-center text-[11px] text-slate-400">Sign above</p>
      )}
    </div>
  );
}
