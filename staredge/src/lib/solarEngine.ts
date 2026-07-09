// The engineering brain of the solar design tool — pure, dependency-free
// functions for string design, energy simulation, and solar geometry / shading.
// All physics use standard published algorithms (NOAA solar position, PVsyst-
// style loss chain) so results are defensible in a bankable report.
import type { SolarModule, Inverter } from "./equipmentLibrary";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ---------------------------------------------------------------------------
// String design
// ---------------------------------------------------------------------------

export interface StringDesignInput {
  module: SolarModule;
  inverter: Inverter;
  panelCount: number;
  minTempC?: number; // record low ambient — sizes the cold Voc limit
  maxTempC?: number; // record high ambient — sizes the hot Vmp limit
}

export interface StringDesign {
  modulesPerString: number;
  stringCount: number;
  totalModules: number;
  arrayKwp: number;
  minModulesPerString: number;
  maxModulesPerString: number;
  stringVocCold: number; // V at min temp (design limit vs inverter Vdc max)
  stringVmp: number; // V at STC (must sit inside the MPPT window)
  stringVmpHot: number; // V at max temp (low end of MPPT window)
  stringCurrentA: number; // Imp per string
  mpptCount: number;
  stringsPerMpptUsed: number;
  mpptCapacity: number; // max strings the inverter accepts
  dcAcRatio: number;
  warnings: string[];
}

export function designStrings({
  module,
  inverter,
  panelCount,
  minTempC = 0,
  maxTempC = 70, // cell temp on a hot day
}: StringDesignInput): StringDesign {
  const k = module.tempCoeffVoc / 100; // %/°C → fraction
  // Voc rises in the cold; Vmp falls when hot.
  const vocCold = module.voc * (1 + k * (minTempC - 25));
  const vmpHot = module.vmp * (1 + k * (maxTempC - 25));

  const maxPerString = Math.max(1, Math.floor(inverter.vdcMax / vocCold));
  const minPerString = Math.max(1, Math.ceil(inverter.mpptMinV / vmpHot));

  // Prefer the largest feasible string (fewer strings, less cabling) that still
  // divides the array reasonably.
  let modulesPerString = Math.min(maxPerString, Math.max(minPerString, Math.floor(panelCount / Math.max(1, inverter.mppts)) || maxPerString));
  modulesPerString = Math.min(maxPerString, Math.max(minPerString, modulesPerString));
  if (modulesPerString < 1) modulesPerString = 1;

  const stringCount = Math.max(1, Math.round(panelCount / modulesPerString));
  const totalModules = modulesPerString * stringCount;
  const arrayKwp = Math.round(((totalModules * module.wp) / 1000) * 100) / 100;

  const stringVocCold = Math.round(vocCold * modulesPerString * 10) / 10;
  const stringVmp = Math.round(module.vmp * modulesPerString * 10) / 10;
  const stringVmpHot = Math.round(vmpHot * modulesPerString * 10) / 10;
  const mpptCapacity = inverter.mppts * inverter.stringsPerMppt;
  const stringsPerMpptUsed = Math.ceil(stringCount / inverter.mppts);
  const dcAcRatio = Math.round((arrayKwp / inverter.acKw) * 100) / 100;

  const warnings: string[] = [];
  if (stringVocCold > inverter.vdcMax)
    warnings.push(`String Voc at ${minTempC}°C (${stringVocCold} V) exceeds inverter max ${inverter.vdcMax} V — reduce modules per string.`);
  if (stringVmpHot < inverter.mpptMinV)
    warnings.push(`String Vmp when hot (${stringVmpHot} V) drops below the MPPT window (${inverter.mpptMinV} V).`);
  if (stringVmp > inverter.mpptMaxV)
    warnings.push(`String Vmp (${stringVmp} V) is above the MPPT window (${inverter.mpptMaxV} V).`);
  if (stringCount > mpptCapacity)
    warnings.push(`${stringCount} strings exceed the inverter capacity of ${mpptCapacity} — add another inverter.`);
  if (module.imp > inverter.maxInputCurrentPerMppt)
    warnings.push(`Module Imp (${module.imp} A) exceeds max MPPT input current ${inverter.maxInputCurrentPerMppt} A.`);
  if (dcAcRatio > 1.4) warnings.push(`DC/AC ratio ${dcAcRatio} is high (>1.4) — inverter may clip in peak sun.`);
  if (dcAcRatio < 1.0) warnings.push(`DC/AC ratio ${dcAcRatio} is low (<1.0) — inverter is oversized for the array.`);

  return {
    modulesPerString,
    stringCount,
    totalModules,
    arrayKwp,
    minModulesPerString: minPerString,
    maxModulesPerString: maxPerString,
    stringVocCold,
    stringVmp,
    stringVmpHot,
    stringCurrentA: Math.round(module.imp * 10) / 10,
    mpptCount: inverter.mppts,
    stringsPerMpptUsed,
    mpptCapacity,
    dcAcRatio,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Energy simulation (loss chain / PR model)
// ---------------------------------------------------------------------------

export interface Losses {
  temperature: number;
  soiling: number;
  shading: number;
  dcCable: number;
  acCable: number;
  inverter: number;
  mismatch: number;
  lid: number; // light-induced degradation (year 1)
  availability: number;
}

export const DEFAULT_LOSSES: Losses = {
  temperature: 8,
  soiling: 3,
  shading: 3,
  dcCable: 1.5,
  acCable: 1,
  inverter: 2.5,
  mismatch: 2,
  lid: 1.5,
  availability: 1,
};

export interface EnergyResult {
  kwp: number;
  prPct: number; // performance ratio
  specificYield: number; // kWh/kWp/yr
  annualEnergy: number; // kWh/yr
  annualIrradiation: number; // kWh/m²/yr (in-plane)
  co2OffsetTonnes: number;
  lossTable: { label: string; pct: number }[];
  monthly: { name: string; energy: number; irradiation: number }[];
  source: string;
}

// Combine real POA irradiation (from PVGIS) with an explicit loss chain so the
// PR and per-loss breakdown are transparent and editable.
export function simulateEnergy(
  kwp: number,
  annualIrradiation: number,
  monthlyIrradiation: number[],
  losses: Losses = DEFAULT_LOSSES,
  source = "PVGIS"
): EnergyResult {
  const factors = Object.values(losses).map((l) => 1 - l / 100);
  const pr = factors.reduce((a, b) => a * b, 1);
  const prPct = Math.round(pr * 1000) / 10;

  const specificYield = Math.round(annualIrradiation * pr);
  const annualEnergy = Math.round(kwp * specificYield);

  const monthly = monthlyIrradiation.map((irr, i) => ({
    name: MONTHS[i] || `M${i + 1}`,
    irradiation: Math.round(irr * 10) / 10,
    energy: Math.round(kwp * irr * pr),
  }));

  const lossTable = [
    { label: "Temperature", pct: losses.temperature },
    { label: "Soiling", pct: losses.soiling },
    { label: "Shading", pct: losses.shading },
    { label: "DC cable", pct: losses.dcCable },
    { label: "AC cable", pct: losses.acCable },
    { label: "Inverter", pct: losses.inverter },
    { label: "Mismatch", pct: losses.mismatch },
    { label: "LID", pct: losses.lid },
    { label: "Availability", pct: losses.availability },
  ];

  return {
    kwp,
    prPct,
    specificYield,
    annualEnergy,
    annualIrradiation: Math.round(annualIrradiation),
    co2OffsetTonnes: Math.round((annualEnergy * 0.82) / 1000), // ~0.82 kg CO₂/kWh (India grid)
    lossTable,
    monthly,
    source,
  };
}

// ---------------------------------------------------------------------------
// Solar geometry — NOAA solar position (timezone-independent, uses true solar
// time from longitude). Returns elevation & azimuth in degrees.
// ---------------------------------------------------------------------------

export interface SunPos {
  elevation: number; // degrees above horizon
  azimuth: number; // degrees clockwise from north
}

export function sunPosition(date: Date, lat: number, lng: number): SunPos {
  const rad = Math.PI / 180;
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const doy = Math.floor((date.getTime() - start) / 86400000);
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const gamma = ((2 * Math.PI) / 365) * (doy - 1 + (hours - 12) / 24);

  const eqtime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const timeOffset = eqtime + 4 * lng; // minutes
  const tst = hours * 60 + timeOffset; // true solar time (min)
  const ha = tst / 4 - 180; // hour angle (deg)
  const haR = ha * rad;
  const latR = lat * rad;

  const cosZen = Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(haR);
  const zen = Math.acos(Math.min(1, Math.max(-1, cosZen)));
  const elevation = 90 - zen / rad;

  let cosAz = (Math.sin(latR) * Math.cos(zen) - Math.sin(decl)) / (Math.cos(latR) * Math.sin(zen));
  cosAz = Math.min(1, Math.max(-1, cosAz));
  let az = Math.acos(cosAz) / rad; // from north, 0-180
  if (ha > 0) az = 360 - az;

  return { elevation: Math.round(elevation * 10) / 10, azimuth: Math.round(az * 10) / 10 };
}

// Hourly sun path for a given day (elevation/azimuth per hour), for the chart.
export function sunPath(date: Date, lat: number, lng: number): { hour: number; elevation: number; azimuth: number }[] {
  const out = [];
  for (let h = 4; h <= 20; h += 1) {
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), h - Math.round(lng / 15)));
    const p = sunPosition(d, lat, lng);
    out.push({ hour: h, elevation: Math.max(0, p.elevation), azimuth: p.azimuth });
  }
  return out;
}

