"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronDownIcon, CheckIcon } from "./icons";

export interface SelectOption {
  value: string;
  label: string;
}

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Options as {value,label} objects or plain strings (value === label). */
  options: ReadonlyArray<SelectOption | string>;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  /**
   * Replaces the default trigger chrome (border/bg/padding/text) — used for the
   * compact coloured pill triggers. Layout classes are always applied.
   */
  className?: string;
};

const normalise = (o: SelectOption | string): SelectOption =>
  typeof o === "string" ? { value: o, label: o } : o;

const DEFAULT_CHROME =
  "border border-slate-200 bg-white px-3 py-2 text-sm text-ink hover:border-slate-300";

/**
 * Custom, theme-matched dropdown replacing the native <select>. The menu is
 * rendered fixed and anchored to the trigger so a modal/panel's `overflow`
 * can't clip it, and flips up when there's no room below.
 */
export default function Select({
  value,
  onChange,
  options,
  placeholder = "Select…",
  ariaLabel,
  disabled,
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<{ left: number; top: number; bottom: number; width: number } | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const opts = options.map(normalise);
  const selected = opts.find((o) => o.value === value);

  const measure = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setRect({ left: r.left, top: r.top, bottom: r.bottom, width: r.width });
  };

  useLayoutEffect(() => {
    if (open) {
      // Synchronous measure-on-open so the fixed menu is positioned before paint.
      measure();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveIdx(Math.max(0, opts.findIndex((o) => o.value === value)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const menuMaxH = 260;
  const openUp = rect ? window.innerHeight - rect.bottom < menuMaxH + 12 : false;

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, opts.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (opts[activeIdx]) pick(opts[activeIdx].value);
    }
  };

  const menuStyle: CSSProperties = rect
    ? {
        position: "fixed",
        left: rect.left,
        width: rect.width,
        [openUp ? "bottom" : "top"]: openUp ? window.innerHeight - rect.top + 6 : rect.bottom + 6,
        maxHeight: menuMaxH,
      }
    : { display: "none" };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-xl text-left outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${
          className ?? DEFAULT_CHROME
        } ${open ? "border-brand-green ring-2 ring-brand-green/15" : ""}`}
      >
        <span className={`flex-1 truncate ${!selected ? "text-slate-400" : ""}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && rect && (
        <div
          ref={menuRef}
          role="listbox"
          style={menuStyle}
          className="z-[2200] overflow-y-auto rounded-xl border border-slate-100 bg-white p-1 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35)]"
        >
          {opts.map((opt, idx) => {
            const active = opt.value === value;
            const highlighted = idx === activeIdx;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => pick(opt.value)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                  active
                    ? "bg-brand-green/10 font-bold text-brand-green"
                    : highlighted
                      ? "bg-slate-100 text-ink"
                      : "text-slate-600"
                }`}
              >
                <span className="flex-1 truncate">{opt.label}</span>
                {active && <CheckIcon className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
