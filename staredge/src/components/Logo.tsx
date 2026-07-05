type LogoProps = {
  className?: string;
  /** light = for dark backgrounds (white wordmark) */
  variant?: "dark" | "light";
};

/**
 * Staredge wordmark: a small gradient "spark" mark + the Staredge text.
 */
export default function Logo({ className = "", variant = "dark" }: LogoProps) {
  const textColor = variant === "light" ? "#ffffff" : "#0a1623";
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
        <defs>
          <linearGradient id="se-mark" x1="0" y1="0" x2="32" y2="32">
            <stop offset="0%" stopColor="#1864c6" />
            <stop offset="55%" stopColor="#0fa6c0" />
            <stop offset="100%" stopColor="#22b85a" />
          </linearGradient>
        </defs>
        <path
          d="M16 2l3.2 7.6L27 11l-6 5.2L22.4 24 16 20l-6.4 4L11 16.2 5 11l7.8-1.4L16 2z"
          fill="url(#se-mark)"
        />
      </svg>
      <span
        className="text-[1.35rem] font-extrabold tracking-tight"
        style={{ fontFamily: "var(--font-display)", color: textColor }}
      >
        Star<span className="text-gradient">edge</span>
      </span>
    </span>
  );
}
