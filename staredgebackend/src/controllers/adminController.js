// Super Admin controller — cross-tenant platform analytics & management.
// Every tenant record is scoped by `ownerId` (a User._id string, or the legacy
// "demo-epc"). These handlers aggregate ACROSS all owners to give the Staredge
// platform team a single command center. All routes are guarded by
// authenticate + requireAdmin (see adminRoutes.js).
const bcrypt = require("bcryptjs");
const { logAudit } = require("../utils/audit");
const User = require("../models/User");
const Project = require("../models/Project");
const ProjectWorkspace = require("../models/ProjectWorkspace");
const Lead = require("../models/Lead");
const Proposal = require("../models/Proposal");
const Invoice = require("../models/Invoice");
const Transaction = require("../models/Transaction");
const Task = require("../models/Task");
const Vendor = require("../models/Vendor");
const Integration = require("../models/Integration");

const ONLINE_WINDOW_MS = 5 * 60 * 1000; // "online now" = active in the last 5 min
// Rough India factor: 1 kW rooftop ≈ 1.5 MWh/yr, grid ≈ 0.82 kg CO₂/kWh ⇒
// ~1.23 tonnes CO₂ offset per kW per year.
const CO2_TONNES_PER_KW_YEAR = 1.23;

// Only non-admin tenant accounts count as "companies".
const TENANT = { role: { $ne: "admin" } };

function rangeStart(range) {
  const d = new Date();
  switch (range) {
    case "today":
      d.setHours(0, 0, 0, 0);
      return d;
    case "week":
      d.setDate(d.getDate() - 7);
      return d;
    case "month":
      d.setMonth(d.getMonth() - 1);
      return d;
    case "year":
      d.setFullYear(d.getFullYear() - 1);
      return d;
    default:
      return null; // "all"
  }
}

// Count docs created within the selected range (all-time when range is null).
function createdMatch(since, extra = {}) {
  return since ? { ...extra, createdAt: { $gte: since } } : { ...extra };
}

// Last-6-months [{ name, count, value }] series for any model.
async function monthlySeries(model, match = {}, dateField = "createdAt", sumField = null) {
  const start = new Date();
  start.setMonth(start.getMonth() - 5, 1);
  start.setHours(0, 0, 0, 0);
  const rows = await model.aggregate([
    { $match: { ...match, [dateField]: { $gte: start } } },
    {
      $group: {
        _id: { y: { $year: `$${dateField}` }, m: { $month: `$${dateField}` } },
        count: { $sum: 1 },
        value: sumField ? { $sum: { $ifNull: [`$${sumField}`, 0] } } : { $sum: 0 },
      },
    },
  ]);
  const map = new Map(rows.map((r) => [`${r._id.y}-${r._id.m}`, r]));
  const now = new Date();
  const out = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const r = map.get(`${d.getFullYear()}-${d.getMonth() + 1}`);
    out.push({
      name: d.toLocaleString("en-US", { month: "short" }),
      count: r?.count || 0,
      value: r?.value || 0,
    });
  }
  return out;
}

