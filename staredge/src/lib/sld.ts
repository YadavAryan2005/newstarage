// Single Line Diagram (SLD) generator — renders a professional grid-tied PV
// SLD as an SVG string from the design configuration. The SVG can be shown
// inline, downloaded, or rasterised into the PDF report.

export interface SldInput {
  projectName: string;
  arrayKwp: number;
  modulesPerString: number;
  stringCount: number;
  inverterModel: string;
  inverterAcKw: number;
  inverterCount?: number;
  phase?: string;
  moduleModel: string;
}

const C = {
  ink: "#0f172a",
  line: "#334155",
  green: "#22b85a",
  blue: "#1864c6",
  amber: "#f59e0b",
  slate: "#64748b",
  bg: "#ffffff",
};

// Small helpers to compose SVG primitives.
const box = (x: number, y: number, w: number, h: number, label: string, sub = "", stroke = C.line) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#f8fafc" stroke="${stroke}" stroke-width="1.5"/>
   <text x="${x + w / 2}" y="${y + (sub ? h / 2 - 3 : h / 2 + 4)}" text-anchor="middle" font-size="12" font-weight="700" fill="${C.ink}">${label}</text>
   ${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 12}" text-anchor="middle" font-size="9" fill="${C.slate}">${sub}</text>` : ""}`;

const wire = (x1: number, y1: number, x2: number, y2: number, color = C.line) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2"/>`;

const tag = (x: number, y: number, text: string, color = C.slate) =>
  `<text x="${x}" y="${y}" font-size="9" font-style="italic" fill="${color}">${text}</text>`;

export function buildSldSvg(d: SldInput): string {
  const w = 900;
  const h = 380;
  const inverterCount = d.inverterCount || 1;
  const midY = 150;

  // Node x-positions along the DC→AC→grid chain.
  const xArray = 40;
  const xCombiner = 210;
  const xIsolator = 350;
  const xInverter = 470;
  const xAcdb = 640;
  const xMeter = 770;
  const xGrid = 850;

  const rows = Math.min(d.stringCount, 4);
  const stringsSvg = Array.from({ length: rows }, (_, i) => {
    const y = 70 + i * 40;
    return `${box(xArray, y, 120, 28, `String ${i + 1}`, `${d.modulesPerString} × modules`, C.blue)}
      ${wire(xArray + 120, y + 14, xCombiner, y + 14)}`;
  }).join("");
  const moreStrings =
    d.stringCount > 4 ? `<text x="${xArray + 60}" y="${70 + 4 * 40 + 14}" text-anchor="middle" font-size="10" fill="${C.slate}">+${d.stringCount - 4} more strings</text>` : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="Segoe UI, sans-serif">
    <rect width="${w}" height="${h}" fill="${C.bg}"/>
    <text x="${w / 2}" y="28" text-anchor="middle" font-size="16" font-weight="800" fill="${C.ink}">Single Line Diagram — ${d.projectName}</text>
    <text x="${w / 2}" y="46" text-anchor="middle" font-size="11" fill="${C.slate}">${d.arrayKwp} kWp · ${d.stringCount} strings × ${d.modulesPerString} modules · ${inverterCount} × ${d.inverterModel}</text>

    ${stringsSvg}
    ${moreStrings}

    <!-- DC combiner / DCDB -->
    ${box(xCombiner, midY - 24, 90, 48, "DCDB", "SPD + Fuse", C.amber)}
    ${wire(xCombiner + 90, midY, xIsolator, midY)}
    ${tag(xCombiner + 95, midY - 8, "DC cable")}

    <!-- DC isolator -->
    ${box(xIsolator, midY - 20, 80, 40, "DC Isolator")}
    ${wire(xIsolator + 80, midY, xInverter, midY)}

    <!-- Inverter -->
    ${box(xInverter, midY - 30, 110, 60, "Inverter", `${d.inverterAcKw} kW · ${d.phase || "3-phase"}`, C.green)}
    ${wire(xInverter + 110, midY, xAcdb, midY, C.green)}
    ${tag(xInverter + 115, midY - 8, "AC cable")}

    <!-- ACDB -->
    ${box(xAcdb, midY - 24, 90, 48, "ACDB", "SPD + MCB", C.amber)}
    ${wire(xAcdb + 90, midY, xMeter, midY, C.green)}

    <!-- Net meter -->
    <circle cx="${xMeter + 20}" cy="${midY}" r="20" fill="#f8fafc" stroke="${C.line}" stroke-width="1.5"/>
    <text x="${xMeter + 20}" y="${midY + 4}" text-anchor="middle" font-size="10" font-weight="700" fill="${C.ink}">kWh</text>
    <text x="${xMeter + 20}" y="${midY + 34}" text-anchor="middle" font-size="9" fill="${C.slate}">Net meter</text>
    ${wire(xMeter + 40, midY, xGrid, midY, C.green)}

    <!-- Grid -->
    <line x1="${xGrid}" y1="${midY - 26}" x2="${xGrid}" y2="${midY + 26}" stroke="${C.ink}" stroke-width="3"/>
    <text x="${xGrid}" y="${midY - 34}" text-anchor="middle" font-size="11" font-weight="700" fill="${C.ink}">GRID</text>

    <!-- Earthing -->
    ${wire(xInverter + 55, midY + 30, xInverter + 55, midY + 70, C.slate)}
    <line x1="${xInverter + 35}" y1="${midY + 70}" x2="${xInverter + 75}" y2="${midY + 70}" stroke="${C.slate}" stroke-width="2"/>
    <line x1="${xInverter + 42}" y1="${midY + 76}" x2="${xInverter + 68}" y2="${midY + 76}" stroke="${C.slate}" stroke-width="2"/>
    <line x1="${xInverter + 49}" y1="${midY + 82}" x2="${xInverter + 61}" y2="${midY + 82}" stroke="${C.slate}" stroke-width="2"/>
    <text x="${xInverter + 55}" y="${midY + 98}" text-anchor="middle" font-size="9" fill="${C.slate}">Earthing + SPD</text>

    <text x="40" y="${h - 12}" font-size="9" fill="${C.slate}">Module: ${d.moduleModel} · Generated by Staredge One</text>
  </svg>`;
}
