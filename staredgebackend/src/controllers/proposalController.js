const Proposal = require("../models/Proposal");
const Project = require("../models/Project");

function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

// Coerce empty-string optional refs to null so Mongoose doesn't choke on "".
function cleanBody(body) {
  const patch = { ...body };
  if (patch.projectId === "" || patch.projectId === undefined) patch.projectId = null;
  if (patch.validUntil === "") patch.validUntil = undefined;
  return patch;
}

// Pull the denormalised summary fields out of the engine payload so the list
// view has something to show without unpacking fullConfig on the client.
function deriveSummary(body) {
  const cfg = body.fullConfig || {};
  const fd = cfg.formData || {};
  const m = cfg.metrics || {};
  return {
    proposalNo: body.proposalNo || fd.proposalNo || "",
    clientName: body.clientName || fd.clientName || "Untitled Client",
    clientLocation: body.clientLocation || fd.clientLocation || "",
    systemCapacityKw:
      body.systemCapacityKw ?? (fd.systemSize != null ? Number(fd.systemSize) : 0),
    systemType: body.systemType || fd.systemType || "On-Grid",
    projectScale: body.projectScale || fd.projectScale || "Residential",
    panelBrand: body.panelBrand || fd.panelBrand || "",
    inverterBrand: body.inverterBrand || fd.inverterBrand || "",
    quotedAmount: body.quotedAmount ?? (m.finalCost != null ? Math.round(m.finalCost) : 0),
  };
}

// Best-effort: reflect a sent proposal on its linked project's pipeline status.
async function syncProject(ownerId, projectId, status) {
  if (!projectId || status !== "Sent") return;
  try {
    await Project.findOneAndUpdate(
      { _id: projectId, ownerId },
      { $set: { interactionStatus: "Proposal Sent", proposalStatus: "Sent" } }
    );
  } catch {
    /* project sync is non-critical */
  }
}

// GET /api/proposals?status=&scale=&search=
async function listProposals(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const q = { ownerId };
    const { status, scale, search } = req.query;
    if (status) q.status = status;
    if (scale) q.projectScale = scale;
    if (search) {
      const rx = new RegExp(search.trim(), "i");
      q.$or = [{ clientName: rx }, { proposalNo: rx }, { clientLocation: rx }];
    }
    // Exclude the heavy engine payload from the list response.
    const proposals = await Proposal.find(q)
      .select("-fullConfig")
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: proposals });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/proposals/stats — header widgets
async function proposalStats(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const [total, byStatus, valueAgg] = await Promise.all([
      Proposal.countDocuments({ ownerId }),
      Proposal.aggregate([
        { $match: { ownerId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Proposal.aggregate([
        { $match: { ownerId } },
        { $group: { _id: null, totalValue: { $sum: "$quotedAmount" } } },
      ]),
    ]);
    const statusCounts = byStatus.reduce((acc, s) => ({ ...acc, [s._id]: s.count }), {});
    res.json({
      success: true,
      data: {
        total,
        sent: statusCounts.Sent || 0,
        accepted: statusCounts.Accepted || 0,
        draft: statusCounts.Draft || 0,
        totalValue: valueAgg[0]?.totalValue || 0,
        statusCounts,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function createProposal(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = cleanBody(req.body || {});
    const summary = deriveSummary(body);
    if (!summary.clientName) {
      return res.status(400).json({ success: false, message: "clientName is required" });
    }
    const proposal = await Proposal.create({
      ...body,
      ...summary,
      ownerId,
    });
    await syncProject(ownerId, proposal.projectId, proposal.status);
    res.status(201).json({ success: true, data: proposal, message: "Proposal saved" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function getProposal(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const proposal = await Proposal.findOne({ _id: req.params.id, ownerId }).lean();
    if (!proposal) return res.status(404).json({ success: false, message: "Proposal not found" });
    res.json({ success: true, data: proposal });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateProposal(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = cleanBody(req.body || {});
    // Only re-derive the summary when the engine payload was resubmitted.
    const patch = body.fullConfig ? { ...body, ...deriveSummary(body) } : body;
    const proposal = await Proposal.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: patch },
      { new: true }
    );
    if (!proposal) return res.status(404).json({ success: false, message: "Proposal not found" });
    await syncProject(ownerId, proposal.projectId, proposal.status);
    res.json({ success: true, data: proposal, message: "Proposal updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteProposal(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const proposal = await Proposal.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!proposal) return res.status(404).json({ success: false, message: "Proposal not found" });
    res.json({ success: true, message: "Proposal deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  listProposals,
  proposalStats,
  createProposal,
  getProposal,
  updateProposal,
  deleteProposal,
};
