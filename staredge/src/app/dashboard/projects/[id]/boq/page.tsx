"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  calculateBoq,
  buildDefaultBoqInputs,
  computeMaterialCost,
  COMMON_MODULE_WATTAGES,
  COMMON_CABLE_SQMM,
  type BoqInputs,
  type BoqItem,
} from "@/lib/boq";
import {
  getProject,
  getWorkspace,
  saveWorkspace,
  buildQuotationFromBoq,
  type Project,
} from "@/lib/dashboardApi";
import BoqReport from "@/components/dashboard/BoqReport";
import BoqBrandSelector from "@/components/dashboard/BoqBrandSelector";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BoxIcon,
  EditIcon,
  RupeeIcon,
  PlusIcon,
  TrashIcon,
  CheckIcon,
  DownloadIcon,
  SaveIcon,
  LoaderIcon,
} from "@/components/dashboard/icons";

const FIELD =
  "w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
const LABEL = "mb-1.5 block text-sm font-bold text-ink";

// Build a quotation snapshot from BOQ so it flows into the project value.
function syncQuotation(inputs: BoqInputs, items: BoqItem[]) {
  const { lineItems, subtotal, gst, total } = buildQuotationFromBoq(inputs, items);
  return { lineItems, subtotal, gst, total, notes: "", updatedAt: new Date().toISOString() };
}

