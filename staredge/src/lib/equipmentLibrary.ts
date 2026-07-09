// Global equipment library for the solar design engine. Specs are
// representative datasheet values for common bankable products; admins can
// extend this catalogue over time. All electrical values are STC unless noted.

export interface SolarModule {
  id: string;
  brand: string;
  model: string;
  wp: number; // rated power (W)
  voc: number; // open-circuit voltage (V)
  vmp: number; // max-power voltage (V)
  isc: number; // short-circuit current (A)
  imp: number; // max-power current (A)
  tempCoeffVoc: number; // %/°C (negative)
  efficiency: number; // %
  lengthMm: number;
  widthMm: number;
  cellType: string;
}

export interface Inverter {
  id: string;
  brand: string;
  model: string;
  type: "string" | "central" | "hybrid" | "micro";
  acKw: number; // rated AC power (kW)
  maxDcKw: number; // max recommended PV input (kWp)
  mppts: number; // number of MPPT trackers
  stringsPerMppt: number;
  vdcMax: number; // max DC input voltage (V)
  mpptMinV: number; // MPPT window low (V)
  mpptMaxV: number; // MPPT window high (V)
  maxInputCurrentPerMppt: number; // A
  euroEff: number; // weighted efficiency (%)
  phase: "1-phase" | "3-phase";
}

export const SOLAR_MODULES: SolarModule[] = [
  { id: "waaree-545", brand: "Waaree", model: "545W Mono PERC", wp: 545, voc: 49.6, vmp: 41.8, isc: 13.9, imp: 13.04, tempCoeffVoc: -0.27, efficiency: 21.1, lengthMm: 2279, widthMm: 1134, cellType: "Mono PERC" },
  { id: "adani-540", brand: "Adani", model: "540W Mono PERC", wp: 540, voc: 49.5, vmp: 41.6, isc: 13.8, imp: 12.98, tempCoeffVoc: -0.27, efficiency: 20.9, lengthMm: 2279, widthMm: 1134, cellType: "Mono PERC" },
  { id: "tata-450", brand: "Tata Power Solar", model: "450W Mono", wp: 450, voc: 41.5, vmp: 34.5, isc: 13.9, imp: 13.05, tempCoeffVoc: -0.28, efficiency: 20.5, lengthMm: 2094, widthMm: 1038, cellType: "Mono PERC" },
  { id: "vikram-590", brand: "Vikram Solar", model: "590W TOPCon", wp: 590, voc: 52.4, vmp: 43.6, isc: 14.2, imp: 13.54, tempCoeffVoc: -0.25, efficiency: 22.6, lengthMm: 2384, widthMm: 1134, cellType: "N-TOPCon" },
  { id: "jinko-580", brand: "JinkoSolar", model: "Tiger Neo 580W", wp: 580, voc: 52.0, vmp: 43.2, isc: 14.1, imp: 13.43, tempCoeffVoc: -0.25, efficiency: 22.5, lengthMm: 2382, widthMm: 1134, cellType: "N-TOPCon" },
  { id: "trina-600", brand: "Trina Solar", model: "Vertex 600W", wp: 600, voc: 41.4, vmp: 34.6, isc: 18.4, imp: 17.35, tempCoeffVoc: -0.25, efficiency: 21.7, lengthMm: 2172, widthMm: 1303, cellType: "Mono PERC" },
  { id: "longi-555", brand: "LONGi", model: "Hi-MO 5 555W", wp: 555, voc: 49.9, vmp: 42.0, isc: 14.0, imp: 13.22, tempCoeffVoc: -0.27, efficiency: 21.5, lengthMm: 2256, widthMm: 1133, cellType: "Mono PERC" },
  { id: "ja-620", brand: "JA Solar", model: "DeepBlue 4.0 620W", wp: 620, voc: 53.2, vmp: 44.3, isc: 14.6, imp: 14.0, tempCoeffVoc: -0.25, efficiency: 22.8, lengthMm: 2465, widthMm: 1134, cellType: "N-TOPCon" },
];

