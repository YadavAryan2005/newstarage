"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  calculateResults,
  buildDefaultFinanceInputs,
  formatINR,
  formatLakhs,
  type SolarInputs,
} from "@/lib/finance";
import { getProject, getWorkspace, saveWorkspace, type Project } from "@/lib/dashboardApi";
import FinanceReport from "@/components/dashboard/FinanceReport";
import {
  ArrowLeftIcon,
  SaveIcon,
  LoaderIcon,
  TrendingUpIcon,
  DownloadIcon,
} from "@/components/dashboard/icons";

const FIELD =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none transition focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
const LABEL = "mb-1 block text-xs font-semibold text-ink";

export default function FinanceToolPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [inputs, setInputs] = useState<SolarInputs | null>(null);
  const [view, setView] = useState<"app" | "report">("app");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        setLoading(true);
        const [p, ws] = await Promise.all([getProject(id), getWorkspace(id)]);
        setProject(p);
        setInputs((ws.data.finance?.inputs as SolarInputs) || buildDefaultFinanceInputs(p));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const results = useMemo(() => (inputs ? calculateResults(inputs) : null), [inputs]);

  if (loading || !inputs || !results || !project) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
        <p className="text-sm font-semibold">Loading financial analyzer...</p>
      </div>
    );
  }

  const onField = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setInputs((prev) =>
      prev ? { ...prev, [name]: type === "number" ? parseFloat(value) || 0 : value } : prev
    );
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await saveWorkspace(id, {
        finance: {
          inputs,
          results: results as unknown as Record<string, unknown>,
          updatedAt: new Date().toISOString(),
        },
      });
      router.push(`/dashboard/projects/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setSaving(false);
    }
  };

  if (view === "report") {
    return <FinanceReport inputs={inputs} results={results} onBack={() => setView("app")} />;
  }

  const maxVal = Math.max(...results.cashflowData.map((d) => d.cumulative), 1);
  const minVal = Math.min(...results.cashflowData.map((d) => d.cumulative), -1);
  const range = maxVal - minVal;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <button
          onClick={() => router.push(`/dashboard/projects/${id}`)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeftIcon className="h-4 w-4" /> Back to {project.contactName}
        </button>
        <h2 className="text-lg font-extrabold text-ink">Financial Analysis</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setView("report")}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-ink hover:bg-slate-50"
          >
            <DownloadIcon className="h-4 w-4" /> Report
          </button>
          <button onClick={handleSave} disabled={saving} className="btn-primary text-sm disabled:opacity-60">
            {saving ? <LoaderIcon className="h-4 w-4" /> : <SaveIcon className="h-4 w-4" />}
            Save Analysis
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* Inputs */}
        <div className="space-y-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <Section title="Client Details">
            <Labeled label="Customer Name">
              <input name="customerName" value={inputs.customerName} onChange={onField} className={FIELD} />
            </Labeled>
            <Labeled label="Location">
              <input name="location" value={inputs.location} onChange={onField} className={FIELD} />
            </Labeled>
            <Labeled label="Customer Type">
              <select name="type" value={inputs.type} onChange={onField} className={FIELD}>
                <option>Residential</option>
                <option>Commercial</option>
                <option>Industrial</option>
                <option>Utility Scale</option>
              </select>
            </Labeled>
          </Section>

          <Section title="System Setup">
            <div className="grid grid-cols-2 gap-3">
              <Labeled label="Size (kW)">
                <input type="number" name="size" value={inputs.size} onChange={onField} className={FIELD} />
              </Labeled>
              <Labeled label="System Type">
                <select name="systemType" value={inputs.systemType} onChange={onField} className={FIELD}>
                  <option>Grid-tied</option>
                  <option>Hybrid</option>
                  <option>Off-grid</option>
                </select>
              </Labeled>
              <Labeled label="Gen (kWh/kW/d)">
                <input type="number" step="0.1" name="generation" value={inputs.generation} onChange={onField} className={FIELD} />
              </Labeled>
              <Labeled label="Tariff (₹/unit)">
                <input type="number" step="0.1" name="tariff" value={inputs.tariff} onChange={onField} className={FIELD} />
              </Labeled>
            </div>
          </Section>

          <Section title="Pricing">
            <div className="grid grid-cols-2 gap-3">
              <Labeled label="Cost / kW (₹)">
                <input type="number" name="costPerKw" value={inputs.costPerKw ?? 52000} onChange={onField} className={FIELD} />
              </Labeled>
              <Labeled label="GST (%)">
                <input type="number" step="0.1" name="gstPercent" value={inputs.gstPercent ?? 8.9} onChange={onField} className={FIELD} />
              </Labeled>
              <Labeled label="Subsidy (₹)">
                <input type="number" name="subsidy" value={inputs.subsidy ?? 78000} onChange={onField} className={FIELD} />
              </Labeled>
              <Labeled label="Discount (₹)">
                <input type="number" name="discount" value={inputs.discount ?? 0} onChange={onField} className={FIELD} />
              </Labeled>
            </div>
          </Section>

          <Section title="Investment & Finance">
            <div className="flex rounded-lg bg-slate-100 p-1">
              {["Cash", "Loan"].map((ft) => (
                <button
                  key={ft}
                  onClick={() => setInputs((prev) => (prev ? { ...prev, financingType: ft } : prev))}
                  className={`flex-1 rounded py-1.5 text-sm font-semibold ${
                    inputs.financingType === ft ? "bg-white text-brand-green shadow" : "text-slate-500"
                  }`}
                >
                  {ft === "Cash" ? "Cash / Self" : "Bank Loan"}
                </button>
              ))}
            </div>
            {inputs.financingType === "Loan" && (
              <div className="mt-3 space-y-3 rounded-lg border border-brand-green/20 bg-brand-green/5 p-3">
                <Labeled label="Loan Amount (₹)">
                  <input type="number" name="loanAmount" value={inputs.loanAmount} onChange={onField} className={FIELD} />
                </Labeled>
                <div className="grid grid-cols-2 gap-3">
                  <Labeled label="Interest (%)">
                    <input type="number" step="0.1" name="interestRate" value={inputs.interestRate} onChange={onField} className={FIELD} />
                  </Labeled>
                  <Labeled label="Tenure (Yrs)">
                    <input type="number" name="tenure" value={inputs.tenure} onChange={onField} className={FIELD} />
                  </Labeled>
                </div>
              </div>
            )}
          </Section>
        </div>

        {/* Live dashboard */}
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard label="Final Cost" value={formatLakhs(results.finalCost)} hint="Matches Proposal Engine" color="text-ink" />
            <KpiCard label="Year 1 Savings" value={formatLakhs(results.annualSavingsYear1)} hint="Reduces electricity bill" color="text-brand-green" />
            <KpiCard label="Payback Period" value={`${results.paybackPeriod} yr`} hint="Time to recover cost" color="text-brand-cyan" />
            <KpiCard label="Project ROI" value={`${results.roiPercentage.toFixed(1)}%`} hint="25-yr return" color="text-brand-green" />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* CAPEX breakdown */}
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h3 className="mb-4 font-bold text-ink">CAPEX Breakdown</h3>
              <table className="w-full text-sm">
                <tbody>
                  <CapexRow color="bg-brand-green" label="Solar Modules (55%)" value={formatINR(results.capexBreakdown.modules)} />
                  <CapexRow color="bg-brand-cyan" label="Inverter (20%)" value={formatINR(results.capexBreakdown.inverter)} />
                  <CapexRow color="bg-amber-500" label="Structure (10%)" value={formatINR(results.capexBreakdown.structure)} />
                  <CapexRow color="bg-slate-400" label="BOS + Install (15%)" value={formatINR(results.capexBreakdown.bosInstall)} />
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200">
                    <td className="py-2 font-bold text-ink">Final Cost</td>
                    <td className="py-2 text-right font-bold text-brand-green">{formatINR(results.finalCost)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Cashflow chart */}
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-bold text-ink">
                  <TrendingUpIcon className="h-5 w-5 text-brand-green" /> 25-Year Cumulative Cashflow
                </h3>
                <span className="rounded border border-slate-200 px-2 py-1 text-xs text-muted">
                  Lifetime Profit:{" "}
                  <strong className="text-brand-green">{formatLakhs(results.netProfit25Yrs)}</strong>
                </span>
              </div>
              <div className="relative flex h-56 items-end gap-1 pt-6">
                <div className="absolute left-0 right-0 z-0 h-px bg-slate-300" style={{ bottom: "25%" }} />
                {results.cashflowData.map((d, i) => {
                  const isPos = d.cumulative >= 0;
                  const heightPct = (Math.abs(d.cumulative) / range) * 100 * 0.75;
                  return (
                    <div key={i} className="group relative flex h-full w-full flex-col justify-end" title={`Year ${d.year}: ${formatINR(d.cumulative)}`}>
                      <div
                        className={`absolute w-full ${isPos ? "bottom-[25%] rounded-t-sm bg-brand-green" : "top-[75%] rounded-b-sm bg-rose-400"}`}
                        style={{ height: `${heightPct}%` }}
                      />
                      {(i === 0 || (i + 1) % 5 === 0) && (
                        <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-medium text-slate-400">
                          Y{d.year}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Financing box */}
            {inputs.financingType === "Loan" ? (
              <div className="rounded-2xl bg-gradient-to-br from-ink to-ink-2 p-6 text-white shadow-sm">
                <h3 className="mb-4 font-bold">Loan Feasibility</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-400">Monthly EMI</p>
                    <p className="text-2xl font-extrabold text-amber-400">{formatINR(results.emi)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-400">Monthly Savings</p>
                    <p className="text-2xl font-extrabold text-brand-green">{formatINR(results.annualSavingsYear1 / 12)}</p>
                  </div>
                  <div className="col-span-2 border-t border-slate-700 pt-2 text-sm">
                    {results.annualSavingsYear1 / 12 > results.emi ? (
                      <span className="font-medium text-brand-green">Cashflow positive from Month 1!</span>
                    ) : (
                      <span className="font-medium text-amber-400">
                        Net out of pocket: {formatINR(results.emi - results.annualSavingsYear1 / 12)}/mo.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col justify-center rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <h3 className="mb-2 font-bold text-ink">Self-Financed Project</h3>
                <p className="text-sm text-muted">
                  100% upfront cash avoids interest costs, maximizing lifetime ROI to{" "}
                  <strong className="text-brand-green">{results.roiPercentage.toFixed(1)}%</strong> and
                  minimizing payback.
                </p>
              </div>
            )}

            {/* OPEX & generation */}
            <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
              <div>
                <p className="text-sm font-medium text-muted">Year 1 OPEX</p>
                <p className="text-xl font-extrabold text-ink">{formatINR(results.opexAnnual)}</p>
                <p className="mt-1 text-xs text-slate-400">AMC, cleaning & insurance</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted">Annual Generation</p>
                <p className="text-xl font-extrabold text-ink">
                  {results.annualGenerationKwh.toLocaleString("en-IN")}{" "}
                  <span className="text-sm font-normal text-muted">kWh</span>
                </p>
                <p className="mt-1 text-xs text-slate-400">{inputs.generation} units/kW/day</p>
              </div>
              <div className="col-span-2 border-t border-slate-100 pt-3 text-sm text-muted">
                Offsets ~<strong className="text-brand-green">{Number(results.co2Savings).toLocaleString("en-IN")} kg</strong> of CO₂ annually.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="border-b border-slate-100 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
    </div>
  );
}

function KpiCard({ label, value, hint, color }: { label: string; value: string; hint: string; color: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <p className="mb-1 text-sm font-medium text-muted">{label}</p>
      <h3 className={`text-2xl font-extrabold ${color}`}>{value}</h3>
      <p className="mt-2 text-xs text-slate-400">{hint}</p>
    </div>
  );
}

function CapexRow({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <tr className="border-b border-slate-100">
      <td className="flex items-center gap-2 py-3 text-muted">
        <span className={`h-3 w-3 rounded-full ${color}`} /> {label}
      </td>
      <td className="py-3 text-right font-medium text-ink">{value}</td>
    </tr>
  );
}
