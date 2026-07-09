"use client";

import { useMemo, useRef, useState } from "react";
import {
  saveSurvey,
  completeSurvey,
  MEDIA_CATEGORIES,
  OBSTACLE_TYPES,
  ROOF_ACCESSIBILITY,
  ROOF_CONDITIONS,
  SURVEY_PHASES,
  SURVEY_PROJECT_TYPES,
  SURVEY_ROOF_TYPES,
  missingMandatory,
  type ChecklistItem,
  type MediaCategory,
  type SiteSurvey,
  type SurveyMedia,
  type SurveyObstacle,
} from "@/lib/surveyApi";
import SignaturePad from "./SignaturePad";
import {
  LoaderIcon,
  SaveIcon,
  MapPinIcon,
  PlusIcon,
  TrashIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
} from "@/components/dashboard/icons";

const FIELD =
  "w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
const LABEL = "mb-1.5 block text-xs font-bold text-muted";

// Downscale + compress an image file to a JPEG data URL so the survey document
// stays well under the 10 MB JSON limit even with many photos.
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type.startsWith("video")) {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1280;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="font-bold text-ink">{title}</h3>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export default function SurveyForm({
  survey,
  onChange,
  onCompleted,
}: {
  survey: SiteSurvey;
  onChange: (s: SiteSurvey) => void;
  onCompleted?: (s: SiteSurvey) => void;
}) {
  const [form, setForm] = useState<SiteSurvey>(survey);
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadCategory = useRef<MediaCategory>("Roof");

  const readOnly = form.status === "Completed" || form.status === "Cancelled" || form.status === "Skipped";

  // Generic nested setter: set("customer", "name", value).
  const setField = <K extends keyof SiteSurvey>(section: K, key: string, value: unknown) => {
    setForm((f) => ({ ...f, [section]: { ...(f[section] as object), [key]: value } }));
  };
  const num = (v: string) => (v === "" ? null : Number(v));

  // Auto-tick checklist items as their evidence lands, so engineers aren't
  // fighting the mandatory gate (they can still toggle manually).
  const autoChecklist = (f: SiteSurvey): ChecklistItem[] => {
    const hasCat = (c: string) => f.media.some((m) => m.category === c);
    const derived: Record<string, boolean> = {
      electricityBill: Boolean(f.electrical.billAmount) || hasCat("Meter"),
      roofPhotos: hasCat("Roof"),
      roofMeasurements: Boolean(f.roofMeasurements.length && f.roofMeasurements.width),
      customerSignature: Boolean(f.signatures.customer?.dataUrl),
      gpsCaptured: f.gps.latitude != null && f.gps.longitude != null,
      meterPhoto: hasCat("Meter"),
      panelPhoto: hasCat("Electrical Panel"),
      obstacleDetails: f.obstacles.length > 0,
    };
    return f.checklist.map((c) =>
      derived[c.key] !== undefined ? { ...c, done: c.done || derived[c.key] } : c
    );
  };

  const captureGps = () => {
    if (!navigator.geolocation) {
      setMsg({ tone: "err", text: "Geolocation not supported on this device." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        setForm((f) => ({
          ...f,
          gps: {
            latitude: Number(p.coords.latitude.toFixed(6)),
            longitude: Number(p.coords.longitude.toFixed(6)),
            capturedAt: new Date().toISOString(),
          },
        })),
      () => setMsg({ tone: "err", text: "Could not read GPS. Enter coordinates manually." }),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const added: SurveyMedia[] = [];
    for (const file of Array.from(files)) {
      try {
        const url = await fileToDataUrl(file);
        added.push({
          name: file.name,
          url,
          type: file.type.startsWith("video") ? "video" : "image",
          category: uploadCategory.current,
        });
      } catch {
        /* skip unreadable file */
      }
    }
    setForm((f) => ({ ...f, media: [...f.media, ...added] }));
  };

  const removeMedia = (idx: number) =>
    setForm((f) => ({ ...f, media: f.media.filter((_, i) => i !== idx) }));

  const addObstacle = () =>
    setForm((f) => ({
      ...f,
      obstacles: [...f.obstacles, { type: "Water Tank", quantity: 1, size: "", location: "" }],
    }));
  const updateObstacle = (idx: number, patch: Partial<SurveyObstacle>) =>
    setForm((f) => ({
      ...f,
      obstacles: f.obstacles.map((o, i) => (i === idx ? { ...o, ...patch } : o)),
    }));
  const removeObstacle = (idx: number) =>
    setForm((f) => ({ ...f, obstacles: f.obstacles.filter((_, i) => i !== idx) }));

  const toggleChecklist = (key: string) =>
    setForm((f) => ({
      ...f,
      checklist: f.checklist.map((c) => (c.key === key ? { ...c, done: !c.done } : c)),
    }));

  const persist = async (): Promise<SiteSurvey | null> => {
    const withChecklist = { ...form, checklist: autoChecklist(form) };
    setForm(withChecklist);
    try {
      setSaving(true);
      setMsg(null);
      const saved = await saveSurvey(form._id, {
        customer: withChecklist.customer,
        gps: withChecklist.gps,
        site: withChecklist.site,
        electrical: withChecklist.electrical,
        roofMeasurements: withChecklist.roofMeasurements,
        obstacles: withChecklist.obstacles,
        structural: withChecklist.structural,
        existingElectrical: withChecklist.existingElectrical,
        media: withChecklist.media,
        notes: withChecklist.notes,
        checklist: withChecklist.checklist,
        signatures: withChecklist.signatures,
      });
      setForm(saved);
      onChange(saved);
      setMsg({ tone: "ok", text: "Survey saved." });
      return saved;
    } catch (err) {
      setMsg({ tone: "err", text: err instanceof Error ? err.message : "Save failed" });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const complete = async () => {
    const saved = await persist();
    if (!saved) return;
    const remaining = missingMandatory(saved);
    if (remaining.length) {
      setMsg({ tone: "err", text: `Complete mandatory items first: ${remaining.join(", ")}` });
      return;
    }
    try {
      setCompleting(true);
      const done = await completeSurvey(form._id);
      setForm(done);
      onChange(done);
      onCompleted?.(done);
      setMsg({ tone: "ok", text: "Survey completed." });
    } catch (err) {
      setMsg({ tone: "err", text: err instanceof Error ? err.message : "Could not complete survey" });
    } finally {
      setCompleting(false);
    }
  };

  const previewChecklist = useMemo(() => autoChecklist(form), [form]);
  const remaining = previewChecklist.filter((c) => c.mandatory && !c.done);

  return (
    <div className="space-y-5">
      {msg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            msg.tone === "ok"
              ? "border-brand-green/25 bg-brand-green/10 text-brand-green"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Customer Details */}
      <Section title="Customer Details" hint="Who the installation is for.">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className={LABEL}>Customer Name</label>
            <input className={FIELD} disabled={readOnly} value={form.customer.name}
              onChange={(e) => setField("customer", "name", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Mobile Number</label>
            <input className={FIELD} disabled={readOnly} value={form.customer.mobile}
              onChange={(e) => setField("customer", "mobile", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Email</label>
            <input className={FIELD} disabled={readOnly} value={form.customer.email}
              onChange={(e) => setField("customer", "email", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Company Name</label>
            <input className={FIELD} disabled={readOnly} value={form.customer.companyName}
              onChange={(e) => setField("customer", "companyName", e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <label className={LABEL}>Installation Address</label>
            <input className={FIELD} disabled={readOnly} value={form.customer.address}
              onChange={(e) => setField("customer", "address", e.target.value)} />
          </div>
        </div>
      </Section>

      {/* GPS & Location */}
      <Section title="GPS & Location" hint="Auto-capture on site, or enter manually.">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className={LABEL}>Latitude</label>
            <input className={FIELD} disabled={readOnly} value={form.gps.latitude ?? ""}
              onChange={(e) => setField("gps", "latitude", num(e.target.value))} />
          </div>
          <div>
            <label className={LABEL}>Longitude</label>
            <input className={FIELD} disabled={readOnly} value={form.gps.longitude ?? ""}
              onChange={(e) => setField("gps", "longitude", num(e.target.value))} />
          </div>
          {!readOnly && (
            <button type="button" onClick={captureGps}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-green/30 bg-brand-green/10 px-4 py-2.5 text-sm font-semibold text-brand-green hover:bg-brand-green/20">
              <MapPinIcon className="h-4 w-4" /> Capture GPS
            </button>
          )}
          {form.gps.latitude != null && (
            <a className="text-xs font-semibold text-brand-blue underline" target="_blank" rel="noreferrer"
              href={`https://maps.google.com/?q=${form.gps.latitude},${form.gps.longitude}`}>
              View on map
            </a>
          )}
        </div>
      </Section>

      {/* Site Details */}
      <Section title="Site Details">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className={LABEL}>Project Type</label>
            <select className={FIELD} disabled={readOnly} value={form.site.projectType}
              onChange={(e) => setField("site", "projectType", e.target.value)}>
              {SURVEY_PROJECT_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL}>Roof Type</label>
            <select className={FIELD} disabled={readOnly} value={form.site.roofType}
              onChange={(e) => setField("site", "roofType", e.target.value)}>
              {SURVEY_ROOF_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL}>Roof Accessibility</label>
            <select className={FIELD} disabled={readOnly} value={form.site.roofAccessibility}
              onChange={(e) => setField("site", "roofAccessibility", e.target.value)}>
              {ROOF_ACCESSIBILITY.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL}>Roof Height (m)</label>
            <input type="number" className={FIELD} disabled={readOnly} value={form.site.roofHeight ?? ""}
              onChange={(e) => setField("site", "roofHeight", num(e.target.value))} />
          </div>
          <div>
            <label className={LABEL}>Number of Floors</label>
            <input type="number" className={FIELD} disabled={readOnly} value={form.site.numberOfFloors ?? ""}
              onChange={(e) => setField("site", "numberOfFloors", num(e.target.value))} />
          </div>
        </div>
      </Section>

      {/* Electrical Information */}
      <Section title="Electrical Information">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className={LABEL}>Connected Load (kW)</label>
            <input type="number" className={FIELD} disabled={readOnly} value={form.electrical.connectedLoad ?? ""}
              onChange={(e) => setField("electrical", "connectedLoad", num(e.target.value))} />
          </div>
          <div>
            <label className={LABEL}>Monthly Consumption (kWh)</label>
            <input type="number" className={FIELD} disabled={readOnly} value={form.electrical.monthlyConsumption ?? ""}
              onChange={(e) => setField("electrical", "monthlyConsumption", num(e.target.value))} />
          </div>
          <div>
            <label className={LABEL}>Bill Amount (₹)</label>
            <input type="number" className={FIELD} disabled={readOnly} value={form.electrical.billAmount ?? ""}
              onChange={(e) => setField("electrical", "billAmount", num(e.target.value))} />
          </div>
          <div>
            <label className={LABEL}>Meter Number</label>
            <input className={FIELD} disabled={readOnly} value={form.electrical.meterNumber}
              onChange={(e) => setField("electrical", "meterNumber", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Utility / DISCOM</label>
            <input className={FIELD} disabled={readOnly} value={form.electrical.discom}
              onChange={(e) => setField("electrical", "discom", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Connection Type</label>
            <input className={FIELD} disabled={readOnly} value={form.electrical.connectionType}
              onChange={(e) => setField("electrical", "connectionType", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Phase</label>
            <select className={FIELD} disabled={readOnly} value={form.electrical.phase}
              onChange={(e) => setField("electrical", "phase", e.target.value)}>
              {SURVEY_PHASES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL}>Sanctioned Load (kW)</label>
            <input type="number" className={FIELD} disabled={readOnly} value={form.electrical.sanctionedLoad ?? ""}
              onChange={(e) => setField("electrical", "sanctionedLoad", num(e.target.value))} />
          </div>
        </div>
      </Section>

      {/* Roof Measurements */}
      <Section title="Roof Measurements">
        <div className="grid gap-4 md:grid-cols-3">
          {([
            ["length", "Roof Length (m)"],
            ["width", "Roof Width (m)"],
            ["totalArea", "Total Roof Area (m²)"],
            ["availableArea", "Available Area (m²)"],
            ["tilt", "Roof Tilt (°)"],
            ["azimuth", "Roof Azimuth (°)"],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label className={LABEL}>{label}</label>
              <input type="number" className={FIELD} disabled={readOnly}
                value={(form.roofMeasurements[key] as number | null) ?? ""}
                onChange={(e) => setField("roofMeasurements", key, num(e.target.value))} />
            </div>
          ))}
        </div>
      </Section>

      {/* Obstacles */}
      <Section title="Obstacle Information" hint="Water tanks, chimneys, AC units, trees, etc.">
        <div className="space-y-3">
          {form.obstacles.map((o, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 md:grid-cols-[1.2fr_0.6fr_1fr_1fr_auto]">
              <select className={FIELD} disabled={readOnly} value={o.type}
                onChange={(e) => updateObstacle(idx, { type: e.target.value })}>
                {OBSTACLE_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <input type="number" className={FIELD} disabled={readOnly} placeholder="Qty" value={o.quantity}
                onChange={(e) => updateObstacle(idx, { quantity: Number(e.target.value) || 0 })} />
              <input className={FIELD} disabled={readOnly} placeholder="Size" value={o.size}
                onChange={(e) => updateObstacle(idx, { size: e.target.value })} />
              <input className={FIELD} disabled={readOnly} placeholder="Location" value={o.location}
                onChange={(e) => updateObstacle(idx, { location: e.target.value })} />
              {!readOnly && (
                <button type="button" onClick={() => removeObstacle(idx)}
                  className="flex items-center justify-center rounded-lg px-2 text-slate-400 hover:text-rose-600">
                  <TrashIcon className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          {!readOnly && (
            <button type="button" onClick={addObstacle}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-muted hover:border-brand-green/40 hover:text-brand-green">
              <PlusIcon className="h-4 w-4" /> Add Obstacle
            </button>
          )}
        </div>
      </Section>

      {/* Structural Assessment */}
      <Section title="Structural Assessment">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className={LABEL}>Roof Condition</label>
            <select className={FIELD} disabled={readOnly} value={form.structural.roofCondition}
              onChange={(e) => setField("structural", "roofCondition", e.target.value)}>
              {ROOF_CONDITIONS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL}>Roof Age (years)</label>
            <input type="number" className={FIELD} disabled={readOnly} value={form.structural.roofAge ?? ""}
              onChange={(e) => setField("structural", "roofAge", num(e.target.value))} />
          </div>
          <label className="flex items-center gap-2 pt-6 text-sm text-muted">
            <input type="checkbox" className="h-4 w-4 accent-brand-green" disabled={readOnly}
              checked={form.structural.cracksPresent}
              onChange={(e) => setField("structural", "cracksPresent", e.target.checked)} />
            Cracks Present
          </label>
          <div>
            <label className={LABEL}>Waterproofing Status</label>
            <input className={FIELD} disabled={readOnly} value={form.structural.waterproofing}
              onChange={(e) => setField("structural", "waterproofing", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Load Bearing Condition</label>
            <input className={FIELD} disabled={readOnly} value={form.structural.loadBearing}
              onChange={(e) => setField("structural", "loadBearing", e.target.value)} />
          </div>
          <div className="md:col-span-3">
            <label className={LABEL}>Structural Remarks</label>
            <textarea className={FIELD} rows={2} disabled={readOnly} value={form.structural.remarks}
              onChange={(e) => setField("structural", "remarks", e.target.value)} />
          </div>
        </div>
      </Section>

      {/* Existing Electrical Infrastructure */}
      <Section title="Existing Electrical Infrastructure">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className={LABEL}>Main Distribution Board</label>
            <input className={FIELD} disabled={readOnly} value={form.existingElectrical.mainDistributionBoard}
              onChange={(e) => setField("existingElectrical", "mainDistributionBoard", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>ACDB Location</label>
            <input className={FIELD} disabled={readOnly} value={form.existingElectrical.acdbLocation}
              onChange={(e) => setField("existingElectrical", "acdbLocation", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>DCDB Location</label>
            <input className={FIELD} disabled={readOnly} value={form.existingElectrical.dcdbLocation}
              onChange={(e) => setField("existingElectrical", "dcdbLocation", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Inverter Placement Area</label>
            <input className={FIELD} disabled={readOnly} value={form.existingElectrical.inverterArea}
              onChange={(e) => setField("existingElectrical", "inverterArea", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Cable Route Availability</label>
            <input className={FIELD} disabled={readOnly} value={form.existingElectrical.cableRoute}
              onChange={(e) => setField("existingElectrical", "cableRoute", e.target.value)} />
          </div>
          <div className="flex flex-col justify-center gap-2 pt-4">
            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" className="h-4 w-4 accent-brand-green" disabled={readOnly}
                checked={form.existingElectrical.earthingAvailable}
                onChange={(e) => setField("existingElectrical", "earthingAvailable", e.target.checked)} />
              Earthing Available
            </label>
            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" className="h-4 w-4 accent-brand-green" disabled={readOnly}
                checked={form.existingElectrical.lightningProtection}
                onChange={(e) => setField("existingElectrical", "lightningProtection", e.target.checked)} />
              Lightning Protection
            </label>
          </div>
        </div>
      </Section>

      {/* Photos & Media */}
      <Section title="Photos & Media" hint="Roof, elevation, meter, electrical panel, surroundings, drone & video.">
        {!readOnly && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <select
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              defaultValue="Roof"
              onChange={(e) => (uploadCategory.current = e.target.value as MediaCategory)}
            >
              {MEDIA_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <button type="button" onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-green/30 bg-brand-green/10 px-4 py-2 text-sm font-semibold text-brand-green hover:bg-brand-green/20">
              <PlusIcon className="h-4 w-4" /> Upload
            </button>
            <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple capture="environment"
              className="hidden" onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }} />
          </div>
        )}
        {form.media.length === 0 ? (
          <p className="text-sm text-slate-400">No media uploaded yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {form.media.map((m, idx) => (
              <div key={idx} className="group relative overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                {m.type === "video" ? (
                  <video src={m.url} className="h-28 w-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt={m.name} className="h-28 w-full object-cover" />
                )}
                <span className="absolute left-1 top-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {m.category}
                </span>
                {!readOnly && (
                  <button type="button" onClick={() => removeMedia(idx)}
                    className="absolute right-1 top-1 rounded-md bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100">
                    <TrashIcon className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Notes */}
      <Section title="Notes">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className={LABEL}>Engineer Remarks</label>
            <textarea className={FIELD} rows={3} disabled={readOnly} value={form.notes.engineerRemarks}
              onChange={(e) => setField("notes", "engineerRemarks", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Customer Requirements</label>
            <textarea className={FIELD} rows={3} disabled={readOnly} value={form.notes.customerRequirements}
              onChange={(e) => setField("notes", "customerRequirements", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Special Instructions</label>
            <textarea className={FIELD} rows={3} disabled={readOnly} value={form.notes.specialInstructions}
              onChange={(e) => setField("notes", "specialInstructions", e.target.value)} />
          </div>
        </div>
      </Section>

      {/* Signatures */}
      <Section title="Signatures" hint="Both customer and survey engineer sign off.">
        <div className="grid gap-4 md:grid-cols-2">
          <SignaturePad label="Customer Signature" disabled={readOnly}
            value={form.signatures.customer}
            onChange={(sig) => setForm((f) => ({ ...f, signatures: { ...f.signatures, customer: sig } }))} />
          <SignaturePad label="Survey Engineer Signature" disabled={readOnly}
            value={form.signatures.engineer}
            onChange={(sig) => setForm((f) => ({ ...f, signatures: { ...f.signatures, engineer: sig } }))} />
        </div>
      </Section>

      {/* Mandatory checklist */}
      <Section title="Mandatory Site Survey Checklist" hint="Survey can't be completed until mandatory items are done.">
        <div className="grid gap-2 sm:grid-cols-2">
          {previewChecklist.map((c) => (
            <label key={c.key}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${
                c.done ? "border-brand-green/30 bg-brand-green/5" : "border-slate-200 bg-white"
              }`}>
              <input type="checkbox" className="h-4 w-4 accent-brand-green" disabled={readOnly}
                checked={c.done} onChange={() => toggleChecklist(c.key)} />
              <span className={c.done ? "font-semibold text-ink" : "text-muted"}>{c.label}</span>
              {c.mandatory && <span className="ml-auto text-[10px] font-bold uppercase text-rose-400">Required</span>}
            </label>
          ))}
        </div>
      </Section>

      {/* Sticky action bar */}
      {!readOnly && (
        <div className="sticky bottom-4 z-10 flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur sm:flex-row">
          <div className="flex items-center gap-2 text-sm">
            {remaining.length === 0 ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-brand-green">
                <CheckCircleIcon className="h-4 w-4" /> All mandatory items complete
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600">
                <AlertTriangleIcon className="h-4 w-4" /> {remaining.length} mandatory item{remaining.length === 1 ? "" : "s"} left
              </span>
            )}
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => void persist()} disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-muted hover:bg-slate-50 disabled:opacity-60">
              {saving ? <LoaderIcon className="h-4 w-4" /> : <SaveIcon className="h-4 w-4" />} Save
            </button>
            <button type="button" onClick={() => void complete()} disabled={completing || remaining.length > 0}
              className="btn-primary text-sm disabled:opacity-50">
              {completing ? <LoaderIcon className="h-4 w-4" /> : <CheckCircleIcon className="h-4 w-4" />} Complete Survey
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
