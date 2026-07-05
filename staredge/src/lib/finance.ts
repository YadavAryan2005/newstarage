// Solar financial-analysis engine — ported verbatim from the mainstaredge design-tools
// so the numbers match the original tool and the Proposal Engine.

export const formatINR = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);

export const formatLakhs = (value: number) => `₹${((value || 0) / 100000).toFixed(2)} Lakhs`;

export interface SolarInputs {
  customerName: string;
  location: string;
  size: number;
  type: string;
  systemType: string;
  tariff: number;
  generation: number;
  financingType: string;
  loanAmount: number;
  interestRate: number;
  tenure: number;
  companyLogo?: string;
  costPerKw?: number; // ₹/kW (default 52000)
  gstPercent?: number; // % (default 8.9)
  subsidy?: number; // ₹ (default 78000)
  discount?: number; // ₹ (default 0)
}

export interface CashflowEntry {
  year: number;
  savings: number;
  net: number;
  cumulative: number;
}

export interface CapexBreakdown {
  modules: number;
  inverter: number;
  structure: number;
  bosInstall: number;
}

export interface FinanceResults {
  totalCapex: number;
  baseCost: number;
  gstAmount: number;
  subsidyAmount: number;
  discountAmount: number;
  finalCost: number;
  capexBreakdown: CapexBreakdown;
  opexAnnual: number;
  annualGenerationKwh: number;
  annualSavingsYear1: number;
  emi: number;
  annualLoanPayment: number;
  cashflowData: CashflowEntry[];
  paybackPeriod: string;
  netProfit25Yrs: number;
  roiPercentage: number;
  co2Savings: string;
}

export function calculateResults(inputs: SolarInputs): FinanceResults {
  const { size, tariff, generation, financingType, loanAmount, interestRate, tenure } = inputs;

  const costPerKw = Number(inputs.costPerKw) > 0 ? Number(inputs.costPerKw) : 52000;
  const gstPct = Number(inputs.gstPercent) >= 0 ? Number(inputs.gstPercent) : 8.9;
  const subsidyAmount = Number(inputs.subsidy) >= 0 ? Number(inputs.subsidy) : 78000;
  const discountAmount = Number(inputs.discount) >= 0 ? Number(inputs.discount) : 0;

  const baseCost = size * costPerKw;
  const gstAmount = baseCost * (gstPct / 100);
  const finalCost = Math.max(0, baseCost + gstAmount - subsidyAmount - discountAmount);
  const totalCapex = finalCost;

  const capexBreakdown = {
    modules: baseCost * 0.55,
    inverter: baseCost * 0.2,
    structure: baseCost * 0.1,
    bosInstall: baseCost * 0.15,
  };

  const opexAnnual = totalCapex * 0.015;
  const annualGenerationKwh = size * generation * 365;
  const annualSavingsYear1 = annualGenerationKwh * tariff;

  let emi = 0;
  let annualLoanPayment = 0;
  if (financingType === "Loan" && loanAmount > 0) {
    const r = interestRate / 100 / 12;
    const n = tenure * 12;
    if (r > 0) {
      emi = (loanAmount * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    } else {
      emi = loanAmount / n;
    }
    annualLoanPayment = emi * 12;
  }

  let cumulativeCashflow = financingType === "Loan" ? -(totalCapex - loanAmount) : -totalCapex;
  const cashflowData: CashflowEntry[] = [];
  let currentTariff = tariff;
  let currentGen = annualGenerationKwh;
  let paybackYear = 0;
  let paybackFraction = 0;

  for (let year = 1; year <= 25; year++) {
    const savings = currentGen * currentTariff;
    const currentOpex = opexAnnual * Math.pow(1.05, year - 1);
    let netYearly = savings - currentOpex;
    if (financingType === "Loan" && year <= tenure) {
      netYearly -= annualLoanPayment;
    }

    const prevCum = cumulativeCashflow;
    cumulativeCashflow += netYearly;

    if (prevCum < 0 && cumulativeCashflow >= 0) {
      paybackYear = year - 1;
      paybackFraction = Math.abs(prevCum) / netYearly;
    }

    cashflowData.push({
      year,
      savings: Math.round(savings),
      net: Math.round(netYearly),
      cumulative: Math.round(cumulativeCashflow),
    });

    currentGen *= 0.99;
    currentTariff *= 1.03;
  }

  const paybackPeriod =
    paybackYear === 0 && cumulativeCashflow < 0
      ? "No Payback"
      : (paybackYear + paybackFraction).toFixed(1);

  const totalInvestment =
    financingType === "Loan" ? totalCapex - loanAmount + annualLoanPayment * tenure : totalCapex;
  const netProfit25Yrs = cumulativeCashflow;
  const roiPercentage = (netProfit25Yrs / totalInvestment) * 100;

  return {
    totalCapex,
    baseCost,
    gstAmount,
    subsidyAmount,
    discountAmount,
    finalCost,
    capexBreakdown,
    opexAnnual,
    annualGenerationKwh,
    annualSavingsYear1,
    emi,
    annualLoanPayment,
    cashflowData,
    paybackPeriod,
    netProfit25Yrs,
    roiPercentage,
    co2Savings: (annualGenerationKwh * 0.82).toFixed(0),
  };
}

export function buildDefaultFinanceInputs(p: {
  contactName: string;
  city: string;
  state?: string;
  capacityKw: number;
  propertyType: string;
}): SolarInputs {
  return {
    customerName: p.contactName || "",
    location: [p.city, p.state].filter(Boolean).join(", "),
    size: p.capacityKw || 5,
    type: ["Residential", "Commercial", "Industrial"].includes(p.propertyType)
      ? p.propertyType
      : "Residential",
    systemType: "Grid-tied",
    tariff: 8,
    generation: 4.2,
    financingType: "Cash",
    loanAmount: Math.round((p.capacityKw || 5) * 52000 * 0.8),
    interestRate: 10,
    tenure: 5,
    costPerKw: 52000,
    gstPercent: 8.9,
    subsidy: 78000,
    discount: 0,
  };
}
