/**
 * Original product UI mockups, built in the Staredge theme.
 * Each "Hero" mock is the large centerpiece; smaller mocks are used in feature rows.
 */
import DeviceFrame from "./DeviceFrame";

const RAMP = [
  "#1864c6", "#157cc4", "#1194c2", "#10a0c1", "#14aba4", "#18ae92",
  "#1bb17f", "#1fb56d", "#22b85a",
];

function ToolbarDot() {
  return <span className="h-2 w-2 rounded-full bg-slate-300" />;
}

/* ------------------------------------------------------------------ DESIGN */
export function DesignHeroMock() {
  return (
    <DeviceFrame url="app.staredge.one/design">
      <div className="grid grid-cols-[150px_1fr_140px] text-ink">
        {/* left tools */}
        <div className="border-r border-slate-100 p-3">
          <p className="font-mono text-[0.55rem] uppercase tracking-wider text-muted">Components</p>
          <div className="mt-3 space-y-2">
            {["Panel", "Inverter", "Obstruction", "Tree", "Setback", "String"].map((t) => (
              <div key={t} className="flex items-center gap-2 rounded-md bg-slate-50 px-2 py-1.5 text-xs">
                <span className="h-3 w-3 rounded-sm bg-brand-gradient" /> {t}
              </div>
            ))}
          </div>
        </div>

        {/* canvas */}
        <div className="relative bg-gradient-to-br from-[#eaf6f1] to-[#dff0e8] p-4">
          <div className="absolute left-4 top-4 flex gap-1.5 rounded-lg bg-white/90 px-2 py-1.5 shadow-sm">
            <ToolbarDot /><ToolbarDot /><ToolbarDot /><ToolbarDot />
          </div>
          <svg viewBox="0 0 320 200" className="mx-auto mt-6 h-44 w-full">
            <polygon points="40,170 160,70 280,170" fill="#cdb79a" />
            <polygon points="160,70 280,170 280,182 160,82" fill="#bda383" />
            <g transform="translate(95,96) rotate(-22)">
              {Array.from({ length: 30 }).map((_, i) => (
                <rect
                  key={i}
                  x={(i % 6) * 17}
                  y={Math.floor(i / 6) * 13}
                  width="15"
                  height="11"
                  rx="1.5"
                  fill={RAMP[(i * 3) % RAMP.length]}
                  stroke="#0c7f99"
                  strokeWidth="0.5"
                />
              ))}
            </g>
            <circle cx="250" cy="50" r="14" fill="#22b85a" opacity="0.9" />
          </svg>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-4 rounded-full bg-white/90 px-4 py-1.5 font-mono text-[0.6rem] text-muted shadow-sm">
            <span>30 panels</span>
            <span>9.0 kWp</span>
            <span>South · 18°</span>
          </div>
        </div>

        {/* right props */}
        <div className="border-l border-slate-100 p-3">
          <p className="font-mono text-[0.55rem] uppercase tracking-wider text-muted">Properties</p>
          <div className="mt-3 space-y-3 text-xs">
            <div>
              <p className="text-[0.6rem] text-muted">Tilt</p>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                <div className="h-1.5 w-2/3 rounded-full bg-brand-gradient" />
              </div>
            </div>
            <div>
              <p className="text-[0.6rem] text-muted">Azimuth</p>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                <div className="h-1.5 w-1/2 rounded-full bg-brand-gradient" />
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2">
              <p className="text-[0.6rem] text-muted">Solar access</p>
              <p className="text-sm font-bold text-brand-green">96.4%</p>
            </div>
          </div>
        </div>
      </div>
    </DeviceFrame>
  );
}

