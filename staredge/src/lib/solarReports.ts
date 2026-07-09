// Professional PDF report generator for the solar design tool (jsPDF). Produces
// a single bankable engineering document combining the design summary, PV array
// report, string design, energy generation, shading, and the SLD diagram.
import { jsPDF } from "jspdf";
import type { StringDesign, EnergyResult } from "./solarEngine";

export interface ReportData {
  projectName: string;
  contactName: string;
  location: string; // "City, State"
  coords: { lat: number; lng: number } | null;
  moduleModel: string;
  inverterModel: string;
  panelCount: number;
  string: StringDesign | null;
  energy: EnergyResult | null;
  shading?: { winterElevation: number; minRowSpacing: number } | null;
  sldSvg?: string;
  currency?: string;
}

const GREEN = [34, 184, 90] as const;
const INK = [15, 23, 42] as const;
const SLATE = [100, 116, 139] as const;

// Rasterise an SVG string to a PNG data URL for embedding.
async function svgToPng(svg: string, w: number, h: number): Promise<string> {
  const sized = svg.replace("<svg ", `<svg width="${w}" height="${h}" `);
  return new Promise((resolve) => {
    const img = new Image();
    const blob = new Blob([sized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = w * 2;
      canvas.height = h * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve("");
    };
    img.src = url;
  });
}

export async function generateDesignReport(d: ReportData): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 15;
  let y = 0;

  const setColor = (c: readonly number[]) => doc.setTextColor(c[0], c[1], c[2]);

  const header = (title: string) => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, W, 26, "F");
    doc.setFillColor(GREEN[0], GREEN[1], GREEN[2]);
    doc.rect(0, 26, W, 1.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("STAREDGE ONE", M, 12);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(180, 200, 210);
    doc.text("Solar Engineering Report", M, 19);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(title, W - M, 15, { align: "right" });
    y = 38;
  };

  const sectionTitle = (t: string) => {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    setColor(INK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(t, M, y);
    doc.setDrawColor(GREEN[0], GREEN[1], GREEN[2]);
    doc.setLineWidth(0.6);
    doc.line(M, y + 2, M + 40, y + 2);
    y += 9;
  };

  // Two-column key/value grid.
  const kvGrid = (pairs: [string, string][]) => {
    const colW = (W - 2 * M) / 2;
    pairs.forEach((p, i) => {
      const col = i % 2;
      const x = M + col * colW;
      if (col === 0 && i > 0) y += 8;
      setColor(SLATE);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(p[0].toUpperCase(), x, y);
      setColor(INK);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(p[1], x, y + 5);
    });
    y += 12;
  };

  // Simple table with a header row.
  const table = (cols: string[], rows: string[][], widths: number[]) => {
    const startX = M;
    doc.setFillColor(241, 245, 249);
    doc.rect(startX, y - 4, W - 2 * M, 7, "F");
    setColor(INK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    let x = startX + 2;
    cols.forEach((c, i) => {
      doc.text(c, x, y);
      x += widths[i];
    });
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    rows.forEach((r) => {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      x = startX + 2;
      r.forEach((cell, i) => {
        doc.text(String(cell), x, y);
        x += widths[i];
      });
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.1);
      doc.line(startX, y + 1.5, W - M, y + 1.5);
      y += 6;
    });
    y += 4;
  };

  // ---- Cover / summary ----
  header("Design Report");
  sectionTitle("Project Overview");
  kvGrid([
    ["Project", d.projectName],
    ["Client", d.contactName],
    ["Location", d.location || "—"],
    ["Coordinates", d.coords ? `${d.coords.lat.toFixed(4)}, ${d.coords.lng.toFixed(4)}` : "—"],
    ["System size", d.string ? `${d.string.arrayKwp} kWp` : "—"],
    ["Module", d.moduleModel],
    ["Inverter", d.inverterModel],
    ["Report date", new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })],
  ]);

  // ---- PV Array report ----
  if (d.string) {
    sectionTitle("PV Array Report");
    kvGrid([
      ["Total modules", String(d.string.totalModules)],
      ["Installed capacity", `${d.string.arrayKwp} kWp`],
      ["Strings", String(d.string.stringCount)],
      ["Modules / string", String(d.string.modulesPerString)],
    ]);

    // ---- String design ----
    sectionTitle("String Design Report");
    table(
      ["Parameter", "Value", "Limit / Note"],
      [
        ["Modules per string", String(d.string.modulesPerString), `range ${d.string.minModulesPerString}–${d.string.maxModulesPerString}`],
        ["String count", String(d.string.stringCount), `MPPT capacity ${d.string.mpptCapacity}`],
        ["String Voc (cold)", `${d.string.stringVocCold} V`, "vs inverter Vdc max"],
        ["String Vmp (STC)", `${d.string.stringVmp} V`, "inside MPPT window"],
        ["String Vmp (hot)", `${d.string.stringVmpHot} V`, "MPPT low limit"],
        ["String current", `${d.string.stringCurrentA} A`, "per string (Imp)"],
        ["MPPT trackers", String(d.string.mpptCount), `${d.string.stringsPerMpptUsed} strings/MPPT`],
        ["DC/AC ratio", String(d.string.dcAcRatio), "target 1.1–1.35"],
      ],
      [70, 55, 55]
    );
    if (d.string.warnings.length) {
      doc.setTextColor(180, 83, 9);
      doc.setFontSize(8.5);
      d.string.warnings.forEach((w) => {
        if (y > 280) {
          doc.addPage();
          y = 20;
        }
        doc.text(`! ${w}`, M, y);
        y += 5;
      });
      y += 3;
    }
  }

  // ---- Energy generation ----
  if (d.energy) {
    sectionTitle("Energy Generation Report");
    kvGrid([
      ["Annual generation", `${d.energy.annualEnergy.toLocaleString("en-IN")} kWh`],
      ["Specific yield", `${d.energy.specificYield} kWh/kWp`],
      ["Performance ratio", `${d.energy.prPct}%`],
      ["Annual irradiation", `${d.energy.annualIrradiation} kWh/m²`],
      ["CO₂ offset / yr", `${d.energy.co2OffsetTonnes} tonnes`],
      ["Data source", d.energy.source],
    ]);
    table(
      ["Month", "Irradiation (kWh/m²)", "Generation (kWh)"],
      d.energy.monthly.map((m) => [m.name, String(m.irradiation), m.energy.toLocaleString("en-IN")]),
      [50, 65, 65]
    );
    sectionTitle("Loss Breakdown");
    table(
      ["Loss factor", "%"],
      d.energy.lossTable.map((l) => [l.label, `${l.pct}%`]),
      [90, 40]
    );
  }

  // ---- Shading ----
  if (d.shading) {
    sectionTitle("Shadow Analysis");
    kvGrid([
      ["Winter design sun elevation", `${d.shading.winterElevation}°`],
      ["Min. inter-row spacing", `${d.shading.minRowSpacing} m`],
    ]);
  }

  // ---- SLD (own page) ----
  if (d.sldSvg) {
    doc.addPage();
    header("Single Line Diagram");
    const png = await svgToPng(d.sldSvg, 900, 380);
    if (png) doc.addImage(png, "PNG", M, y, W - 2 * M, ((W - 2 * M) * 380) / 900);
  }

  // Footer on every page.
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
    doc.text(`Staredge One · Generated ${new Date().toLocaleString("en-IN")}`, M, 290);
    doc.text(`Page ${i} of ${pages}`, W - M, 290, { align: "right" });
  }

  doc.save(`${d.projectName.replace(/[^a-z0-9]+/gi, "-")}-design-report.pdf`);
}

// Standalone SLD download (PNG) from the SVG.
export async function downloadSldPng(svg: string, name: string): Promise<void> {
  const png = await svgToPng(svg, 900, 380);
  if (!png) return;
  const a = document.createElement("a");
  a.href = png;
  a.download = `${name.replace(/[^a-z0-9]+/gi, "-")}-SLD.png`;
  a.click();
}
