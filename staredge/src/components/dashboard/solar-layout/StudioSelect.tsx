'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { layoutTheme } from './theme';

export interface StudioSelectOption {
  value: string;
  label: string;
}

/**
 * Themed dropdown for the design studio's control panel. Replaces the native
 * <select> so the picker matches the app theme (brand-green accent, rounded
 * chrome). The menu is rendered fixed + anchored to the trigger so the scrolling
 * side panel's `overflow` can't clip it.
 */
export default function StudioSelect({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: string;
  options: StudioSelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<{ left: number; top: number; bottom: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  const measure = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setRect({ left: r.left, top: r.top, bottom: r.bottom, width: r.width });
  };

  useLayoutEffect(() => {
    if (open) measure();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    // Any scroll (the side panel) or resize detaches the anchor — just close.
    document.addEventListener('mousedown', onDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  // Flip up when there isn't room below (keeps long menus on-screen).
  const menuMaxH = 260;
  const openUp = rect ? window.innerHeight - rect.bottom < menuMaxH + 12 : false;

  const triggerStyle: CSSProperties = {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: '#ffffff',
    border: `1px solid ${open ? layoutTheme.accent : layoutTheme.borderLight}`,
    boxShadow: open ? `0 0 0 3px ${layoutTheme.accentMuted}` : 'none',
    color: '#1f2937',
    padding: '8px 10px',
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  };

  const menuStyle: CSSProperties = rect
    ? {
        position: 'fixed',
        left: rect.left,
        width: rect.width,
        [openUp ? 'bottom' : 'top']: openUp
          ? window.innerHeight - rect.top + 6
          : rect.bottom + 6,
        maxHeight: menuMaxH,
        overflowY: 'auto',
        background: '#ffffff',
        border: `1px solid ${layoutTheme.borderLight}`,
        borderRadius: 12,
        boxShadow: '0 18px 40px -12px rgba(15,23,42,0.35)',
        zIndex: 2200,
        padding: 4,
      }
    : { display: 'none' };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={triggerStyle}
      >
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected ? selected.label : 'Select…'}
        </span>
        <ChevronDown
          size={14}
          style={{ color: layoutTheme.textMuted, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s', flexShrink: 0 }}
        />
      </button>

      {open && rect && (
        <div ref={menuRef} role="listbox" style={menuStyle}>
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: 'none',
                  background: active ? layoutTheme.accentLight : 'transparent',
                  color: active ? layoutTheme.accent : '#374151',
                  fontSize: 12,
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
                onMouseEnter={(e) => {
                  if (!active) (e.currentTarget as HTMLButtonElement).style.background = '#f1f5f9';
                }}
                onMouseLeave={(e) => {
                  if (!active) (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                }}
              >
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {opt.label}
                </span>
                {active && <Check size={13} style={{ flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