/* ----------------------------------------------------------------- PROPOSAL */
export function ProposalHeroMock() {
  const bars = [42, 55, 68, 80, 92, 100, 96, 88, 74, 60, 50, 64];
  return (
    <DeviceFrame url="app.staredge.one/proposals">
      <div className="grid grid-cols-[1fr_160px] text-ink">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-lg font-extrabold" style={{ fontFamily: "var(--font-display)" }}>
              Solar Proposal
            </span>
            <span className="font-mono text-[0.6rem] text-muted">STG-2026-0118</span>
          </div>
          <p className="mt-1 text-xs text-muted">For Mr. R. Mehta — Bandra West, Mumbai</p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              ["System", "7.2 kWp"],
              ["Yield", "10,460 kWh"],
              ["Payback", "4.3 yrs"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-[#eef6fb] p-2">
                <p className="font-mono text-[0.5rem] uppercase text-muted">{k}</p>
                <p className="text-sm font-extrabold text-gradient">{v}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 flex h-24 items-end gap-1">
            {bars.map((h, i) => (
              <span key={i} className="flex-1 rounded-t bg-brand-gradient" style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>

        <div className="border-l border-slate-100 p-3">
          <p className="font-mono text-[0.55rem] uppercase tracking-wider text-muted">Templates</p>
          <div className="mt-3 space-y-2">
            {["Residential", "C&I", "Subsidy", "EMI plan"].map((t, i) => (
              <div
                key={t}
                className={`rounded-md px-2 py-1.5 text-xs ${i === 0 ? "bg-brand-gradient text-white" : "bg-slate-50 text-ink"}`}
              >
                {t}
              </div>
            ))}
          </div>
          <button className="mt-4 w-full rounded-md bg-ink py-2 text-[0.65rem] font-semibold text-white">
            Export PDF
          </button>
        </div>
      </div>
    </DeviceFrame>
  );
}

/* --------------------------------------------------------------------- BOQ */
export function BoqHeroMock() {
  const rows = [
    ["Mono PERC 545W Module", "24", "₹13,200", "₹3,16,800"],
    ["String Inverter 7.5kW", "1", "₹62,000", "₹62,000"],
    ["Mounting Structure (GI)", "1", "₹48,500", "₹48,500"],
    ["DC Cable (6 sq mm)", "180 m", "₹95", "₹17,100"],
    ["ACDB + DCDB", "1", "₹14,800", "₹14,800"],
    ["Earthing kit", "3", "₹2,400", "₹7,200"],
  ];
  return (
    <DeviceFrame url="app.staredge.one/boq">
      <div className="p-5 text-ink">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold" style={{ fontFamily: "var(--font-display)" }}>
            Bill of Quantities · 7.2 kWp
          </span>
          <span className="rounded-full bg-brand-green/10 px-2 py-0.5 text-[0.6rem] font-semibold text-brand-green">
            Live pricing
          </span>
        </div>
        <table className="mt-4 w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 font-mono text-[0.55rem] uppercase text-muted">
              <th className="pb-2">Item</th>
              <th className="pb-2">Qty</th>
              <th className="pb-2">Rate</th>
              <th className="pb-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-b border-slate-50">
                <td className="py-2 font-medium">{r[0]}</td>
                <td className="py-2 text-muted">{r[1]}</td>
                <td className="py-2 text-muted">{r[2]}</td>
                <td className="py-2 text-right font-semibold">{r[3]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex items-center justify-between rounded-lg bg-ink px-4 py-3 text-white">
          <span className="font-mono text-[0.6rem] uppercase tracking-wider text-white/60">Total estimate</span>
          <span className="text-lg font-extrabold">₹ 4,66,400</span>
        </div>
      </div>
    </DeviceFrame>
  );
}

/* ----------------------------------------------------------------- FINANCE */
export function FinanceHeroMock() {
  const line = "M0,80 L50,72 L100,60 L150,50 L200,36 L250,26 L300,16 L350,8";
  return (
    <DeviceFrame url="app.staredge.one/finance">
      <div className="grid grid-cols-2 gap-4 p-5 text-ink">
        <div className="col-span-2 grid grid-cols-3 gap-3">
          {[
            ["IRR", "21.4%"],
            ["Payback", "4.3 yrs"],
            ["25-yr ROI", "312%"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-[#eef6fb] p-3">
              <p className="font-mono text-[0.55rem] uppercase text-muted">{k}</p>
              <p className="mt-1 text-xl font-extrabold text-gradient">{v}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-100 p-3">
          <p className="font-mono text-[0.55rem] uppercase text-muted">Cumulative savings</p>
          <svg viewBox="0 0 350 90" className="mt-2 h-24 w-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id="fin-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22b85a" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#22b85a" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="fin-line" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1864c6" />
                <stop offset="100%" stopColor="#22b85a" />
              </linearGradient>
            </defs>
            <path d={`${line} L350,90 L0,90 Z`} fill="url(#fin-area)" />
            <path d={line} fill="none" stroke="url(#fin-line)" strokeWidth="2.5" />
          </svg>
        </div>

        <div className="rounded-xl border border-slate-100 p-3">
          <p className="font-mono text-[0.55rem] uppercase text-muted">EMI vs savings</p>
          <div className="mt-3 space-y-2 text-xs">
            {[
              ["EMI / month", "₹ 6,250", "w-1/2", "bg-slate-300"],
              ["Bill saved", "₹ 9,840", "w-4/5", "bg-brand-gradient"],
            ].map(([k, v, w, c]) => (
              <div key={k}>
                <div className="flex justify-between">
                  <span className="text-muted">{k}</span>
                  <span className="font-semibold">{v}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100">
                  <div className={`h-2 rounded-full ${c} ${w}`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DeviceFrame>
  );
}

/* ------------------------------------------------------- PROJECT MANAGEMENT */
export function ProjectHeroMock() {
  const cols = [
    { title: "Site Survey", tint: "bg-blue-50", items: ["Mehta Residence", "GreenVolt C&I"] },
    { title: "Design", tint: "bg-cyan-50", items: ["Sharma 5kW", "Patel Villa"] },
    { title: "Installation", tint: "bg-emerald-50", items: ["Rao Rooftop"] },
    { title: "Commissioned", tint: "bg-green-50", items: ["Iyer 8kW", "Desai 12kW"] },
  ];
  return (
    <DeviceFrame url="app.staredge.one/projects">
      <div className="p-5 text-ink">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold" style={{ fontFamily: "var(--font-display)" }}>
            Project Board
          </span>
          <span className="font-mono text-[0.6rem] text-muted">128 active</span>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-3">
          {cols.map((c) => (
            <div key={c.title} className="rounded-xl bg-slate-50 p-2">
              <p className="px-1 font-mono text-[0.5rem] uppercase tracking-wider text-muted">{c.title}</p>
              <div className="mt-2 space-y-2">
                {c.items.map((it) => (
                  <div key={it} className={`rounded-lg ${c.tint} p-2 shadow-sm`}>
                    <p className="text-[0.7rem] font-semibold">{it}</p>
                    <div className="mt-1.5 h-1 rounded-full bg-white">
                      <div className="h-1 rounded-full bg-brand-gradient" style={{ width: `${40 + it.length * 3}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DeviceFrame>
  );
}

/* ---------------------------------------------------------------- PROJECTS */
export function ProjectsHeroMock() {
  const rows: [string, string, string, string, string][] = [
    ["Mehta Residence", "7.2 kWp", "Design", "₹4.6L", "bg-cyan-50 text-cyan-700"],
    ["GreenVolt C&I", "48 kWp", "Survey", "₹31L", "bg-blue-50 text-blue-700"],
    ["Sharma Villa", "5.0 kWp", "Install", "₹3.2L", "bg-emerald-50 text-emerald-700"],
    ["Iyer Rooftop", "8.4 kWp", "Won", "₹5.5L", "bg-green-50 text-green-700"],
    ["Desai Terrace", "12 kWp", "Proposal", "₹7.8L", "bg-amber-50 text-amber-700"],
  ];
  return (
    <DeviceFrame url="app.staredge.one/projects">
      <div className="p-5 text-ink">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold" style={{ fontFamily: "var(--font-display)" }}>
            All Projects
          </span>
          <span className="rounded-full bg-brand-green/10 px-2 py-0.5 text-[0.6rem] font-semibold text-brand-green">
            128 active
          </span>
        </div>
        <table className="mt-4 w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 font-mono text-[0.55rem] uppercase text-muted">
              <th className="pb-2">Client</th>
              <th className="pb-2">Size</th>
              <th className="pb-2">Stage</th>
              <th className="pb-2 text-right">Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-b border-slate-50">
                <td className="py-2 font-medium">{r[0]}</td>
                <td className="py-2 text-muted">{r[1]}</td>
                <td className="py-2">
                  <span className={`rounded-full px-2 py-0.5 text-[0.6rem] font-semibold ${r[4]}`}>{r[2]}</span>
                </td>
                <td className="py-2 text-right font-semibold">{r[3]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex items-center justify-between rounded-lg bg-ink px-4 py-3 text-white">
          <span className="font-mono text-[0.6rem] uppercase tracking-wider text-white/60">Pipeline value</span>
          <span className="text-lg font-extrabold">₹ 52.7L</span>
        </div>
      </div>
    </DeviceFrame>
  );
}

/* ------------------------------------------------------------------- TASKS */
export function TasksHeroMock() {
  const tasks: [string, string, boolean][] = [
    ["Site survey — Mehta Residence", "Today", true],
    ["Upload roof photos — GreenVolt", "Today", true],
    ["Send revised proposal — Sharma", "Tomorrow", false],
    ["Order mounting structure — Iyer", "Wed", false],
    ["Net-metering paperwork — Desai", "Fri", false],
  ];
  return (
    <DeviceFrame url="app.staredge.one/tasks">
      <div className="p-5 text-ink">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold" style={{ fontFamily: "var(--font-display)" }}>
            My Tasks
          </span>
          <span className="font-mono text-[0.6rem] text-muted">2 of 5 done</span>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-slate-100">
          <div className="h-1.5 w-2/5 rounded-full bg-brand-gradient" />
        </div>
        <ul className="mt-4 space-y-2">
          {tasks.map(([title, due, done]) => (
            <li key={title} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-xs">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.6rem] font-bold text-white ${done ? "bg-brand-green" : "bg-slate-300"}`}
              >
                ✓
              </span>
              <span className={`flex-1 font-medium ${done ? "text-muted line-through" : ""}`}>{title}</span>
              <span className="font-mono text-[0.6rem] text-muted">{due}</span>
            </li>
          ))}
        </ul>
      </div>
    </DeviceFrame>
  );
}

/* ------------------------------------------------------------------- BOOKS */
export function BooksHeroMock() {
  const ledger: [string, string, string][] = [
    ["Modules & inverters", "Cost", "₹3,78,800"],
    ["Mounting & BOS", "Cost", "₹87,600"],
    ["Labour & install", "Cost", "₹64,000"],
    ["Customer payment", "Income", "₹6,20,000"],
    ["Subsidy received", "Income", "₹78,000"],
  ];
  return (
    <DeviceFrame url="app.staredge.one/books">
      <div className="p-5 text-ink">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold" style={{ fontFamily: "var(--font-display)" }}>
            Project Books · Mehta 7.2 kWp
          </span>
          <span className="rounded-full bg-brand-green/10 px-2 py-0.5 text-[0.6rem] font-semibold text-brand-green">
            18% margin
          </span>
        </div>
        <table className="mt-4 w-full text-left text-xs">
          <tbody>
            {ledger.map(([item, type, amt]) => (
              <tr key={item} className="border-b border-slate-50">
                <td className="py-2 font-medium">{item}</td>
                <td className="py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[0.6rem] font-semibold ${
                      type === "Income" ? "bg-green-50 text-green-700" : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {type}
                  </span>
                </td>
                <td className={`py-2 text-right font-semibold ${type === "Income" ? "text-brand-green" : ""}`}>
                  {type === "Income" ? "+" : "−"}
                  {amt}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex items-center justify-between rounded-lg bg-ink px-4 py-3 text-white">
          <span className="font-mono text-[0.6rem] uppercase tracking-wider text-white/60">Net profit</span>
          <span className="text-lg font-extrabold">₹ 1,25,600</span>
        </div>
      </div>
    </DeviceFrame>
  );
}

/* ---- compact row mocks (reused inside feature rows) ---- */
export function StatStrip({ items }: { items: [string, string][] }) {
  return (
    <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-xl">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-xl bg-[#eef6fb] p-4 text-center">
          <p className="text-2xl font-extrabold text-gradient">{v}</p>
          <p className="mt-1 font-mono text-[0.55rem] uppercase tracking-wider text-muted">{k}</p>
        </div>
      ))}
    </div>
  );
}

export function ChecklistCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-xl">
      <p className="font-mono text-[0.6rem] uppercase tracking-wider text-muted">{title}</p>
      <ul className="mt-4 space-y-3">
        {items.map((it, i) => (
          <li key={it} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-sm">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[0.6rem] font-bold text-white ${i < 2 ? "bg-brand-green" : "bg-slate-300"}`}
            >
              ✓
            </span>
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}
