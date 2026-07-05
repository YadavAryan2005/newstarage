/**
 * A browser-style window frame used to present product mockups.
 * Pass the mock UI as children.
 */
export default function DeviceFrame({
  children,
  url = "app.staredge.one",
  className = "",
}: {
  children: React.ReactNode;
  url?: string;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-2xl ${className}`}>
      {/* title bar */}
      <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-red-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-yellow-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-green-300" />
        <span className="mx-auto rounded-md bg-white px-3 py-1 font-mono text-[0.65rem] text-muted shadow-sm">
          {url}
        </span>
      </div>
      <div className="bg-white">{children}</div>
    </div>
  );
}