// GET /api/admin/overview?range=today|week|month|year|all
async function overview(req, res) {
  try {
    const since = rangeStart(req.query.range);
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS);

    const [
      companies,
      activeToday,
      onlineNow,
      planRows,
      projects,
      leads,
      tasks,
      proposals,
      designs,
      boqs,
      finances,
      capacityRow,
      incomeRow,
    ] = await Promise.all([
      User.countDocuments(TENANT),
      User.countDocuments({ ...TENANT, lastActiveAt: { $gte: startToday } }),
      User.countDocuments({ ...TENANT, lastActiveAt: { $gte: onlineSince } }),
      User.aggregate([{ $match: TENANT }, { $group: { _id: "$plan", count: { $sum: 1 } } }]),
      Project.countDocuments(createdMatch(since)),
      Lead.countDocuments(createdMatch(since)),
      Task.countDocuments(createdMatch(since)),
      Proposal.countDocuments(createdMatch(since)),
      ProjectWorkspace.countDocuments(createdMatch(since, { "layout.panelCount": { $gt: 0 } })),
      ProjectWorkspace.countDocuments(createdMatch(since, { "boq.items.0": { $exists: true } })),
      ProjectWorkspace.countDocuments(createdMatch(since, { "finance.results": { $ne: null } })),
      Project.aggregate([{ $group: { _id: null, kw: { $sum: "$capacityKw" } } }]),
      Transaction.aggregate([
        { $match: { type: "income" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    const planCounts = { free: 0, trial: 0, pro: 0, enterprise: 0 };
    planRows.forEach((r) => {
      if (r._id in planCounts) planCounts[r._id] = r.count;
    });
    const pricing = User.PLAN_PRICING;
    const mrr = User.PAID_PLANS.reduce((s, p) => s + (planCounts[p] || 0) * pricing[p], 0);
    const totalKw = capacityRow[0]?.kw || 0;

    res.json({
      success: true,
      data: {
        range: req.query.range || "all",
        totalCompanies: companies,
        totalUsers: companies, // one user per company in this data model
        activeToday,
        onlineNow,
        freeUsers: planCounts.free,
        trialUsers: planCounts.trial,
        paidUsers: planCounts.pro + planCounts.enterprise,
        planCounts,
        mrr,
        arr: mrr * 12,
        platformRevenue: mrr, // recurring subscription revenue this month
        tenantIncome: incomeRow[0]?.total || 0, // aggregate EPC business income across tenants
        totalProposals: proposals,
        totalDesigns: designs,
        totalBoqs: boqs,
        totalFinanceAnalyses: finances,
        totalProjects: projects,
        totalLeads: leads,
        totalTasks: tasks,
        loanApplications: 0, // no loan model yet
        installedCapacityMw: Math.round((totalKw / 1000) * 100) / 100,
        co2OffsetTonnes: Math.round(totalKw * CO2_TONNES_PER_KW_YEAR),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/admin/analytics
async function analytics(req, res) {
  try {
    const [
      registrations,
      proposalsSeries,
      projectsSeries,
      leadsSeries,
      leadSources,
      leadStatuses,
      projectStages,
      designScale,
      totalLeads,
      convertedLeads,
      proposalsSent,
      paidUsers,
    ] = await Promise.all([
      monthlySeries(User, TENANT),
      monthlySeries(Proposal),
      monthlySeries(Project),
      monthlySeries(Lead),
      Lead.aggregate([{ $group: { _id: "$source", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Lead.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Project.aggregate([{ $group: { _id: "$stage", count: { $sum: 1 } } }]),
      Project.aggregate([{ $group: { _id: "$propertyType", count: { $sum: 1 } } }]),
      Lead.countDocuments({}),
      Lead.countDocuments({ status: "Converted" }),
      Proposal.countDocuments({ status: { $in: ["Sent", "Accepted"] } }),
      User.countDocuments({ ...TENANT, plan: { $in: User.PAID_PLANS } }),
    ]);

    // Acquisition funnel from real signals.
    const funnel = [
      { stage: "Leads", value: totalLeads },
      { stage: "Proposals Sent", value: proposalsSent },
      { stage: "Converted", value: convertedLeads },
      { stage: "Paid Customers", value: paidUsers },
    ];

    res.json({
      success: true,
      data: {
        registrations,
        proposalsSeries,
        projectsSeries,
        leadsSeries,
        leadSources: leadSources.map((r) => ({ label: r._id || "Unknown", count: r.count })),
        leadStatuses: leadStatuses.map((r) => ({ label: r._id || "Unknown", count: r.count })),
        projectStages: projectStages.map((r) => ({ label: r._id || "New Project", count: r.count })),
        designScale: designScale.map((r) => ({ label: r._id || "Residential", count: r.count })),
        funnel,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// Resolve ownerId -> company name for activity/geo labelling.
async function ownerNameMap() {
  const users = await User.find(TENANT).select("companyName name email").lean();
  const map = new Map(users.map((u) => [String(u._id), u.companyName || u.name || u.email]));
  map.set("demo-epc", "Demo EPC");
  return map;
}

// GET /api/admin/activity?limit=30 — merged real-time feed across collections.
async function activity(req, res) {
  try {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const names = await ownerNameMap();
    const label = (id) => names.get(String(id)) || "A company";

    const [users, projects, leads, proposals, invoices] = await Promise.all([
      User.find(TENANT).select("companyName name email createdAt").sort({ createdAt: -1 }).limit(limit).lean(),
      Project.find().select("projectName ownerId stage createdAt updatedAt").sort({ updatedAt: -1 }).limit(limit).lean(),
      Lead.find().select("customerName ownerId source createdAt").sort({ createdAt: -1 }).limit(limit).lean(),
      Proposal.find().select("clientName ownerId quotedAmount createdAt").sort({ createdAt: -1 }).limit(limit).lean(),
      Invoice.find().select("customerName ownerId total ownerId createdAt").sort({ createdAt: -1 }).limit(limit).lean(),
    ]);

    const feed = [];
    users.forEach((u) =>
      feed.push({
        type: "company",
        icon: "company",
        title: `${u.companyName || u.name || u.email} registered`,
        actor: u.companyName || u.name || u.email,
        at: u.createdAt,
      })
    );
    projects.forEach((p) =>
      feed.push({
        type: p.stage === "Project Completed" ? "project-done" : "project",
        icon: p.stage === "Project Completed" ? "check" : "project",
        title:
          p.stage === "Project Completed"
            ? `${label(p.ownerId)} completed "${p.projectName}"`
            : `${label(p.ownerId)} — "${p.projectName}" is at ${p.stage}`,
        actor: label(p.ownerId),
        at: p.updatedAt || p.createdAt,
      })
    );
    leads.forEach((l) =>
      feed.push({
        type: "lead",
        icon: "lead",
        title: `${label(l.ownerId)} added a lead (${l.source || "Direct"})`,
        actor: label(l.ownerId),
        at: l.createdAt,
      })
    );
    proposals.forEach((p) =>
      feed.push({
        type: "proposal",
        icon: "proposal",
        title: `${label(p.ownerId)} generated a proposal for ${p.clientName}`,
        actor: label(p.ownerId),
        at: p.createdAt,
      })
    );
    invoices.forEach((inv) =>
      feed.push({
        type: "invoice",
        icon: "invoice",
        title: `${label(inv.ownerId)} raised an invoice (₹${Math.round(inv.total || 0).toLocaleString("en-IN")})`,
        actor: label(inv.ownerId),
        at: inv.createdAt,
      })
    );

    feed.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    res.json({ success: true, data: feed.slice(0, limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/admin/geo — activity grouped by state & city for the India map.
async function geo(req, res) {
  try {
    const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS);
    const [byStateUsers, byStateProjects, byCityProjects, activeByCity] = await Promise.all([
      User.aggregate([{ $match: TENANT }, { $group: { _id: "$state", companies: { $sum: 1 } } }]),
      Project.aggregate([{ $group: { _id: "$state", projects: { $sum: 1 }, kw: { $sum: "$capacityKw" } } }]),
      Project.aggregate([
        { $group: { _id: "$city", projects: { $sum: 1 }, kw: { $sum: "$capacityKw" } } },
        { $sort: { projects: -1 } },
        { $limit: 40 },
      ]),
      User.aggregate([
        { $match: { ...TENANT, lastActiveAt: { $gte: onlineSince } } },
        { $group: { _id: "$city", active: { $sum: 1 } } },
      ]),
    ]);

    const stateMap = new Map();
    const put = (name, patch) => {
      if (!name) return;
      const cur = stateMap.get(name) || { state: name, companies: 0, projects: 0, kw: 0 };
      stateMap.set(name, { ...cur, ...patch(cur) });
    };
    byStateUsers.forEach((r) => put(r._id, (c) => ({ companies: c.companies + r.companies })));
    byStateProjects.forEach((r) => put(r._id, (c) => ({ projects: c.projects + r.projects, kw: c.kw + (r.kw || 0) })));

    const activeCityMap = new Map(activeByCity.map((r) => [r._id, r.active]));
    const cities = byCityProjects
      .filter((r) => r._id)
      .map((r) => ({
        city: r._id,
        projects: r.projects,
        kw: Math.round(r.kw || 0),
        activeUsers: activeCityMap.get(r._id) || 0,
      }));

    res.json({
      success: true,
      data: {
        byState: Array.from(stateMap.values()).sort((a, b) => b.companies - a.companies),
        cities,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/admin/companies?search=&plan=&status=&sort=
async function listCompanies(req, res) {
  try {
    const filter = { ...TENANT };
    if (req.query.plan) filter.plan = req.query.plan;
    if (req.query.status) filter.accountStatus = req.query.status;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).trim(), "i");
      filter.$or = [{ companyName: rx }, { name: rx }, { email: rx }, { city: rx }, { phone: rx }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    const ids = users.map((u) => String(u._id));

    const [projAgg, propAgg, leadAgg, designAgg, revAgg] = await Promise.all([
      Project.aggregate([
        { $match: { ownerId: { $in: ids } } },
        { $group: { _id: "$ownerId", count: { $sum: 1 }, kw: { $sum: "$capacityKw" }, value: { $sum: { $ifNull: ["$quotedAmount", 0] } } } },
      ]),
      Proposal.aggregate([{ $match: { ownerId: { $in: ids } } }, { $group: { _id: "$ownerId", count: { $sum: 1 } } }]),
      Lead.aggregate([{ $match: { ownerId: { $in: ids } } }, { $group: { _id: "$ownerId", count: { $sum: 1 } } }]),
      ProjectWorkspace.aggregate([
        { $match: { ownerId: { $in: ids }, "layout.panelCount": { $gt: 0 } } },
        { $group: { _id: "$ownerId", count: { $sum: 1 } } },
      ]),
      Transaction.aggregate([
        { $match: { ownerId: { $in: ids }, type: "income" } },
        { $group: { _id: "$ownerId", total: { $sum: "$amount" } } },
      ]),
    ]);
    const idx = (rows) => new Map(rows.map((r) => [String(r._id), r]));
    const proj = idx(projAgg);
    const prop = idx(propAgg);
    const lead = idx(leadAgg);
    const design = idx(designAgg);
    const rev = idx(revAgg);

    const data = users.map((u) => {
      const id = String(u._id);
      const p = proj.get(id);
      return {
        _id: id,
        companyName: u.companyName || u.name || "—",
        email: u.email,
        phone: u.phone,
        city: u.city,
        state: u.state,
        epcType: u.epcType,
        plan: u.plan,
        accountStatus: u.accountStatus,
        verificationStatus: u.verificationStatus,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
        lastActiveAt: u.lastActiveAt,
        projects: p?.count || 0,
        capacityKw: Math.round(p?.kw || 0),
        pipelineValue: Math.round(p?.value || 0),
        proposals: prop.get(id)?.count || 0,
        designs: design.get(id)?.count || 0,
        leads: lead.get(id)?.count || 0,
        revenue: Math.round(rev.get(id)?.total || 0),
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/admin/companies/:id — deep view of one company.
async function getCompany(req, res) {
  try {
    const user = await User.findOne({ _id: req.params.id, ...TENANT }).lean();
    if (!user) return res.status(404).json({ success: false, message: "Company not found" });
    const ownerId = String(user._id);

    const [projects, proposals, leads, tasks, invoices, income] = await Promise.all([
      Project.find({ ownerId }).select("projectName stage capacityKw quotedAmount updatedAt").sort({ updatedAt: -1 }).limit(10).lean(),
      Proposal.countDocuments({ ownerId }),
      Lead.countDocuments({ ownerId }),
      Task.countDocuments({ ownerId }),
      Invoice.countDocuments({ ownerId }),
      Transaction.aggregate([{ $match: { ownerId, type: "income" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    ]);

    res.json({
      success: true,
      data: {
        company: user,
        counts: {
          proposals,
          leads,
          tasks,
          invoices,
          projects: projects.length,
          revenue: Math.round(income[0]?.total || 0),
        },
        recentProjects: projects,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/admin/users — lighter table for user management.
async function listUsers(req, res) {
  try {
    const filter = { ...TENANT };
    if (req.query.plan) filter.plan = req.query.plan;
    if (req.query.status) filter.accountStatus = req.query.status;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).trim(), "i");
      filter.$or = [{ companyName: rx }, { name: rx }, { email: rx }, { phone: rx }];
    }
    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PATCH /api/admin/users/:id — change plan / suspend / activate.
async function updateUser(req, res) {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: "User not found" });
    if (target.role === "admin") {
      return res.status(403).json({ success: false, message: "Admin accounts cannot be modified here." });
    }

    const patch = {};
    if (req.body.plan && ["free", "trial", "pro", "enterprise"].includes(req.body.plan)) patch.plan = req.body.plan;
    if (req.body.accountStatus && ["active", "suspended"].includes(req.body.accountStatus))
      patch.accountStatus = req.body.accountStatus;
    if (req.body.verificationStatus && ["pending", "approved", "rejected"].includes(req.body.verificationStatus))
      patch.verificationStatus = req.body.verificationStatus;

    // Suspending revokes the refresh token so any open session dies on refresh.
    if (patch.accountStatus === "suspended") patch.refreshToken = null;

    const user = await User.findByIdAndUpdate(req.params.id, { $set: patch }, { new: true });
    void logAudit(req, patch.accountStatus ? `user.${patch.accountStatus}` : "user.update", {
      category: patch.plan ? "billing" : "user",
      targetType: "user",
      targetId: String(user._id),
      targetLabel: user.companyName || user.email,
      meta: patch,
    });
    res.json({ success: true, data: user, message: "User updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/admin/users/:id/reset-password — set a new password (or generate one).
async function resetPassword(req, res) {
  try {
    const target = await User.findById(req.params.id).select("+password");
    if (!target) return res.status(404).json({ success: false, message: "User not found" });
    if (target.role === "admin") {
      return res.status(403).json({ success: false, message: "Use a secure flow to reset admin passwords." });
    }
    const newPassword =
      (req.body.password && String(req.body.password)) ||
      Math.random().toString(36).slice(-10); // temporary password when none supplied
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });
    }
    target.password = newPassword; // pre-save hook re-hashes
    target.refreshToken = null;
    await target.save({ validateBeforeSave: false });
    void logAudit(req, "user.reset_password", {
      category: "security",
      targetType: "user",
      targetId: String(target._id),
      targetLabel: target.companyName || target.email,
    });
    res.json({ success: true, message: "Password reset", tempPassword: newPassword });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// DELETE /api/admin/users/:id — remove a tenant account (their records are kept).
async function deleteUser(req, res) {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: "User not found" });
    if (target.role === "admin") {
      return res.status(403).json({ success: false, message: "Admin accounts cannot be deleted." });
    }
    await target.deleteOne();
    void logAudit(req, "user.delete", {
      category: "user",
      targetType: "user",
      targetId: String(target._id),
      targetLabel: target.companyName || target.email,
    });
    res.json({ success: true, message: "Account deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/admin/health — best-effort platform health snapshot.
async function health(req, res) {
  const mongoose = require("mongoose");
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  const dbState = states[mongoose.connection.readyState] || "unknown";
  const mem = process.memoryUsage();
  res.json({
    success: true,
    data: {
      api: "healthy",
      database: dbState === "connected" ? "healthy" : "critical",
      databaseState: dbState,
      uptimeSeconds: Math.round(process.uptime()),
      memoryUsedMb: Math.round(mem.rss / 1024 / 1024),
      node: process.version,
    },
  });
}

module.exports = {
  overview,
  analytics,
  activity,
  geo,
  listCompanies,
  getCompany,
  listUsers,
  updateUser,
  resetPassword,
  deleteUser,
  health,
};
