"use client";

import type { BoqInputs, BoqItem } from "@/lib/boq";
import { ArrowLeftIcon, DownloadIcon, CheckCircleIcon, MapPinIcon, UserIcon } from "./icons";

export default function BoqReport({
  inputs,
  items,
  onBack,
}: {
  inputs: BoqInputs;
  items: BoqItem[];
  onBack: () => void;
}) {
  const materialCost = items.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0);
  const additional =
    Number(inputs.labourCost) + Number(inputs.freightCost) + Number(inputs.extraStructureCost);
  const totalCost = materialCost + additional;
  const gst = Math.round(totalCost * 0.138);
  const finalPrice = totalCost + gst;
  const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
  const today = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #boq-report, #boq-report * { visibility: visible; }
          #boq-report { position: absolute; left: 0; top: 0; width: 100%; }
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
        id="boq-report"
        className="overflow-hidden rounded-3xl border border-slate-200 bg-white"
      >
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 bg-ink p-8 text-white md:flex-row md:p-12">
          <div>
            {inputs.companyLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={inputs.companyLogo}
                alt="Company logo"
                className="mb-6 h-20 w-auto max-w-[220px] object-contain"
              />
            ) : (
              <div className="mb-6 text-2xl font-extrabold">
                Star<span style={{ color: "#22b85a" }}>edge</span>
              </div>
            )}
            <h1 className="text-3xl font-extrabold leading-tight">
              Solar PV System
              <br />
              Proposal &amp; BOQ
            </h1>
            <div className="mt-4 inline-block rounded-full bg-white/10 px-4 py-1 text-xs font-bold uppercase tracking-widest text-[#34d399]">
              ID: SE-BOQ-{today.replace(/\s/g, "").slice(-6)}
            </div>
          </div>
          <div className="flex flex-col justify-end gap-2 text-sm font-semibold text-slate-300 md:text-right">
            <span className="flex items-center gap-2 md:justify-end">
              <UserIcon className="h-4 w-4 text-brand-green" /> {inputs.customerName || "—"}
            </span>
            <span className="flex items-center gap-2 md:justify-end">
              <MapPinIcon className="h-4 w-4 text-brand-green" /> {inputs.location || "—"}
            </span>
            <span className="md:text-right">{today}</span>
          </div>
        </div>

        {/* Body */}
        <div className="p-8 md:p-12">
          <div className="mb-12 grid grid-cols-2 gap-6 border-b border-slate-100 pb-10 md:grid-cols-4">
            <Highlight label="System Size" value={`${inputs.systemSize} kWp`} />
            <Highlight label="Project Type" value={inputs.projectType} />
            <Highlight
              label="Est. Generation"
              value={`${Math.round(inputs.systemSize * 4 * 365).toLocaleString("en-IN")} kWh/Yr`}
            />
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Status
              </p>
              <p className="flex items-center gap-2 text-lg font-extrabold text-brand-green">
                <CheckCircleIcon className="h-5 w-5" /> Verified BOQ
              </p>
            </div>
          </div>

          <h3 className="mb-6 text-xl font-extrabold text-ink">Bill of Quantities (BOQ)</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-y border-slate-100 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <th className="px-4 py-4 font-bold">Description</th>
                  <th className="px-4 py-4 font-bold">Make / Spec</th>
                  <th className="px-4 py-4 text-center font-bold">Qty</th>
                  <th className="px-4 py-4 text-right font-bold">Unit Price</th>
                  <th className="px-4 py-4 text-right font-bold">Total (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-4 text-sm font-bold text-ink">{item.name}</td>
                    <td className="px-4 py-4 text-sm font-medium text-slate-600">{item.brand}</td>
                    <td className="px-4 py-4 text-center text-sm font-bold text-ink">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-4 py-4 text-right text-sm text-slate-600">{inr(item.unitPrice)}</td>
                    <td className="px-4 py-4 text-right text-sm font-bold text-ink">
                      {inr(item.quantity * item.unitPrice)}
                    </td>
                  </tr>
                ))}
                {inputs.labourCost > 0 && (
                  <ChargeRow label="Labour & Installation" spec="Service" amount={inputs.labourCost} inr={inr} />
                )}
                {inputs.freightCost > 0 && (
                  <ChargeRow label="Freight & Transport" spec="Logistics" amount={inputs.freightCost} inr={inr} />
                )}
                {inputs.extraStructureCost > 0 && (
                  <ChargeRow
                    label="Custom Structure Fabrication"
                    spec="Site Work"
                    amount={inputs.extraStructureCost}
                    inr={inr}
                  />
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50">
                  <td colSpan={4} className="px-4 py-4 text-right font-bold text-slate-600">
                    Material + Service Cost
                  </td>
                  <td className="px-4 py-4 text-right font-extrabold text-ink">{inr(totalCost)}</td>
                </tr>
                <tr>
                  <td colSpan={4} className="px-4 py-4 text-right font-bold text-slate-600">
                    GST (Applicable Extra)
                  </td>
                  <td className="px-4 py-4 text-right font-bold text-slate-600">{inr(gst)}</td>
                </tr>
                <tr className="border-t-2 border-brand-green bg-brand-green/10">
                  <td colSpan={4} className="px-4 py-6 text-right text-xl font-extrabold text-ink">
                    Total Project Value
                  </td>
                  <td className="px-4 py-6 text-right text-2xl font-extrabold text-brand-green">
                    {inr(finalPrice)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="mt-12 rounded-2xl border border-slate-100 bg-slate-50 p-8">
            <h4 className="mb-4 text-sm font-extrabold uppercase tracking-widest text-ink">
              Standard Terms &amp; Conditions
            </h4>
            <ul className="grid gap-3 text-xs font-semibold text-slate-600 md:grid-cols-2">
              {[
                "Quote valid for 7 days from date of issue.",
                "50% advance with order confirmation.",
                "Delivery within 15–20 days of material order.",
                "Site clearance & access to be provided by client.",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-green" /> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-8 py-6">
          <div className="text-lg font-extrabold text-ink">
            Star<span className="text-gradient">edge</span>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Generated via Staredge Engineering Tool
          </p>
        </div>
      </div>
    </div>
  );
}

function Highlight({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">{label}</p>
      <p className="text-2xl font-extrabold text-ink">{value}</p>
    </div>
  );
}

function ChargeRow({
  label,
  spec,
  amount,
  inr,
}: {
  label: string;
  spec: string;
  amount: number;
  inr: (n: number) => string;
}) {
  return (
    <tr className="bg-slate-50/50">
      <td className="px-4 py-4 text-sm font-bold text-ink">{label}</td>
      <td className="px-4 py-4 text-sm text-slate-600">{spec}</td>
      <td className="px-4 py-4 text-center text-sm font-bold text-ink">1</td>
      <td className="px-4 py-4 text-right text-sm text-slate-600">{inr(amount)}</td>
      <td className="px-4 py-4 text-right text-sm font-bold text-ink">{inr(amount)}</td>
    </tr>
  );
}
