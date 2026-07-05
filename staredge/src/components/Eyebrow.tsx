/** Small mono eyebrow label, e.g. "/ BUILT FOR SOLAR EPCS" */
export default function Eyebrow({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`eyebrow text-gradient ${className}`}>
      <span className="opacity-70">/ </span>
      {children}
    </span>
  );
}
