type LogoProps = {
  className?: string;
  /** kept for API compatibility; the wordmark uses the brand gradient on every background */
  variant?: "dark" | "light";
};

/**
 * Staredge brand logo: the 7.svg icon mark + the "Staredge" wordmark (from 8.svg),
 * filled with the brand blue→green gradient so it looks identical everywhere.
 */
export default function Logo({ className = "" }: LogoProps) {
  return (
    <span className={`flex items-center!! justify-center!! gap-2 ${className}`}>
      {/* icon mark (7.svg) */}
      <svg
        viewBox="76 85 222 205"
        className="h-5 w-auto shrink-0"
        aria-hidden="true"
      >
        <path
          fill="#1b8f7b"
          d="M 136.023438 289.808594 L 79.355469 289.808594 C 77.585938 289.808594 76.15625 288.375 76.160156 286.605469 L 76.273438 241.839844 C 76.277344 240.078125 77.707031 238.652344 79.46875 238.652344 L 136.136719 238.652344 C 137.902344 238.652344 139.335938 240.089844 139.332031 241.855469 L 139.21875 286.621094 C 139.214844 288.382812 137.785156 289.808594 136.023438 289.808594 "
        />
        <path
          fill="#096ca5"
          d="M 221.078125 188.839844 C 220.480469 187.996094 219.511719 187.496094 218.476562 187.496094 L 145.535156 187.496094 C 142.9375 187.496094 141.429688 190.429688 142.933594 192.546875 L 211.238281 288.46875 C 211.835938 289.308594 212.808594 289.808594 213.839844 289.808594 L 286.78125 289.808594 C 289.378906 289.808594 290.890625 286.875 289.382812 284.757812 Z M 294.714844 187.496094 L 221.769531 187.496094 C 220.738281 187.496094 219.769531 186.996094 219.171875 186.15625 L 150.867188 90.234375 C 149.359375 88.117188 150.871094 85.1875 153.46875 85.1875 L 226.410156 85.1875 C 227.441406 85.6875 228.410156 85.6875 229.011719 86.527344 L 297.316406 182.449219 C 298.820312 184.566406 297.3125 187.496094 294.714844 187.496094 "
        />
      </svg>
      <svg
        viewBox="0 0 597 160"
        className="h-6 w-auto"
        role="img"
        aria-label="Staredge"
      >
        <defs>
          <linearGradient
            id="staredge-wordmark-gradient"
            x1="0"
            y1="0"
            x2="597"
            y2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#1864c6" />
            <stop offset="52%" stopColor="#0fa6c0" />
            <stop offset="100%" stopColor="#22b85a" />
          </linearGradient>
          <mask id="staredge-wordmark-mask">
            <image href="/staredge-wordmark.png" width="597" height="160" />
          </mask>
        </defs>
        <rect
          width="597"
          height="160"
          fill="url(#staredge-wordmark-gradient)"
          mask="url(#staredge-wordmark-mask)"
        />
      </svg>
    </span>
  );
}
