const crypto = require("crypto");
const Boq = require("../models/Boq");
const Project = require("../models/Project");
const ProjectWorkspace = require("../models/ProjectWorkspace");

function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

async function nextBoqCode(ownerId) {
  const year = new Date().getFullYear();
  const seq = (await Boq.countDocuments({ ownerId })) + 1;
  return `BOQ-${year}-${String(seq).padStart(4, "0")}`;
}

// ── Auto-generation from the design/project (PRD §2) ────────────────────────
// Turns a system spec into a fully-categorised material list with representative
// bankable prices. This is the "Generate Once" step; users edit from here.
function generateItems({ systemSizeKw, moduleWattage, roofType, inverterPhase }) {
  const kw = Number(systemSizeKw) || 5;
  const wp = Number(moduleWattage) || 545;
  const moduleCount = Math.ceil((kw * 1000) / wp);
  const threePhase = inverterPhase === "Three Phase" || kw > 10;

  const mk = (category, name, quantity, unit, unitPrice, extra = {}) => ({
    category, name, quantity, unit, unitPrice,
    brand: extra.brand || "", model: extra.model || "", description: extra.description || "",
    discountPct: 0, gstPct: extra.gstPct ?? 18, vendorName: "", notes: "",
  });

  return [
    mk("Solar Modules", `Solar PV Module (${wp}Wp Mono PERC)`, moduleCount, "Nos", wp * 18, { brand: "Waaree" }),
    mk("Inverters", `On-Grid Inverter (${Math.max(1, Math.round(kw))}kW, ${threePhase ? "3-Phase" : "1-Phase"})`, 1, "Nos", kw * 6000, { brand: "Sungrow" }),
    mk("Mounting Structure", `MMS Structure (${roofType || "RCC"})`, kw, "kW", 4500, { brand: "Standard GI" }),
    mk("DC Cables", "DC Solar Cable (4 sqmm)", Math.round(kw * 15), "Mtrs", 44, { brand: "Polycab" }),
    mk("AC Cables", `AC Cable (${threePhase ? "4C" : "3C"} 6 sqmm)`, 20, "Mtrs", 180, { brand: "Polycab" }),
    mk("Earthing Materials", "Earthing Kit (Chemical, 3-pit)", 1, "Set", 9500, { brand: "Standard" }),
    mk("Lightning Protection", "Lightning Arrestor + Mast", 1, "Set", 4500, { brand: "Standard" }),
    mk("DCDB", "DCDB with SPD & Fuses", 1, "Nos", 4200, { brand: "Standard" }),
    mk("ACDB", "ACDB with MCB & SPD", 1, "Nos", 4300, { brand: "Standard" }),
    mk("Connectors (MC4)", "MC4 Connector Pairs", Math.max(2, Math.ceil(moduleCount / 12)), "Pairs", 120),
    mk("Conduits & Cable Trays", "Conduits, Trays & Accessories", kw, "kW", 800),
    mk("Fasteners & Hardware", "SS Fasteners & Clamps", kw, "kW", 600),
    mk("Monitoring System", "Wi-Fi Monitoring Dongle", 1, "Nos", 3500),
    mk("Net Metering Materials", "Net Meter & Bi-directional Wiring", 1, "Set", 6000),
    mk("Safety Equipment", "Safety Signage & Fire Extinguisher", 1, "Set", 3500),
    mk("Installation Consumables", "Consumables (lugs, ties, tape)", kw, "kW", 350),
  ];
}

// Merge a project + optional workspace design into BOQ inputs.
function inputsFromProject(project, ws) {
  const kw = ws?.layout?.systemSizeKw || project.capacityKw || 5;
  return {
    customerName: project.contactName || "",
    location: [project.city, project.state].filter(Boolean).join(", "),
    systemSizeKw: kw,
    moduleWattage: 545,
    roofType: project.propertyType === "Ground Mounted" ? "Ground Mount" : "RCC",
    inverterPhase: kw > 10 ? "Three Phase" : "Single Phase",
    companyLogo: "",
  };
}

// Write the costed BOQ back into the shared project workspace + quotation +
// project value so Finance, Quotation and Proposal stay in sync (PRD §14/15/16).
async function syncBoqToProject(boq) {
  if (!boq.projectId) return;
  const project = await Project.findOne({ _id: boq.projectId, ownerId: boq.ownerId });
  if (!project) return;

  // Compatible mirror for the legacy workspace BOQ shape + a fresh quotation.
  const legacyItems = boq.items.map((it, i) => ({
    id: String(it._id || i),
    category: it.category,
    name: it.name,
    quantity: it.quantity,
    unit: it.unit,
    brand: it.brand,
    unitPrice: it.unitPrice,
  }));

  const lineItems = boq.items.map((it, i) => {
    const base = (it.quantity || 0) * (it.unitPrice || 0);
    const amount = Math.round(base * (1 - (it.discountPct || 0) / 100));
    return {
      id: String(it._id || i),
      description: `${it.name}${it.brand ? ` (${it.brand})` : ""}`,
      quantity: it.quantity,
      unit: it.unit,
      rate: it.unitPrice,
      amount,
    };
  });
  const now = new Date().toISOString();
  const quotation = {
    lineItems,
    subtotal: boq.totals.taxableAmount,
    gst: boq.totals.gstTotal,
    total: boq.totals.sellingPrice,
    notes: boq.notes || "",
    updatedAt: now,
  };

  await ProjectWorkspace.findOneAndUpdate(
    { projectId: boq.projectId },
    {
      $set: {
        ownerId: boq.ownerId,
        boq: { inputs: boq.inputs, items: legacyItems, totalAmount: boq.totals.materialCost, updatedAt: now },
        quotation,
      },
    },
    { upsert: true }
  );

  project.quotedAmount = boq.totals.sellingPrice;
  await project.save();
}