// Shadow cast length of an object (m) given sun elevation.
export function shadowLength(objectHeightM: number, elevationDeg: number): number {
  if (elevationDeg <= 0.5) return Infinity;
  return Math.round((objectHeightM / Math.tan((elevationDeg * Math.PI) / 180)) * 100) / 100;
}

// Recommended minimum inter-row spacing (m) for a ground/flat-roof array to
// avoid self-shading at the winter-solstice reference sun elevation.
export function interRowSpacing(moduleLengthM: number, tiltDeg: number, refElevationDeg: number): number {
  const rad = Math.PI / 180;
  const h = moduleLengthM * Math.sin(tiltDeg * rad); // vertical height of tilted row
  const base = moduleLengthM * Math.cos(tiltDeg * rad); // horizontal footprint
  if (refElevationDeg <= 1) return Math.round((base + moduleLengthM * 3) * 100) / 100;
  const shadow = h / Math.tan(refElevationDeg * rad);
  return Math.round((base + shadow) * 100) / 100;
}

// Winter-solstice 9:00 solar-time elevation — the standard shading design point.
export function winterDesignElevation(lat: number, lng: number): number {
  const year = new Date().getUTCFullYear();
  // Dec 21, ~09:00 solar time. Approximate local 9am via longitude offset.
  const d = new Date(Date.UTC(year, 11, 21, 9 - Math.round(lng / 15)));
  return Math.max(1, sunPosition(d, lat, lng).elevation);
}
