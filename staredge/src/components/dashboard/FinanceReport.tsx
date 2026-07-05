"use client";

import { PieChart, Zap, Banknote, Target, TrendingUp } from "lucide-react";
import { formatINR, formatLakhs, type SolarInputs, type FinanceResults } from "@/lib/finance";
import { ArrowLeftIcon, DownloadIcon } from "./icons";

export default function FinanceReport({
  inputs,
  results,
  onBack,
}: {
  inputs: SolarInputs;
  results: FinanceResults;
  onBack: () => void;
}) {
  const today = new Date().toLocaleDateString("en-IN");

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #finance-report, #finance-report * { visibility: visible; }
          #finance-report { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="no-print flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeftIcon className="h-4 w-4" /> Back to editor
        </button>
        <button onClick={() => window.print()} className="btn-primary text-sm">
          <DownloadIcon className="h-4 w-4" /> Download / Print PDF
        </button>
      </div>

      <div
        id="finance-report"
        className="mx-auto max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white p-8 md:p-12"
      >
        {/* Header */}
        <div className="mb-8 flex items-end justify-between border-b-4 border-brand-green pb-6">
          <div>
            {inputs.companyLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={inputs.companyLogo} alt="Logo" className="mb-4 h-16 w-auto max-w-[200px] object-contain" />
            ) : (
              <div className="mb-4 text-2xl font-extrabold text-ink">
                Star<span className="text-gradient">edge</span>
              </div>
            )}
            <h1 className="text-3xl font-extrabold text-ink">Solar Financial Proposal</h1>
            <p className="mt-2 text-muted">
              Prepared for: <strong className="text-ink">{inputs.customerName || "Client"}</strong>
            </p>
          </div>
          <div className="text-right text-sm text-muted">
            <p>Date: {today}</p>
            <p>Location: {inputs.location || "—"}</p>
            <p>
              Project Size: <strong className="text-brand-green text-lg">{inputs.size} kW</strong>
            </p>
          </div>
        </div>

        {/* Executive Summary */}
        <div className="mb-8 rounded-2xl border border-brand-green/15 bg-brand-green/5 p-6">
          <h2 className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-2 text-lg font-bold text-ink">
            <Target className="h-5 w-5 text-brand-green" /> Executive Summary
          </h2>
          <div className="grid grid-cols-2 gap-6 text-center md:grid-cols-4">
            <Kpi label="Final Cost" value={formatLakhs(results.finalCost)} color="text-ink" />
            <Kpi label="Payback Period" value={`${results.paybackPeriod} Yrs`} color="text-brand-cyan" />
            <Kpi label="25-Yr ROI" value={`${results.roiPercentage.toFixed(0)}%`} color="text-brand-green" />
            <Kpi label="25-Yr Net Profit" value={formatLakhs(results.netProfit25Yrs)} color="text-brand-green" />
          </div>
        </div>

        <div className="mb-8 grid gap-10 md:grid-cols-2">
          {/* Investment breakdown */}
          <div>
            <h2 className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-2 text-lg font-bold text-ink">
              <PieChart className="h-5 w-5 text-brand-green" /> Investment Breakdown
            </h2>
            <table className="w-full text-sm">
              <tbody>
                <BreakRow label="Solar Modules" value={formatINR(results.capexBreakdown.modules)} />
                <BreakRow label="Inverter" value={formatINR(results.capexBreakdown.inverter)} />
                <BreakRow label="Mounting Structure" value={formatINR(results.capexBreakdown.structure)} />
                <BreakRow label="BOS, Installation & Grid" value={formatINR(results.capexBreakdown.bosInstall)} />
                <BreakRow label="Base Cost (Equipment + BOS)" value={formatINR(results.baseCost)} bold />
                <BreakRow label="+ GST" value={formatINR(results.gstAmount)} />
                {results.subsidyAmount > 0 && (
                  <BreakRow label="− Subsidy" value={`-${formatINR(results.subsidyAmount)}`} danger />
                )}
                {results.discountAmount > 0 && (
                  <BreakRow label="− Discount" value={`-${formatINR(results.discountAmount)}`} danger />
                )}
                <tr>
                  <td className="py-3 font-bold text-ink">Final Cost</td>
                  <td className="py-3 text-right text-lg font-bold text-brand-green">
                    {formatINR(results.finalCost)}
                  </td>
                </tr>
              </tbody>
            </table>

            <h2 className="mb-4 mt-8 flex items-center gap-2 border-b border-slate-200 pb-2 text-lg font-bold text-ink">
              <Banknote className="h-5 w-5 text-brand-green" /> Financing ({inputs.financingType})
            </h2>
            {inputs.financingType === "Loan" ? (
              <table className="w-full text-sm">
                <tbody>
                  <BreakRow label="Loan Amount" value={formatINR(inputs.loanAmount)} />
                  <BreakRow
                    label="Interest Rate / Tenure"
                    value={`${inputs.interestRate}% for ${inputs.tenure} Yrs`}
                  />
                  <tr className="border-b border-slate-200 bg-amber-50">
                    <td className="px-2 py-2 font-bold text-amber-800">Monthly EMI</td>
                    <td className="px-2 py-2 text-right font-bold text-amber-600">{formatINR(results.emi)}</td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-muted">
                Project is 100% self-financed. No debt obligations. Maximum ROI achieved.
              </p>
            )}
          </div>

          {/* Generation & OPEX */}
          <div>
            <h2 className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-2 text-lg font-bold text-ink">
              <Zap className="h-5 w-5 text-amber-500" /> Generation &amp; OPEX
            </h2>
            <table className="w-full text-sm">
              <tbody>
                <BreakRow
                  label="Annual Generation"
                  value={`${results.annualGenerationKwh.toLocaleString("en-IN")} kWh`}
                />
                <BreakRow label="Grid Tariff" value={`₹${inputs.tariff} / unit`} />
                <tr className="border-b border-slate-200 bg-brand-green/10">
                  <td className="px-2 py-2 font-bold text-[#17523a]">Year 1 Gross Savings</td>
                  <td className="px-2 py-2 text-right font-bold text-brand-green">
                    {formatINR(results.annualSavingsYear1)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 text-slate-500">Est. Year 1 O&amp;M Cost</td>
                  <td className="py-2 text-right font-medium text-rose-500">
                    -{formatINR(results.opexAnnual)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="mt-8 rounded-2xl border border-brand-green/15 bg-brand-green/5 p-4">
              <h3 className="mb-2 font-bold text-[#17523a]">Assumptions</h3>
              <ul className="list-disc space-y-1 pl-4 text-xs text-[#21855c]">
                <li>Panel degradation: 1% annually.</li>
                <li>Grid tariff inflation: 3% annually.</li>
                <li>O&amp;M cost inflation: 5% annually.</li>
                <li>CO₂ mitigation factor: 0.82 kg/kWh.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Cashflow table */}
        <div>
          <h2 className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-2 text-lg font-bold text-ink">
            <TrendingUp className="h-5 w-5 text-brand-green" /> Cashflow Projection (Abridged)
          </h2>
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-slate-100 text-[11px] uppercase tracking-wide text-slate-500">
                <th className="border border-slate-200 px-3 py-2">Year</th>
                <th className="border border-slate-200 px-3 py-2">Elec. Savings</th>
                <th className="border border-slate-200 px-3 py-2">Net Cashflow</th>
                <th className="border border-slate-200 px-3 py-2 text-right">Cumulative Return</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5, 10, 15, 20, 25].map((y) => {
                const data = results.cashflowData[y - 1];
                if (!data) return null;
                return (
                  <tr key={y} className={y % 2 === 0 ? "bg-slate-50" : "bg-white"}>
                    <td className="border border-slate-200 px-3 py-2 font-medium text-ink">Year {data.year}</td>
                    <td className="border border-slate-200 px-3 py-2 text-brand-green">{formatINR(data.savings)}</td>
                    <td className="border border-slate-200 px-3 py-2 text-ink">{formatINR(data.net)}</td>
                    <td
                      className={`border border-slate-200 px-3 py-2 text-right font-bold ${
                        data.cumulative >= 0 ? "text-brand-green" : "text-rose-500"
                      }`}
                    >
                      {formatINR(data.cumulative)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="mt-8 border-t border-slate-100 pt-6 text-center text-[10px] font-black uppercase leading-relaxed tracking-widest text-slate-400">
            Report generated by Staredge Solar Financial Analyzer. This is an estimated projection — actual
            results may vary based on weather, maintenance, and grid policies.
          </div>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className={`text-xl font-extrabold ${color}`}>{value}</p>
    </div>
  );
}

function BreakRow({
  label,
  value,
  bold,
  danger,
}: {
  label: string;
  value: string;
  bold?: boolean;
  danger?: boolean;
}) {
  return (
    <tr className="border-b border-slate-200">
      <td className={`py-2 ${bold ? "font-medium text-ink" : "text-muted"}`}>{label}</td>
      <td className={`py-2 text-right font-medium ${danger ? "text-rose-500" : "text-ink"}`}>{value}</td>
    </tr>
  );
}
