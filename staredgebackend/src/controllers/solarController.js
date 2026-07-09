// Global solar resource data for the design tool's energy simulation. Proxies
// the EU JRC PVGIS API (free, no key, near-global land coverage) so the design
// tool gets real monthly irradiation & PV yield for any location on Earth.
// Results are cached in-memory (keyed by rounded lat/lon/params) to stay well
// within PVGIS rate limits.

const cache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // a day — irradiance climatology is stable

// Fallback specific-yield (kWh/kWp/yr) by absolute latitude band, used only if
// PVGIS is unreachable so the simulation always returns something sane.
function fallbackSpecificYield(lat) {
  const a = Math.abs(lat);
  if (a < 15) return 1550;
  if (a < 25) return 1650;
  if (a < 35) return 1500;
  if (a < 45) return 1250;
  if (a < 55) return 1000;
  return 800;
}

// A smooth seasonal monthly split around the annual total (hemisphere-aware).
function syntheticMonthly(annual, lat) {
  const north = lat >= 0;
  // Relative monthly weights (Jan..Dec) for a mid-latitude site.
  const base = [0.6, 0.7, 0.9, 1.05, 1.2, 1.25, 1.25, 1.15, 1.0, 0.85, 0.65, 0.55];
  const weights = north ? base : [...base.slice(6), ...base.slice(0, 6)];
  const sum = weights.reduce((s, w) => s + w, 0);
  return weights.map((w, i) => ({
    month: i + 1,
    energy: Math.round((annual * w) / sum),
    irradiation: Math.round(((annual * w) / sum / 0.8) * 10) / 10, // rough back-calc
  }));
}

// GET /api/solar/irradiance?lat&lon&kwp&tilt&azimuth&loss&mounting
async function getIrradiance(req, res) {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ success: false, message: "lat and lon are required" });
    }
    const kwp = Math.max(0.1, Number(req.query.kwp) || 1);
    const tilt = Number(req.query.tilt);
    const azimuth = Number(req.query.azimuth);
    const loss = Number.isFinite(Number(req.query.loss)) ? Number(req.query.loss) : 14;
    const mounting = req.query.mounting === "building" ? "building" : "free";

    const key = `${lat.toFixed(2)},${lon.toFixed(2)},${kwp},${tilt},${azimuth},${loss},${mounting}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return res.json({ success: true, data: hit.data, cached: true });
    }

    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      peakpower: String(kwp),
      loss: String(loss),
      pvtechchoice: "crystSi",
      mountingplace: mounting,
      outputformat: "json",
    });
    // Fixed-plane defaults: optimise angle when the user hasn't picked a tilt.
    if (Number.isFinite(tilt)) params.set("angle", String(tilt));
    else params.set("optimalangles", "1");
    if (Number.isFinite(azimuth)) params.set("aspect", String(azimuth));

    let data;
    try {
      const resp = await fetch(`https://re.jrc.ec.europa.eu/api/v5_2/PVcalc?${params.toString()}`, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(12000),
      });
      if (!resp.ok) throw new Error(`PVGIS ${resp.status}`);
      const json = await resp.json();
      const monthly = (json.outputs?.monthly?.fixed || []).map((m) => ({
        month: m.month,
        energy: Math.round(m.E_m), // kWh in the month for the whole system
        irradiation: Math.round((m["H(i)_m"] || 0) * 10) / 10, // kWh/m² in-plane
      }));
      const totals = json.outputs?.totals?.fixed || {};
      const annual = Math.round(totals.E_y || monthly.reduce((s, m) => s + m.energy, 0));
      data = {
        source: "PVGIS v5.2",
        location: { lat, lon },
        kwp,
        tilt: json.inputs?.mounting_system?.fixed?.slope?.value ?? tilt ?? null,
        azimuth: json.inputs?.mounting_system?.fixed?.azimuth?.value ?? azimuth ?? null,
        annualEnergy: annual,
        specificYield: Math.round(annual / kwp),
        annualIrradiation: Math.round((totals["H(i)_y"] || 0)),
        systemLossPct: loss,
        monthly,
      };
    } catch (err) {
      // Graceful fallback so the tool still works offline / outside coverage.
      const sy = fallbackSpecificYield(lat);
      const annual = Math.round(sy * kwp);
      data = {
        source: "estimate (PVGIS unavailable)",
        location: { lat, lon },
        kwp,
        tilt: Number.isFinite(tilt) ? tilt : Math.round(Math.abs(lat)),
        azimuth: Number.isFinite(azimuth) ? azimuth : 0,
        annualEnergy: annual,
        specificYield: sy,
        annualIrradiation: Math.round(sy / 0.8),
        systemLossPct: loss,
        monthly: syntheticMonthly(annual, lat),
        note: err.message,
      };
    }

    cache.set(key, { at: Date.now(), data });
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = { getIrradiance };