// ── CRUD + list/stats ───────────────────────────────────────────────────────
// GET /api/boqs?status=&projectId=&source=&q=&sort=
async function listBoqs(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const q = { ownerId };
    const { status, projectId, source, q: search } = req.query;
    if (status) q.status = status;
    if (projectId) q.projectId = projectId;
    if (source) q.source = source;
    if (search) {
      q.$or = [
        { title: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } },
        { "inputs.customerName": { $regex: search, $options: "i" } },
      ];
    }
    const sortKey = req.query.sort === "value" ? { "totals.grandTotal": -1 } : { updatedAt: -1 };
    const boqs = await Boq.find(q).sort(sortKey).select("-versions").lean();
    res.json({ success: true, data: boqs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/boqs/stats — dashboard cards + analytics (PRD §1 / §20).
async function boqStats(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boqs = await Boq.find({ ownerId }).select("-versions").lean();

    const byStatus = (s) => boqs.filter((b) => b.status === s).length;
    const projectIds = new Set(boqs.filter((b) => b.projectId).map((b) => String(b.projectId)));

    // Material distribution by category across all BOQs (for the chart).
    const catMap = new Map();
    let materialCost = 0;
    let labourCost = 0;
    let grandTotal = 0;
    const kwList = [];
    for (const b of boqs) {
      materialCost += b.totals?.materialCost || 0;
      labourCost += b.charges?.labour || 0;
      grandTotal += b.totals?.grandTotal || 0;
      if (b.totals?.costPerKw) kwList.push(b.totals.costPerKw);
      for (const it of b.items || []) {
        const line = (it.quantity || 0) * (it.unitPrice || 0);
        catMap.set(it.category, (catMap.get(it.category) || 0) + line);
      }
    }

    res.json({
      success: true,
      data: {
        total: boqs.length,
        draft: byStatus("Draft"),
        underReview: byStatus("Under Review"),
        approved: byStatus("Approved"),
        rejected: byStatus("Rejected"),
        final: byStatus("Final"),
        shared: boqs.filter((b) => b.shareToken).length,
        projectCount: projectIds.size,
        recent: boqs.slice(0, 5).map((b) => ({ _id: b._id, code: b.code, title: b.title, status: b.status, grandTotal: b.totals?.grandTotal || 0, updatedAt: b.updatedAt })),
        analytics: {
          materialCost,
          labourCost,
          procurementCost: grandTotal,
          avgCostPerKw: kwList.length ? Math.round(kwList.reduce((a, b) => a + b, 0) / kwList.length) : 0,
          materialDistribution: [...catMap.entries()].map(([category, value]) => ({ category, value })).sort((a, b) => b.value - a.value),
        },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/boqs/:id
async function getBoq(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOne({ _id: req.params.id, ownerId }).lean();
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });
    res.json({ success: true, data: boq });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/boqs — manual create, or generate from a project when { projectId,
// generate:true }. Body may include a full item list for manual BOQs.
async function createBoq(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = req.body || {};
    const code = await nextBoqCode(ownerId);

    let inputs = body.inputs;
    let items = body.items || [];
    let source = body.source || "Manual";
    let projectId = body.projectId || null;
    let title = body.title;

    if (projectId && body.generate) {
      const project = await Project.findOne({ _id: projectId, ownerId });
      if (!project) return res.status(404).json({ success: false, message: "Project not found" });
      const ws = await ProjectWorkspace.findOne({ projectId }).lean();
      inputs = inputsFromProject(project, ws);
      items = generateItems(inputs);
      source = ws?.layout?.systemSizeKw ? "Design Tool" : "Project";
      title = title || `${project.projectName} — BOQ`;
    } else if (!items.length && body.generate) {
      // Manual "generate from spec" (no project) using supplied inputs.
      inputs = inputs || { systemSizeKw: 5, moduleWattage: 545, roofType: "RCC", inverterPhase: "Single Phase" };
      items = generateItems(inputs);
    }

    const boq = await Boq.create({
      ownerId,
      code,
      projectId,
      title: title || "Untitled BOQ",
      source,
      status: "Draft",
      templateType: body.templateType || "Residential",
      inputs: inputs || {},
      items,
      charges: body.charges || undefined,
      margin: body.margin || undefined,
      notes: body.notes || "",
    });

    res.status(201).json({ success: true, data: boq, message: `BOQ ${code} created` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PUT /api/boqs/:id — autosave editable fields; totals recompute in pre-save.
async function updateBoq(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOne({ _id: req.params.id, ownerId });
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });

    const FIELDS = ["title", "items", "charges", "margin", "notes", "inputs", "templateType", "status"];
    for (const key of FIELDS) if (req.body[key] !== undefined) boq[key] = req.body[key];

    await boq.save();

    // Keep downstream modules synchronised on every edit ("Sync Everywhere").
    if (boq.projectId) await syncBoqToProject(boq);

    res.json({ success: true, data: boq, message: "BOQ saved" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/boqs/:id/duplicate
async function duplicateBoq(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const src = await Boq.findOne({ _id: req.params.id, ownerId }).lean();
    if (!src) return res.status(404).json({ success: false, message: "BOQ not found" });

    const code = await nextBoqCode(ownerId);
    const copy = await Boq.create({
      ...src,
      _id: undefined,
      code,
      title: `${src.title} (Copy)`,
      status: "Draft",
      shareToken: null,
      sharedAt: null,
      approvedAt: null,
      syncedAt: null,
      versions: [],
      createdAt: undefined,
      updatedAt: undefined,
    });
    res.status(201).json({ success: true, data: copy, message: "BOQ duplicated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PUT /api/boqs/:id/status  { status }
async function setStatus(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { status } = req.body || {};
    if (!Boq.BOQ_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    const boq = await Boq.findOne({ _id: req.params.id, ownerId });
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });

    boq.status = status;
    if (status === "Approved" || status === "Final") {
      boq.approvedAt = new Date();
      if (boq.projectId) {
        await syncBoqToProject(boq);
        boq.syncedAt = new Date();
      }
    }
    await boq.save();
    res.json({ success: true, data: boq, message: `BOQ marked ${status}` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── Version management (PRD §8) ─────────────────────────────────────────────
async function saveVersion(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOne({ _id: req.params.id, ownerId });
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });
    boq.versions.push({
      name: req.body.name || `Version ${boq.versions.length + 1}`,
      note: req.body.note || "",
      items: boq.items,
      charges: boq.charges,
      inputs: boq.inputs,
      totals: boq.totals,
      createdAt: new Date(),
    });
    await boq.save();
    res.status(201).json({ success: true, data: boq.versions, message: "Version saved" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function listVersions(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOne({ _id: req.params.id, ownerId }).lean();
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });
    res.json({ success: true, data: boq.versions || [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function restoreVersion(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOne({ _id: req.params.id, ownerId });
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });
    const v = boq.versions.id(req.params.versionId);
    if (!v) return res.status(404).json({ success: false, message: "Version not found" });
    if (v.items) boq.items = v.items;
    if (v.charges) boq.charges = v.charges;
    if (v.inputs) boq.inputs = v.inputs;
    await boq.save();
    if (boq.projectId) await syncBoqToProject(boq);
    res.json({ success: true, data: boq, message: `Restored "${v.name}"` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── Sharing (PRD §10) ───────────────────────────────────────────────────────
async function shareBoq(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOne({ _id: req.params.id, ownerId });
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });
    if (!boq.shareToken) {
      boq.shareToken = crypto.randomBytes(12).toString("hex");
      boq.sharedAt = new Date();
      await boq.save();
    }
    res.json({ success: true, data: { shareToken: boq.shareToken }, message: "Shareable link ready" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function unshareBoq(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOne({ _id: req.params.id, ownerId });
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });
    boq.shareToken = null;
    boq.sharedAt = null;
    await boq.save();
    res.json({ success: true, message: "Link revoked" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/boqs/shared/:token — public, no auth. Read-only standalone document.
async function getSharedBoq(req, res) {
  try {
    const boq = await Boq.findOne({ shareToken: req.params.token }).select("-versions -ownerId").lean();
    if (!boq) return res.status(404).json({ success: false, message: "Shared BOQ not found" });
    res.json({ success: true, data: boq });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/boqs/:id/sync — explicit push to Finance/Quotation/Proposal.
async function syncBoq(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOne({ _id: req.params.id, ownerId });
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });
    if (!boq.projectId) return res.status(400).json({ success: false, message: "BOQ is not linked to a project" });
    await syncBoqToProject(boq);
    boq.syncedAt = new Date();
    await boq.save();
    res.json({ success: true, data: boq, message: "Synced to project" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteBoq(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const boq = await Boq.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!boq) return res.status(404).json({ success: false, message: "BOQ not found" });
    res.json({ success: true, message: "BOQ deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  listBoqs,
  boqStats,
  getBoq,
  createBoq,
  updateBoq,
  duplicateBoq,
  setStatus,
  saveVersion,
  listVersions,
  restoreVersion,
  shareBoq,
  unshareBoq,
  getSharedBoq,
  syncBoq,
  deleteBoq,
};
