// BOQ calculation engine — ported from the mainstaredge design-tools.

export interface BoqInputs {
  customerName: string;
  location: string;
  systemSize: number; // in kW
  projectType: "Residential" | "Commercial" | "Industrial";
  roofType: "RCC" | "Metal Shed" | "Ground Mount";
  moduleWattage: number;
  inverterPhase: "Single Phase" | "Three Phase";
  inverterKw?: number;
  dcCableSqmm?: number;
  acCableSqmm?: number;
  labourCost: number;
  freightCost: number;
  extraStructureCost: number;
  companyLogo?: string;
}

export interface BoqItem {
  id: string;
  category: string;
  name: string;
  quantity: number;
  unit: string;
  brand: string;
  unitPrice: number;
}

export const calculateBoq = (inputs: BoqInputs): BoqItem[] => {
  const { systemSize, moduleWattage, roofType } = inputs;

  const moduleCount = Math.ceil((systemSize * 1000) / (moduleWattage || 545));
  const inverterKw = inputs.inverterKw && inputs.inverterKw > 0 ? inputs.inverterKw : systemSize;
  const dcSqmm = inputs.dcCableSqmm && inputs.dcCableSqmm > 0 ? inputs.dcCableSqmm : 4;
  const acSqmm = inputs.acCableSqmm && inputs.acCableSqmm > 0 ? inputs.acCableSqmm : 6;

  return [
    {
      id: "1",
      category: "Modules",
      name: `Solar PV Modules (${moduleWattage}Wp)`,
      quantity: moduleCount,
      unit: "Nos",
      brand: "Waaree",
      unitPrice: moduleWattage * 18,
    },
    {
      id: "2",
      category: "Inverter",
      name: `On-Grid Solar Inverter (${inverterKw}kW)`,
      quantity: 1,
      unit: "Nos",
      brand: "Sungrow",
      unitPrice: inverterKw * 6000,
    },
    {
      id: "3",
      category: "Structure",
      name: `MMS Structure (${roofType})`,
      quantity: systemSize,
      unit: "kW",
      brand: "Standard GI",
      unitPrice: 4500,
    },
    {
      id: "4",
      category: "Cables",
      name: `DC Cable (${dcSqmm}sqmm)`,
      quantity: systemSize * 15,
      unit: "Mtrs",
      brand: "Polycab",
      unitPrice: Math.max(20, Math.round(dcSqmm * 11)),
    },
    {
      id: "5",
      category: "Cables",
      name: `AC Cable (4c ${acSqmm}sqmm)`,
      quantity: 20,
      unit: "Mtrs",
      brand: "Polycab",
      unitPrice: Math.max(60, Math.round(acSqmm * 30)),
    },
    {
      id: "6",
      category: "Protection",
      name: "ACDB / DCDB Box",
      quantity: 1,
      unit: "Set",
      brand: "Standard",
      unitPrice: 8500,
    },
    {
      id: "7",
      category: "Protection",
      name: "Earthing Kit & LA",
      quantity: 1,
      unit: "Set",
      brand: "Standard",
      unitPrice: 12000,
    },
  ];
};

export const BRAND_OPTIONS: Record<string, string[]> = {
  Modules: ["Waaree", "Adani", "Tata Power", "Vikram Solar", "RenewSys"],
  Inverter: ["Sungrow", "Solis", "Growatt", "GoodWe", "Luminous"],
  Cables: ["Polycab", "Havells", "KEI", "Finolex"],
  Structure: ["Standard GI", "Tata Structura", "Jindal", "Hot-Dip Galvanized"],
  Protection: ["Standard", "Havells", "Schneider", "L&T", "ABB"],
};

export const COMMON_MODULE_WATTAGES = [335, 440, 540, 545, 550, 575, 585, 600];
export const COMMON_CABLE_SQMM = [2.5, 4, 6, 10, 16, 25, 35];

export function computeMaterialCost(items: BoqItem[]): number {
  return items.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
}

export function buildDefaultBoqInputs(p: {
  contactName: string;
  city: string;
  state?: string;
  capacityKw: number;
  propertyType: string;
}): BoqInputs {
  const projectType = ["Residential", "Commercial", "Industrial"].includes(p.propertyType)
    ? (p.propertyType as BoqInputs["projectType"])
    : "Residential";
  return {
    customerName: p.contactName || "",
    location: [p.city, p.state].filter(Boolean).join(", "),
    systemSize: p.capacityKw || 5,
    projectType,
    roofType: "RCC",
    moduleWattage: 545,
    inverterPhase: (p.capacityKw || 5) > 10 ? "Three Phase" : "Single Phase",
    inverterKw: p.capacityKw || 5,
    dcCableSqmm: 4,
    acCableSqmm: 6,
    labourCost: 0,
    freightCost: 0,
    extraStructureCost: 0,
  };
}