export default function BoqToolPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [inputs, setInputs] = useState<BoqInputs | null>(null);
  const [items, setItems] = useState<BoqItem[]>([]);
  const [step, setStep] = useState(1);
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
        if (ws.data.boq?.inputs) {
          setInputs(ws.data.boq.inputs);
          setItems(ws.data.boq.items || []);
          if ((ws.data.boq.items || []).length > 0) setStep(2);
        } else {
          setInputs(buildDefaultBoqInputs(p));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const totalCost = useMemo(() => computeMaterialCost(items), [items]);

  if (loading || !inputs || !project) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
        <p className="text-sm font-semibold">Loading BOQ tool...</p>
      </div>
    );
  }

  const onField = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setInputs((prev) =>
      prev ? { ...prev, [name]: type === "number" ? parseFloat(value) || 0 : value } : prev
    );
  };

  const onLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () =>
      setInputs((prev) => (prev ? { ...prev, companyLogo: reader.result as string } : prev));
    reader.readAsDataURL(file);
  };

  const generate = () => {
    setItems(calculateBoq(inputs));
    setStep(2);
  };

  const updateItem = <K extends keyof BoqItem>(itemId: string, field: K, value: BoqItem[K]) =>
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, [field]: value } : it)));

  const removeItem = (itemId: string) =>
    setItems((prev) => prev.filter((it) => it.id !== itemId));

  const addItem = () =>
    setItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        category: "Custom",
        name: "New Item",
        quantity: 1,
        unit: "Nos",
        brand: "",
        unitPrice: 0,
      },
    ]);

  const handleSave = async () => {
    try {
      setSaving(true);
      const finalItems = items.length ? items : calculateBoq(inputs);
      const quotation = syncQuotation(inputs, finalItems);
      await saveWorkspace(id, {
        boq: {
          inputs,
          items: finalItems,
          totalAmount: quotation.subtotal,
          updatedAt: new Date().toISOString(),
        },
        quotation,
      });
      router.push(`/dashboard/projects/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setSaving(false);
    }
  };

  if (view === "report") {
    return (
      <BoqReport
        inputs={inputs}
        items={items.length ? items : calculateBoq(inputs)}
        onBack={() => setView("app")}
      />
    );
  }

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
        <h2 className="text-lg font-extrabold text-ink">BOQ Generator</h2>
        <button onClick={handleSave} disabled={saving} className="btn-primary text-sm disabled:opacity-60">
          {saving ? <LoaderIcon className="h-4 w-4" /> : <SaveIcon className="h-4 w-4" />}
          Save &amp; Update Quotation
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Stepper */}
      <div className="flex items-center justify-center gap-3">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-3">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold transition ${
                step >= s ? "bg-brand-green text-white" : "bg-slate-200 text-slate-400"
              }`}
            >
              {s}
            </div>
            {s < 3 && <div className={`h-1 w-12 rounded ${step > s ? "bg-brand-green" : "bg-slate-200"}`} />}
          </div>
        ))}
      </div>

      {/* STEP 1 — Inputs */}
      {step === 1 && (
        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
          <div className="p-6 md:p-10">
            <div className="mb-8 flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-green/10 text-brand-green">
                <EditIcon className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-ink">Project Input Form</h2>
                <p className="text-sm text-muted">
                  Define your system requirements to generate the material list.
                </p>
              </div>
            </div>

            <div className="grid gap-8 md:grid-cols-2">
              <div className="space-y-5">
                <div>
                  <label className={LABEL}>Customer Name</label>
                  <input name="customerName" value={inputs.customerName} onChange={onField} className={FIELD} />
                </div>
                <div>
                  <label className={LABEL}>Site Location</label>
                  <input name="location" value={inputs.location} onChange={onField} className={FIELD} />
                </div>
                <div>
                  <label className={LABEL}>System Size (kW)</label>
                  <input
                    type="number"
                    name="systemSize"
                    value={inputs.systemSize}
                    onChange={onField}
                    className={FIELD}
                  />
                </div>
                <div>
                  <label className={LABEL}>Company Logo (for PDF)</label>
                  <div className="flex items-center gap-4">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={onLogo}
                      className="w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-brand-green/10 file:px-4 file:py-2 file:text-sm file:font-bold file:text-brand-green"
                    />
                    {inputs.companyLogo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={inputs.companyLogo}
                        alt="Logo"
                        className="h-14 w-14 rounded-xl border border-slate-200 object-contain"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <label className={LABEL}>Project Type</label>
                  <select name="projectType" value={inputs.projectType} onChange={onField} className={FIELD}>
                    <option>Residential</option>
                    <option>Commercial</option>
                    <option>Industrial</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL}>Roof / Mounting Type</label>
                  <select name="roofType" value={inputs.roofType} onChange={onField} className={FIELD}>
                    <option value="RCC">RCC Flat Roof</option>
                    <option value="Metal Shed">Metal Shed</option>
                    <option value="Ground Mount">Ground Mount</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL}>Module Wattage (Wp)</label>
                  <input
                    type="number"
                    name="moduleWattage"
                    value={inputs.moduleWattage}
                    onChange={onField}
                    list="wattages"
                    className={FIELD}
                  />
                  <datalist id="wattages">
                    {COMMON_MODULE_WATTAGES.map((w) => (
                      <option key={w} value={w} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className={LABEL}>Inverter Capacity (kW)</label>
                  <input
                    type="number"
                    name="inverterKw"
                    value={inputs.inverterKw ?? inputs.systemSize}
                    onChange={onField}
                    className={FIELD}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL}>DC Cable (sqmm)</label>
                    <input
                      type="number"
                      name="dcCableSqmm"
                      value={inputs.dcCableSqmm ?? 4}
                      onChange={onField}
                      list="sqmm"
                      className={FIELD}
                    />
                  </div>
                  <div>
                    <label className={LABEL}>AC Cable (sqmm)</label>
                    <input
                      type="number"
                      name="acCableSqmm"
                      value={inputs.acCableSqmm ?? 6}
                      onChange={onField}
                      list="sqmm"
                      className={FIELD}
                    />
                  </div>
                  <datalist id="sqmm">
                    {COMMON_CABLE_SQMM.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>

            <div className="mt-10 flex justify-end">
              <button onClick={generate} className="btn-primary">
                Generate Smart BOQ <ArrowRightIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2 — Material list */}
      {step === 2 && (
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:p-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-green/10 text-brand-green">
                <BoxIcon className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-ink">Smart Material List</h2>
                <p className="text-sm text-muted">
                  Verify brands, quantities and prices for your {inputs.systemSize}kW project.
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Est. Material Cost
              </p>
              <p className="text-2xl font-extrabold text-brand-green">
                ₹{totalCost.toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase text-slate-500">
                  <th className="pb-3 font-bold">Item</th>
                  <th className="pb-3 font-bold">Brand / Spec</th>
                  <th className="pb-3 text-center font-bold">Qty</th>
                  <th className="pb-3 font-bold">Unit</th>
                  <th className="pb-3 text-right font-bold">Unit Price</th>
                  <th className="pb-3 text-right font-bold">Total</th>
                  <th className="pb-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-3 pr-3 align-top">
                      <input
                        value={item.name}
                        onChange={(e) => updateItem(item.id, "name", e.target.value)}
                        className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 font-bold text-ink focus:border-slate-200 focus:bg-white"
                      />
                      <p className="ml-2 mt-1 text-[10px] font-bold uppercase text-slate-400">
                        {item.category}
                      </p>
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <BoqBrandSelector
                        category={item.category}
                        value={item.brand}
                        onChange={(v) => updateItem(item.id, "brand", v)}
                      />
                    </td>
                    <td className="py-3 text-center align-top">
                      <input
                        type="number"
                        value={item.quantity}
                        min={0}
                        step="any"
                        onChange={(e) => updateItem(item.id, "quantity", parseFloat(e.target.value) || 0)}
                        className="w-20 rounded-lg border border-slate-200 px-2 py-2 text-center text-sm font-bold text-ink focus:border-brand-green focus:outline-none"
                      />
                    </td>
                    <td className="py-3 align-top">
                      <input
                        value={item.unit}
                        onChange={(e) => updateItem(item.id, "unit", e.target.value)}
                        className="w-16 rounded-lg border border-slate-200 px-2 py-2 text-xs font-bold text-slate-500 focus:border-brand-green focus:outline-none"
                      />
                    </td>
                    <td className="py-3 text-right align-top">
                      <div className="flex items-center justify-end gap-1">
                        <span className="text-xs text-slate-400">₹</span>
                        <input
                          type="number"
                          value={item.unitPrice}
                          min={0}
                          step="any"
                          onChange={(e) =>
                            updateItem(item.id, "unitPrice", parseFloat(e.target.value) || 0)
                          }
                          className="w-28 rounded-lg border border-slate-200 px-2 py-2 text-right font-bold text-ink focus:border-brand-green focus:outline-none"
                        />
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-3 text-right align-top font-extrabold text-ink">
                      ₹{(item.quantity * item.unitPrice).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pl-2 text-right align-top">
                      <button
                        onClick={() => removeItem(item.id)}
                        className="rounded-lg p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-500"
                        aria-label="Remove"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            onClick={addItem}
            className="mt-6 inline-flex items-center gap-2 rounded-xl border border-brand-green/20 bg-brand-green/10 px-5 py-3 text-sm font-bold text-brand-green hover:bg-brand-green/15"
          >
            <PlusIcon className="h-4 w-4" /> Add Item
          </button>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6">
            <button
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
            >
              <ArrowLeftIcon className="h-4 w-4" /> Previous
            </button>
            <button
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-bold text-white hover:bg-ink-2"
            >
              Pricing &amp; Margins <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 — Commercial summary */}
      {step === 3 && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:p-10">
            <div className="mb-8 flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-green/10 text-brand-green">
                <RupeeIcon className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-ink">Commercial Summary</h2>
                <p className="text-sm text-muted">Fine-tune additional charges and review margins.</p>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
                <p className="mb-3 text-xs font-bold uppercase text-slate-400">Total Material Cost</p>
                <p className="text-3xl font-extrabold text-ink">₹{totalCost.toLocaleString("en-IN")}</p>
                <p className="mt-3 flex justify-between text-sm font-bold text-slate-500">
                  <span>GST (13.8% approx)</span>
                  <span>₹{Math.round(totalCost * 0.138).toLocaleString("en-IN")}</span>
                </p>
              </div>
              <div className="rounded-3xl border border-brand-green/20 bg-brand-green/10 p-6">
                <p className="mb-3 text-xs font-bold uppercase text-brand-green">Target Selling Price</p>
                <p className="text-3xl font-extrabold text-ink">
                  ₹{Math.round(totalCost * 1.3).toLocaleString("en-IN")}
                </p>
                <p className="mt-3 flex justify-between text-sm font-bold text-slate-500">
                  <span>Est. Profit (30%)</span>
                  <span className="text-brand-green">
                    ₹{Math.round(totalCost * 0.3).toLocaleString("en-IN")}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-8 rounded-3xl border-2 border-dashed border-slate-200 p-6">
              <h4 className="mb-5 flex items-center gap-2 font-extrabold text-ink">
                <PlusIcon className="h-4 w-4 text-brand-green" /> Additional Charges
              </h4>
              <div className="grid gap-5 md:grid-cols-3">
                {[
                  ["labourCost", "Labour & Installation"],
                  ["freightCost", "Freight & Transport"],
                  ["extraStructureCost", "Structure Fabric (local)"],
                ].map(([name, label]) => (
                  <div key={name}>
                    <label className="mb-2 block text-[11px] font-bold uppercase text-slate-400">
                      {label}
                    </label>
                    <input
                      type="number"
                      name={name}
                      value={inputs[name as keyof BoqInputs] as number}
                      onChange={onField}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-bold focus:border-brand-green focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6">
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
              >
                <ArrowLeftIcon className="h-4 w-4" /> Previous
              </button>
              <button onClick={() => setView("report")} className="btn-primary">
                Generate Report <DownloadIcon className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl bg-ink p-6 text-white shadow-lg">
              <h3 className="mb-5 border-b border-white/10 pb-3 font-extrabold">Project Summary</h3>
              <dl className="space-y-3 text-sm">
                <Row label="Capacity" value={`${inputs.systemSize} kW`} />
                <Row
                  label="Module"
                  value={`${items.find((i) => i.category === "Modules")?.brand || "—"} ${inputs.moduleWattage}W`}
                />
                <Row label="Inverter" value={items.find((i) => i.category === "Inverter")?.brand || "—"} />
                <Row label="Mounting" value={inputs.roofType} />
              </dl>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
              <h3 className="mb-3 font-extrabold text-ink">Next Steps</h3>
              <p className="mb-4 text-sm leading-relaxed text-muted">
                Generate the report to preview a branded BOQ, then Save to update this project&apos;s
                quotation.
              </p>
              {["MNRE compliant list", "Branded PDF output"].map((t) => (
                <div key={t} className="flex items-center gap-2 text-xs font-bold text-brand-green">
                  <CheckIcon className="h-4 w-4" /> {t}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-sm font-bold text-slate-400">{label}</dt>
      <dd className="max-w-[160px] truncate text-right text-xs font-extrabold">{value}</dd>
    </div>
  );
}
