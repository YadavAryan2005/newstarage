"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  getProject,
  getWorkspace,
  saveWorkspace,
  getIrradiance,
  listVersions,
  saveVersion,
  restoreVersion,
  deleteVersion,
  type Project,
  type IrradianceData,
  type DesignVersion,
} from "@/lib/dashboardApi";
import { SOLAR_MODULES, INVERTERS, suggestInverter, type SolarModule, type Inverter } from "@/lib/equipmentLibrary";
import {
  designStrings,
  simulateEnergy,
  sunPosition,
  shadowLength,
  interRowSpacing,
  winterDesignElevation,
  DEFAULT_LOSSES,
  type Losses,
  type StringDesign,
  type EnergyResult,
} from "@/lib/solarEngine";
import { buildSldSvg } from "@/lib/sld";
import { generateDesignReport, downloadSldPng } from "@/lib/solarReports";
import {
  ArrowLeftIcon,
  LoaderIcon,
  BoxIcon,
  ZapIcon,
  SunIcon,
  TrendingUpIcon,
  FileTextIcon,
  SaveIcon,
  DownloadIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  TrashIcon,
} from "@/components/dashboard/icons";

const FIELD = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
const LABEL = "mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Card({ title, icon, children, right }: { title: string; icon: React.ReactNode; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-bold text-ink">
          <span className="text-brand-green">{icon}</span> {title}
        </h3>
        {right}
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value, tone = "text-ink" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
      <p className={`text-sm font-extrabold ${tone}`}>{value}</p>
    </div>
  );
}

