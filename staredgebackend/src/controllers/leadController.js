const Lead = require("../models/Lead");
const Project = require("../models/Project");

function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

// Statuses that mean a quotation/proposal has gone out to the customer.
const QUOTED_STATUSES = ["Proposal", "Negotiation", "Won", "Converted"];

// Coerce empty-string optionals so Mongoose doesn't reject "" for Date fields.
function cleanBody(body) {
  const patch = { ...body };
  ["expectedCloseDate", "nextFollowUpAt", "lastFollowUpAt", "convertedAt"].forEach((k) => {
    if (patch[k] === "") patch[k] = null;
  });
  // These are managed server-side; never trust them off the client.
  delete patch.ownerId;
  delete patch.activities;
  delete patch.convertedProjectId;
  delete patch.convertedProjectCode;
  return patch;
}

// Lead customerType → Project.propertyType (which only has 3 values).
function mapPropertyType(customerType) {
  switch (customerType) {
    case "Commercial":
    case "Institutional":
      return "Commercial";
    case "Industrial":
    case "Ground Mounted":
      return "Industrial";
    default:
      return "Residential";
  }
}

// GET /api/leads?status=&priority=&source=&assignedTo=&filter=&search=
async function listLeads(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const q = { ownerId };
    const { status, priority, source, assignedTo, filter, search } = req.query;

    if (status) q.status = status;
    if (priority) q.priority = priority;
    if (source) q.source = source;
    if (assignedTo) q.assignedTo = assignedTo;

    const now = new Date();
    if (filter === "hot") q.priority = "Hot";
    else if (filter === "converted") q.status = "Converted";
    else if (filter === "lost") q.status = "Lost";
    else if (filter === "onhold") q.status = "On Hold";
    else if (filter === "followups") {
      const end = new Date(now); end.setHours(23, 59, 59, 999);
      q.nextFollowUpAt = { $ne: null, $lte: end };
      q.status = { $nin: ["Converted", "Lost"] };
    } else if (filter === "recent") {
      const weekAgo = new Date(now); weekAgo.setDate(weekAgo.getDate() - 7);
      q.createdAt = { $gte: weekAgo };
    }

    if (search) {
      const rx = new RegExp(String(search).trim(), "i");
      q.$or = [{ customerName: rx }, { mobile: rx }, { email: rx }, { city: rx }, { companyName: rx }];
    }

    const leads = await Lead.find(q).sort({ updatedAt: -1 }).lean();
    res.json({ success: true, data: leads });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/leads/stats — summary cards + source / team analytics.
async function leadStats(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const now = new Date();
    const startToday = new Date(now); startToday.setHours(0, 0, 0, 0);
    const endToday = new Date(now); endToday.setHours(23, 59, 59, 999);
    const weekAgo = new Date(now); weekAgo.setDate(weekAgo.getDate() - 7);

    const [
      total, newLeads, followUpsDueToday, quotationsSent, won, lost, converted,
      valueAgg, bySource, byAssignee,
    ] = await Promise.all([
      Lead.countDocuments({ ownerId }),
      Lead.countDocuments({ ownerId, status: "New" }),
      Lead.countDocuments({
        ownerId,
        nextFollowUpAt: { $ne: null, $lte: endToday },
        status: { $nin: ["Converted", "Lost"] },
      }),
      Lead.countDocuments({ ownerId, status: { $in: QUOTED_STATUSES } }),
      Lead.countDocuments({ ownerId, status: "Won" }),
      Lead.countDocuments({ ownerId, status: "Lost" }),
      Lead.countDocuments({ ownerId, status: "Converted" }),
      Lead.aggregate([
        { $match: { ownerId, status: { $in: ["Won", "Converted"] } } },
        { $group: { _id: null, totalValue: { $sum: "$expectedValue" }, count: { $sum: 1 } } },
      ]),
      Lead.aggregate([
        { $match: { ownerId } },
        {
          $group: {
            _id: "$source",
            count: { $sum: 1 },
            converted: { $sum: { $cond: [{ $eq: ["$status", "Converted"] }, 1, 0] } },
            value: { $sum: { $cond: [{ $in: ["$status", ["Won", "Converted"]] }, "$expectedValue", 0] } },
          },
        },
        { $sort: { count: -1 } },
      ]),
      Lead.aggregate([
        { $match: { ownerId, assignedTo: { $ne: "" } } },
        {
          $group: {
            _id: "$assignedTo",
            assigned: { $sum: 1 },
            converted: { $sum: { $cond: [{ $eq: ["$status", "Converted"] }, 1, 0] } },
            value: { $sum: { $cond: [{ $in: ["$status", ["Won", "Converted"]] }, "$expectedValue", 0] } },
          },
        },
        { $sort: { assigned: -1 } },
      ]),
    ]);

    const dealCount = valueAgg[0]?.count || 0;
    const totalValue = valueAgg[0]?.totalValue || 0;

    res.json({
      success: true,
      data: {
        total,
        newLeads,
        followUpsDueToday,
        quotationsSent,
        won,
        lost,
        converted,
        conversionRate: total > 0 ? Math.round((converted / total) * 100) : 0,
        avgDealSize: dealCount > 0 ? Math.round(totalValue / dealCount) : 0,
        pipelineValue: totalValue,
        bySource: bySource.map((s) => ({ source: s._id, ...s, _id: undefined })),
        byAssignee: byAssignee.map((a) => ({ assignedTo: a._id, ...a, _id: undefined })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function createLead(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = cleanBody(req.body || {});
    if (!body.customerName) {
      return res.status(400).json({ success: false, message: "customerName is required" });
    }
    const lead = await Lead.create({
      ...body,
      ownerId,
      activities: [{ commType: "System", title: "Lead created", system: true, at: new Date() }],
    });
    res.status(201).json({ success: true, data: lead, message: "Lead created" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function getLead(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const lead = await Lead.findOne({ _id: req.params.id, ownerId }).lean();
    if (!lead) return res.status(404).json({ success: false, message: "Lead not found" });
    res.json({ success: true, data: lead });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateLead(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const existing = await Lead.findOne({ _id: req.params.id, ownerId });
    if (!existing) return res.status(404).json({ success: false, message: "Lead not found" });
    if (existing.status === "Converted") {
      return res.status(409).json({ success: false, message: "Converted leads are read-only" });
    }
    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: cleanBody(req.body || {}) },
      { new: true }
    );
    res.json({ success: true, data: lead, message: "Lead updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PUT /api/leads/:id/status   { status }
async function updateLeadStatus(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { status } = req.body || {};
    if (!Lead.LEAD_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    const lead = await Lead.findOne({ _id: req.params.id, ownerId });
    if (!lead) return res.status(404).json({ success: false, message: "Lead not found" });
    if (lead.status === "Converted") {
      return res.status(409).json({ success: false, message: "Converted leads are read-only" });
    }
    if (lead.status !== status) {
      lead.status = status;
      lead.activities.push({
        commType: "System",
        title: `Stage changed to ${status}`,
        system: true,
        at: new Date(),
      });
      await lead.save();
    }
    res.json({ success: true, data: lead, message: "Status updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/leads/:id/activities  { commType, title, note, nextAction, at, nextFollowUpAt }
async function addActivity(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const lead = await Lead.findOne({ _id: req.params.id, ownerId });
    if (!lead) return res.status(404).json({ success: false, message: "Lead not found" });

    const { commType, title, note, nextAction, at, nextFollowUpAt } = req.body || {};
    const when = at ? new Date(at) : new Date();
    lead.activities.push({
      commType: commType || "Call",
      title: title || "",
      note: note || "",
      nextAction: nextAction || "",
      at: when,
      system: false,
    });
    lead.lastFollowUpAt = when;
    if (nextFollowUpAt) lead.nextFollowUpAt = new Date(nextFollowUpAt);
    await lead.save();
    res.status(201).json({ success: true, data: lead, message: "Activity logged" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/leads/:id/convert  { projectManager?, expectedStartDate?, expectedCompletionDate? }
async function convertToProject(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const lead = await Lead.findOne({ _id: req.params.id, ownerId });
    if (!lead) return res.status(404).json({ success: false, message: "Lead not found" });
    if (lead.convertedProjectId) {
      return res.status(409).json({ success: false, message: "Lead already converted" });
    }

    // Assign a sequential project code: STP-<year>-<0001..>.
    const year = new Date().getFullYear();
    const seq = (await Project.countDocuments({ ownerId })) + 1;
    const code = `STP-${year}-${String(seq).padStart(4, "0")}`;

    const { projectManager, expectedStartDate, expectedCompletionDate } = req.body || {};

    const project = await Project.create({
      ownerId,
      code,
      convertedFromLeadId: lead._id,
      projectName: `${lead.customerName}${lead.companyName ? ` – ${lead.companyName}` : ""} Solar Project`,
      contactName: lead.customerName,
      contactPhone: lead.mobile,
      contactEmail: lead.email,
      city: lead.city,
      state: lead.state,
      pincode: lead.pincode,
      propertyType: mapPropertyType(lead.customerType),
      capacityKw: lead.systemSizeKw || 0,
      monthlyBill: lead.monthlyBill ? String(lead.monthlyBill) : "",
      budget: lead.expectedValue ? String(lead.expectedValue) : "",
      message: [
        lead.notes,
        projectManager ? `PM: ${projectManager}` : "",
        expectedStartDate ? `Start: ${expectedStartDate}` : "",
        expectedCompletionDate ? `Target: ${expectedCompletionDate}` : "",
      ].filter(Boolean).join(" | "),
      interactionStatus: "Won",
      projectStatus: "Design & Approval",
      proposalStatus: "Approved",
      quotedAmount: lead.expectedValue || null,

      // Migrate assigned team member, files, and the full follow-up history so
      // all tools open with the complete customer context from day one.
      assignedTo: lead.assignedTo || "",
      attachments: (lead.attachments || []).map((a) => ({
        name: a.name, url: a.url, type: a.type,
      })),
      activities: (lead.activities || []).map((a) => ({
        commType: a.commType, title: a.title, note: a.note,
        nextAction: a.nextAction, at: a.at, system: a.system,
      })),
    });

    lead.status = "Converted";
    lead.convertedProjectId = project._id;
    lead.convertedProjectCode = code;
    lead.convertedAt = new Date();
    lead.activities.push({
      commType: "System",
      title: `Converted to project ${code}`,
      system: true,
      at: new Date(),
    });
    await lead.save();

    res.status(201).json({
      success: true,
      data: { lead, project },
      message: `Converted to project ${code}`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteLead(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const lead = await Lead.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!lead) return res.status(404).json({ success: false, message: "Lead not found" });
    res.json({ success: true, message: "Lead deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  listLeads,
  leadStats,
  createLead,
  getLead,
  updateLead,
  updateLeadStatus,
  addActivity,
  convertToProject,
  deleteLead,
};
