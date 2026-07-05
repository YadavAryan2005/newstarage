import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
};

export function ArrowRight(props: IconProps) {
  return (
    <svg {...base} width="18" height="18" {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function ChevronDown(props: IconProps) {
  return (
    <svg {...base} width="18" height="18" {...props}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function Play(props: IconProps) {
  return (
    <svg {...base} width="18" height="18" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 9l5 3-5 3V9z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Check(props: IconProps) {
  return (
    <svg {...base} width="18" height="18" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </svg>
  );
}

export function Compass(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
    </svg>
  );
}

export function Sparkles(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6L12 4z" />
      <path d="M18 14l.7 1.8L20.5 16l-1.8.7L18 18.5l-.7-1.8L15.5 16l1.8-.7L18 14z" />
    </svg>
  );
}

export function FileText(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5M10 13h6M10 17h6" />
    </svg>
  );
}

export function Users(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <circle cx="9" cy="8" r="3" />
      <path d="M4 20c0-3 2.5-5 5-5s5 2 5 5" />
      <path d="M16 5.5a3 3 0 010 5.8M20 20c0-2.4-1.2-4.2-3-4.8" />
    </svg>
  );
}

export function GitBranch(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <circle cx="6" cy="6" r="2.5" />
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="8" r="2.5" />
      <path d="M6 8.5v7M18 10.5c0 4-4 3.5-8 5" />
    </svg>
  );
}

export function Bolt(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <path d="M13 3L5 13h6l-1 8 8-10h-6l1-8z" />
    </svg>
  );
}

export function Layers(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <path d="M12 3l9 5-9 5-9-5 9-5z" />
      <path d="M3 13l9 5 9-5M3 18l9 5 9-5" />
    </svg>
  );
}

export function Briefcase(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5.5A1.5 1.5 0 019.5 4h5A1.5 1.5 0 0116 5.5V7M3 12h18" />
    </svg>
  );
}

export function Book(props: IconProps) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      <path d="M5 4h11a2 2 0 012 2v14H7a2 2 0 01-2-2V4z" />
      <path d="M5 18a2 2 0 00-2 2M9 8h6M9 12h6" />
    </svg>
  );
}

/** name -> icon component, used by the products registry */
export const ICONS = {
  Compass,
  Sparkles,
  FileText,
  Bolt,
  GitBranch,
  Users,
  Layers,
  Check,
  Briefcase,
  Book,
} as const;

export function Quote(props: IconProps) {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" {...props}>
      <path d="M12 9c-3.3 0-6 2.7-6 6 0 3 2.1 5.3 5 5.9-.3 1.6-1.3 2.7-3 3.1l.6 2c3.5-.8 6.4-3.6 6.4-8.5V15c0-3.3-2.7-6-3-6zm12 0c-3.3 0-6 2.7-6 6 0 3 2.1 5.3 5 5.9-.3 1.6-1.3 2.7-3 3.1l.6 2c3.5-.8 6.4-3.6 6.4-8.5V15c0-3.3-2.7-6-3-6z" />
    </svg>
  );
}
