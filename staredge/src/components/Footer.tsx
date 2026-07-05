import Logo from "./Logo";

const COLUMNS = [
  {
    title: "Product",
    links: ["3D Designer", "AI Proposals", "BOQ", "CRM", "Project Tracker"],
  },
  {
    title: "Company",
    links: ["About", "Customers", "Careers", "Press"],
  },
  {
    title: "Resources",
    links: ["Help center", "Blog", "API docs", "Solar calc"],
  },
];

export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-ink pt-20 text-white">
      <div className="section-shell relative z-10">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          {/* brand */}
          <div>
            <Logo variant="light" />
            <p className="mt-5 max-w-xs leading-relaxed text-white/55">
              The operating system for solar EPCs. Design, sell, install — all in one warm,
              brilliant workspace.
            </p>
            <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-white/70">
              <span className="h-2 w-2 rounded-full bg-brand-green" />
              All systems operational
            </span>
          </div>

          {/* link columns */}
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="eyebrow text-gradient">{col.title}</p>
              <ul className="mt-5 space-y-3">
                {col.links.map((link) => (
                  <li key={link}>
                    <a href="#" className="text-white/65 transition-colors hover:text-white">
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* bottom bar */}
        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-white/10 py-8 text-sm text-white/55 sm:flex-row sm:items-center">
          <p>© 2026 Staredge One Technologies. Built for the people building the sun-powered future.</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-white">Privacy</a>
            <a href="#" className="hover:text-white">Terms</a>
            <a href="#" className="hover:text-white">DPA</a>
          </div>
        </div>
      </div>

      {/* giant watermark */}
      <p
        aria-hidden
        className="pointer-events-none select-none text-center text-[22vw] font-extrabold leading-none tracking-tight text-white/[0.04]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        STAREDGE
      </p>
    </footer>
  );
}