export const INVERTERS: Inverter[] = [
  { id: "growatt-3k", brand: "Growatt", model: "MIN 3000TL-X", type: "string", acKw: 3, maxDcKw: 4.5, mppts: 2, stringsPerMppt: 1, vdcMax: 550, mpptMinV: 80, mpptMaxV: 500, maxInputCurrentPerMppt: 13.5, euroEff: 97.5, phase: "1-phase" },
  { id: "growatt-5k", brand: "Growatt", model: "MIN 5000TL-X", type: "string", acKw: 5, maxDcKw: 7.5, mppts: 2, stringsPerMppt: 1, vdcMax: 550, mpptMinV: 80, mpptMaxV: 500, maxInputCurrentPerMppt: 13.5, euroEff: 97.6, phase: "1-phase" },
  { id: "sungrow-10k", brand: "Sungrow", model: "SG10RT", type: "string", acKw: 10, maxDcKw: 15, mppts: 2, stringsPerMppt: 2, vdcMax: 1000, mpptMinV: 140, mpptMaxV: 850, maxInputCurrentPerMppt: 30, euroEff: 98.2, phase: "3-phase" },
  { id: "sungrow-25k", brand: "Sungrow", model: "SG25CX", type: "string", acKw: 25, maxDcKw: 37.5, mppts: 3, stringsPerMppt: 4, vdcMax: 1100, mpptMinV: 200, mpptMaxV: 1000, maxInputCurrentPerMppt: 40, euroEff: 98.5, phase: "3-phase" },
  { id: "sungrow-110k", brand: "Sungrow", model: "SG110CX", type: "string", acKw: 110, maxDcKw: 165, mppts: 9, stringsPerMppt: 2, vdcMax: 1100, mpptMinV: 200, mpptMaxV: 1000, maxInputCurrentPerMppt: 26, euroEff: 98.7, phase: "3-phase" },
  { id: "sma-25k", brand: "SMA", model: "Sunny Tripower 25000TL", type: "string", acKw: 25, maxDcKw: 37.5, mppts: 2, stringsPerMppt: 3, vdcMax: 1000, mpptMinV: 390, mpptMaxV: 800, maxInputCurrentPerMppt: 33, euroEff: 98.3, phase: "3-phase" },
  { id: "fronius-15k", brand: "Fronius", model: "Symo 15.0-3-M", type: "string", acKw: 15, maxDcKw: 22.5, mppts: 2, stringsPerMppt: 2, vdcMax: 1000, mpptMinV: 200, mpptMaxV: 800, maxInputCurrentPerMppt: 33, euroEff: 98.0, phase: "3-phase" },
  { id: "deye-8k-hybrid", brand: "Deye", model: "SUN-8K-SG04LP3", type: "hybrid", acKw: 8, maxDcKw: 12, mppts: 2, stringsPerMppt: 1, vdcMax: 800, mpptMinV: 125, mpptMaxV: 650, maxInputCurrentPerMppt: 26, euroEff: 97.6, phase: "3-phase" },
  { id: "sungrow-central-3125", brand: "Sungrow", model: "SG3125HV (Central)", type: "central", acKw: 3125, maxDcKw: 4200, mppts: 1, stringsPerMppt: 32, vdcMax: 1500, mpptMinV: 875, mpptMaxV: 1300, maxInputCurrentPerMppt: 3800, euroEff: 99.0, phase: "3-phase" },
  { id: "enphase-iq8", brand: "Enphase", model: "IQ8+ Microinverter", type: "micro", acKw: 0.29, maxDcKw: 0.44, mppts: 1, stringsPerMppt: 1, vdcMax: 60, mpptMinV: 25, mpptMaxV: 48, maxInputCurrentPerMppt: 15, euroEff: 97.0, phase: "1-phase" },
];

export function moduleById(id: string) {
  return SOLAR_MODULES.find((m) => m.id === id);
}
export function inverterById(id: string) {
  return INVERTERS.find((i) => i.id === id);
}

// Pick a sensible default inverter for a target DC size (kWp).
export function suggestInverter(kwp: number): Inverter {
  const target = kwp / 1.2; // ~1.2 DC/AC ratio
  const sorted = [...INVERTERS].filter((i) => i.type !== "micro" && i.type !== "central").sort((a, b) => a.acKw - b.acKw);
  return sorted.find((i) => i.acKw >= target) || sorted[sorted.length - 1];
}