export default function EngineeringPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Design inputs
  const [moduleId, setModuleId] = useState("waaree-545");
  const [inverterId, setInverterId] = useState("sungrow-10k");
  const [panelCount, setPanelCount] = useState(18);
  const [minTemp, setMinTemp] = useState(2);
  const [maxTemp, setMaxTemp] = useState(70);

  // Location / energy
  const [lat, setLat] = useState<number | "">("");
  const [lng, setLng] = useState<number | "">("");
  const [tilt, setTilt] = useState(15);
  const [losses, setLosses] = useState<Losses>(DEFAULT_LOSSES);
  const [irradiance, setIrradiance] = useState<IrradianceData | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  // Shadow
  const [shadowDate, setShadowDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shadowTime, setShadowTime] = useState("09:00");
  const [obstacleHeight, setObstacleHeight] = useState(2);

  const [versions, setVersions] = useState<DesignVersion[]>([]);
  const [saving, setSaving] = useState(false);

  const solarModule = useMemo<SolarModule>(() => SOLAR_MODULES.find((m) => m.id === moduleId) || SOLAR_MODULES[0], [moduleId]);
  const inverter = useMemo<Inverter>(() => INVERTERS.find((i) => i.id === inverterId) || INVERTERS[0], [inverterId]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [p, ws, vs] = await Promise.all([getProject(id), getWorkspace(id), listVersions(id).catch(() => [])]);
      setProject(p);
      setVersions(vs);
      const layout = ws.data.layout;
      if (layout?.panelCount) setPanelCount(layout.panelCount);
      if (layout?.mapCenter) {
        setLat(layout.mapCenter[0]);
        setLng(layout.mapCenter[1]);
        setTilt(Math.min(30, Math.max(5, Math.round(Math.abs(layout.mapCenter[0])))));
      }
      // Restore saved engineering selections.
      const eng = ws.data.engineering as
        | { module?: { id?: string }; inverter?: { id?: string }; losses?: Losses; energy?: EnergyResult }
        | undefined;
      if (eng?.module?.id && SOLAR_MODULES.some((m) => m.id === eng.module!.id)) setModuleId(eng.module.id);
      if (eng?.inverter?.id && INVERTERS.some((i) => i.id === eng.inverter!.id)) setInverterId(eng.inverter.id);
      if (eng?.losses) setLosses(eng.losses);
      // Suggest an inverter matched to the array if none saved.
      if (!eng?.inverter?.id && layout?.panelCount) {
        const kwp = (layout.panelCount * solarModule.wp) / 1000;
        setInverterId(suggestInverter(kwp).id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load project");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  // Live string design.
  const stringDesign: StringDesign = useMemo(
    () => designStrings({ module: solarModule, inverter, panelCount, minTempC: minTemp, maxTempC: maxTemp }),
    [solarModule, inverter, panelCount, minTemp, maxTemp]
  );

  // Energy result derived from fetched irradiance + editable losses.
  const energy: EnergyResult | null = useMemo(() => {
    if (!irradiance) return null;
    const monthlyIrr = irradiance.monthly.map((m) => m.irradiation);
    return simulateEnergy(stringDesign.arrayKwp, irradiance.annualIrradiation, monthlyIrr, losses, irradiance.source);
  }, [irradiance, stringDesign.arrayKwp, losses]);

  const runSimulation = async () => {
    if (lat === "" || lng === "") {
      setError("Set the site latitude & longitude (auto-filled from the map design if available).");
      return;
    }
    setSimLoading(true);
    setError(null);
    try {
      const data = await getIrradiance({ lat: Number(lat), lon: Number(lng), kwp: stringDesign.arrayKwp, tilt });
      setIrradiance(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setSimLoading(false);
    }
  };

  // Shadow analysis (client-side solar geometry).
  const shadow = useMemo(() => {
    if (lat === "" || lng === "") return null;
    const [hh, mm] = shadowTime.split(":").map(Number);
    // Interpret picked wall-clock time as local solar-ish time via longitude.
    const d = new Date(`${shadowDate}T00:00:00Z`);
    d.setUTCHours(hh - Math.round(Number(lng) / 15), mm || 0, 0, 0);
    const pos = sunPosition(d, Number(lat), Number(lng));
    const winterElev = winterDesignElevation(Number(lat), Number(lng));
    const rowSpacing = interRowSpacing(solarModule.lengthMm / 1000, tilt, winterElev);
    return {
      elevation: pos.elevation,
      azimuth: pos.azimuth,
      shadow: pos.elevation > 0 ? shadowLength(obstacleHeight, pos.elevation) : Infinity,
      winterElev: Math.round(winterElev * 10) / 10,
      rowSpacing,
    };
  }, [lat, lng, shadowDate, shadowTime, obstacleHeight, solarModule.lengthMm, tilt]);

  const sldSvg = useMemo(
    () =>
      buildSldSvg({
        projectName: project?.projectName || "Solar Project",
        arrayKwp: stringDesign.arrayKwp,
        modulesPerString: stringDesign.modulesPerString,
        stringCount: stringDesign.stringCount,
        inverterModel: `${inverter.brand} ${inverter.model}`,
        inverterAcKw: inverter.acKw,
        phase: inverter.phase,
        moduleModel: `${solarModule.brand} ${solarModule.model}`,
      }),
    [project, stringDesign, inverter, solarModule]
  );

  const persistEngineering = async () => {
    setSaving(true);
    setMsg(null);
    try {
      await saveWorkspace(id, {
        engineering: {
          module: solarModule,
          inverter,
          stringDesign,
          energy,
          losses,
          updatedAt: new Date().toISOString(),
        },
      });
      setMsg("Engineering design saved to project");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const snapshot = async () => {
    const name = prompt("Version name?", `Version ${versions.length + 1}`);
    if (name === null) return;
    await persistEngineering();
    try {
      setVersions(await saveVersion(id, { name }));
      setMsg("Version snapshot saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Snapshot failed");
    }
  };

  const restore = async (v: DesignVersion) => {
    if (!confirm(`Restore "${v.name}"? This replaces the current layout & engineering.`)) return;
    try {
      await restoreVersion(id, v._id);
      await load();
      setMsg(`Restored "${v.name}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed");
    }
  };

  const removeVersion = async (v: DesignVersion) => {
    setVersions((prev) => prev.filter((x) => x._id !== v._id));
    try {
      await deleteVersion(id, v._id);
    } catch {
      void load();
    }
  };

  const downloadReport = async () => {
    setMsg(null);
    try {
      await generateDesignReport({
        projectName: project?.projectName || "Solar Project",
        contactName: project?.contactName || "",
        location: [project?.city, project?.state].filter(Boolean).join(", "),
        coords: lat !== "" && lng !== "" ? { lat: Number(lat), lng: Number(lng) } : null,
        moduleModel: `${solarModule.brand} ${solarModule.model} (${solarModule.wp}W)`,
        inverterModel: `${inverter.brand} ${inverter.model}`,
        panelCount: stringDesign.totalModules,
        string: stringDesign,
        energy,
        shading: shadow ? { winterElevation: shadow.winterElev, minRowSpacing: shadow.rowSpacing } : null,
        sldSvg,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Report generation failed");
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
        <p className="text-sm font-semibold">Loading engineering suite…</p>
      </div>
    );
  }

  const maxMonthly = Math.max(1, ...(energy?.monthly.map((m) => m.energy) || [1]));

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href={`/dashboard/projects/${id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
            <ArrowLeftIcon className="h-4 w-4" /> Back to project
          </Link>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-ink">
            <ZapIcon className="h-6 w-6 text-brand-green" /> Engineering & Reports
          </h1>
          <p className="text-sm text-muted">String design, energy yield, shading, SLD & bankable reports</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => void persistEngineering()} disabled={saving} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold text-muted hover:text-ink disabled:opacity-50">
            <SaveIcon className="h-4 w-4" /> Save
          </button>
          <button onClick={() => void downloadReport()} className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white hover:brightness-105">
            <FileTextIcon className="h-4 w-4" /> Generate Report
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {msg && <div className="rounded-xl border border-brand-green/25 bg-brand-green/10 px-4 py-3 text-sm text-brand-green">{msg}</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Equipment + string design */}
        <Card title="Equipment & String Design" icon={<BoxIcon className="h-5 w-5" />}>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className={LABEL}>Solar module</label>
              <select className={FIELD} value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
                {SOLAR_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>{m.brand} {m.model} — {m.wp}W</option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className={LABEL}>Inverter</label>
              <select className={FIELD} value={inverterId} onChange={(e) => setInverterId(e.target.value)}>
                {INVERTERS.map((i) => (
                  <option key={i.id} value={i.id}>{i.brand} {i.model} — {i.acKw}kW {i.type}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL}>Panel count</label>
              <input type="number" min={1} className={FIELD} value={panelCount} onChange={(e) => setPanelCount(parseInt(e.target.value) || 0)} />
            </div>
            <div>
              <label className={LABEL}>Tilt (°)</label>
              <input type="number" className={FIELD} value={tilt} onChange={(e) => setTilt(parseInt(e.target.value) || 0)} />
            </div>
            <div>
              <label className={LABEL}>Min temp (°C)</label>
              <input type="number" className={FIELD} value={minTemp} onChange={(e) => setMinTemp(parseInt(e.target.value) || 0)} />
            </div>
            <div>
              <label className={LABEL}>Max cell temp (°C)</label>
              <input type="number" className={FIELD} value={maxTemp} onChange={(e) => setMaxTemp(parseInt(e.target.value) || 0)} />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Array size" value={`${stringDesign.arrayKwp} kWp`} tone="text-brand-green" />
            <Stat label="Strings" value={`${stringDesign.stringCount} × ${stringDesign.modulesPerString}`} />
            <Stat label="DC/AC" value={String(stringDesign.dcAcRatio)} />
            <Stat label="String Voc (cold)" value={`${stringDesign.stringVocCold} V`} />
            <Stat label="String Vmp" value={`${stringDesign.stringVmp} V`} />
            <Stat label="String current" value={`${stringDesign.stringCurrentA} A`} />
          </div>

          {stringDesign.warnings.length > 0 ? (
            <div className="mt-3 space-y-1.5">
              {stringDesign.warnings.map((w, i) => (
                <p key={i} className="flex items-start gap-1.5 text-xs text-amber-700">
                  <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {w}
                </p>
              ))}
            </div>
          ) : (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-brand-green">
              <CheckCircleIcon className="h-4 w-4" /> String design is within all inverter limits.
            </p>
          )}
        </Card>

        {/* Energy simulation */}
        <Card
          title="Energy Simulation"
          icon={<TrendingUpIcon className="h-5 w-5" />}
          right={
            <button onClick={() => void runSimulation()} disabled={simLoading} className="flex items-center gap-1.5 rounded-lg bg-brand-green/10 px-3 py-1.5 text-xs font-bold text-brand-green disabled:opacity-50">
              {simLoading ? <LoaderIcon className="h-3.5 w-3.5" /> : <SunIcon className="h-3.5 w-3.5" />} Run (PVGIS)
            </button>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Latitude</label>
              <input type="number" step="0.0001" className={FIELD} value={lat} onChange={(e) => setLat(e.target.value === "" ? "" : parseFloat(e.target.value))} placeholder="e.g. 19.076" />
            </div>
            <div>
              <label className={LABEL}>Longitude</label>
              <input type="number" step="0.0001" className={FIELD} value={lng} onChange={(e) => setLng(e.target.value === "" ? "" : parseFloat(e.target.value))} placeholder="e.g. 72.877" />
            </div>
          </div>

          {energy ? (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Stat label="Annual generation" value={`${energy.annualEnergy.toLocaleString("en-IN")} kWh`} tone="text-brand-green" />
                <Stat label="Specific yield" value={`${energy.specificYield} kWh/kWp`} />
                <Stat label="Performance ratio" value={`${energy.prPct}%`} />
                <Stat label="CO₂ offset" value={`${energy.co2OffsetTonnes} t/yr`} />
              </div>
              <p className="mt-2 text-[11px] text-slate-400">Source: {energy.source} · {energy.annualIrradiation} kWh/m²/yr in-plane</p>

              {/* Monthly bars */}
              <div className="mt-3 flex h-28 items-end gap-1">
                {energy.monthly.map((m, i) => (
                  <div key={m.name} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex w-full flex-1 items-end">
                      <div className="w-full rounded-t bg-brand-gradient" style={{ height: `${Math.max(4, (m.energy / maxMonthly) * 100)}%` }} title={`${m.name}: ${m.energy} kWh`} />
                    </div>
                    <span className="text-[8px] text-slate-400">{MONTHS[i][0]}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-muted">
              Set the location and click <span className="font-bold text-brand-green">Run (PVGIS)</span> for real global irradiation & yield.
            </p>
          )}
        </Card>
      </div>

      {/* Losses editor */}
      {energy && (
        <Card title="Loss Breakdown (editable)" icon={<TrendingUpIcon className="h-5 w-5" />}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {(Object.keys(losses) as (keyof Losses)[]).map((k) => (
              <div key={k}>
                <label className={LABEL}>{k}</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="0.5"
                    className={FIELD}
                    value={losses[k]}
                    onChange={(e) => setLosses({ ...losses, [k]: parseFloat(e.target.value) || 0 })}
                  />
                  <span className="text-xs text-slate-400">%</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Shadow analysis */}
        <Card title="Shadow Analysis" icon={<SunIcon className="h-5 w-5" />}>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LABEL}>Date</label>
              <input type="date" className={FIELD} value={shadowDate} onChange={(e) => setShadowDate(e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Time</label>
              <input type="time" className={FIELD} value={shadowTime} onChange={(e) => setShadowTime(e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Obstacle ht (m)</label>
              <input type="number" step="0.5" className={FIELD} value={obstacleHeight} onChange={(e) => setObstacleHeight(parseFloat(e.target.value) || 0)} />
            </div>
          </div>
          {shadow ? (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Stat label="Sun elevation" value={`${shadow.elevation}°`} />
              <Stat label="Sun azimuth" value={`${shadow.azimuth}°`} />
              <Stat label="Shadow length" value={shadow.shadow === Infinity ? "— (sun down)" : `${shadow.shadow} m`} tone="text-amber-600" />
              <Stat label="Min row spacing" value={`${shadow.rowSpacing} m`} tone="text-brand-green" />
              <div className="col-span-2">
                <Stat label="Winter design sun elevation (9:00)" value={`${shadow.winterElev}°`} />
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">Set the site location above to compute sun geometry & inter-row spacing.</p>
          )}
        </Card>

        {/* Versions */}
        <Card
          title="Design Versions"
          icon={<ClockIcon className="h-5 w-5" />}
          right={
            <button onClick={() => void snapshot()} className="rounded-lg bg-brand-green/10 px-3 py-1.5 text-xs font-bold text-brand-green">
              Save snapshot
            </button>
          }
        >
          {versions.length === 0 ? (
            <p className="text-sm text-muted">No saved versions. Snapshot the current design to compare later.</p>
          ) : (
            <div className="space-y-2">
              {versions.map((v) => (
                <div key={v._id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
                  <div>
                    <p className="text-sm font-bold text-ink">{v.name}</p>
                    <p className="text-[11px] text-muted">{v.systemSizeKw} kW · {v.panelCount} panels · {new Date(v.createdAt).toLocaleDateString("en-IN")}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => void restore(v)} className="rounded-lg px-2 py-1 text-xs font-bold text-brand-green hover:bg-brand-green/10">Restore</button>
                    <button onClick={() => void removeVersion(v)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><TrashIcon className="h-4 w-4" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* SLD */}
      <Card
        title="Single Line Diagram"
        icon={<FileTextIcon className="h-5 w-5" />}
        right={
          <button onClick={() => void downloadSldPng(sldSvg, project?.projectName || "project")} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-muted hover:text-ink">
            <DownloadIcon className="h-3.5 w-3.5" /> PNG
          </button>
        }
      >
        <div className="overflow-x-auto rounded-xl border border-slate-100" dangerouslySetInnerHTML={{ __html: sldSvg }} />
      </Card>
    </div>
  );
}
