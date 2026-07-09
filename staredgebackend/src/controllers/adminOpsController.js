// Super Admin operations & intelligence: feature-usage analytics, customer
// success/health, rule-based business insights, an NL admin assistant, audit
// log access, license/credit management, data export, platform performance,
// and maintenance mode. All data is real (aggregated across tenants).
const os = require("os");
const { logAudit } = require("../utils/audit");
const User = require("../models/User");
const Project = require("../models/Project");
const ProjectWorkspace = require("../models/ProjectWorkspace");
const Lead = require("../models/Lead");
const Proposal = require("../models/Proposal");
const Invoice = require("../models/Invoice");
const Transaction = require("../models/Transaction");
const Task = require("../models/Task");
const AuditLog = require("../models/AuditLog");
const PlatformSetting = require("../models/PlatformSetting");

const TENANT = { role: { $ne: "admin" } };
const DAY = 24 * 60 * 60 * 1000;

function monthStart() {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

const pricing = { free: 0, trial: 0, pro: 2999, enterprise: 9999 };

// --- Feature Usage Analytics ------------------------------------------------

async function featureStat(model, match, dateField = "createdAt") {
  const since = monthStart();
  const [owners, total, thisMonth] = await Promise.all([
    model.distinct("ownerId", match),
    model.countDocuments(match),
    model.countDocuments({ ...match, [dateField]: { $gte: since } }),
  ]);
  return { companies: owners.length, total, thisMonth };
}

// GET /api/admin/feature-usage
async function featureUsage(req, res) {
  try {
    const [proposal, design, boq, finance, crm, project, task, bookkeeping] = await Promise.all([
      featureStat(Proposal, {}),
      featureStat(ProjectWorkspace, { "layout.panelCount": { $gt: 0 } }, "updatedAt"),
      featureStat(ProjectWorkspace, { "boq.items.0": { $exists: true } }, "updatedAt"),
      featureStat(ProjectWorkspace, { "finance.results": { $ne: null } }, "updatedAt"),
      featureStat(Lead, {}),
      featureStat(Project, {}),
      featureStat(Task, {}),
      featureStat(Transaction, {}),
    ]);

    const features = [
      { key: "proposal", label: "Proposal Tool", unit: "proposals", ...proposal },
      { key: "design", label: "Design Tool", unit: "designs", ...design },
      { key: "boq", label: "BOQ Generator", unit: "BOQs", ...boq },
      { key: "finance", label: "Financial Analysis", unit: "analyses", ...finance },
      { key: "crm", label: "CRM / Leads", unit: "leads", ...crm },
      { key: "project", label: "Project Module", unit: "projects", ...project },
      { key: "task", label: "Tasks & Calendar", unit: "tasks", ...task },
      { key: "bookkeeping", label: "Bookkeeping", unit: "entries", ...bookkeeping },
      { key: "loan", label: "Loan Module", unit: "applications", companies: 0, total: 0, thisMonth: 0 },
    ].sort((a, b) => b.companies - a.companies);

    res.json({ success: true, data: { features } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// --- Customer Success / Health ----------------------------------------------

function healthScore(user, projectCount) {
  let score = 100;
  const reasons = [];
  if (!user.lastActiveAt) {
    score -= 50;
    reasons.push("never active");
  } else {
    const days = Math.floor((Date.now() - new Date(user.lastActiveAt).getTime()) / DAY);
    if (days > 30) {
      score -= 40;
      reasons.push(`inactive ${days}d`);
    } else if (days > 14) {
      score -= 20;
      reasons.push(`quiet ${days}d`);
    } else if (days > 7) {
      score -= 10;
    }
  }
  if (projectCount === 0) {
    score -= 25;
    reasons.push("no projects");
  } else if (projectCount < 3) {
    score -= 10;
  }
  if (user.plan === "pro" || user.plan === "enterprise") score += 10;
  score = Math.max(0, Math.min(100, score));
  const band = score < 40 ? "critical" : score < 70 ? "at-risk" : "healthy";
  return { score, band, reasons };
}

// GET /api/admin/customer-success
async function customerSuccess(req, res) {
  try {
    const users = await User.find(TENANT).select("companyName name email plan lastActiveAt createdAt").lean();
    const counts = await Project.aggregate([{ $group: { _id: "$ownerId", count: { $sum: 1 } } }]);
    const projMap = new Map(counts.map((c) => [String(c._id), c.count]));

    let healthy = 0;
    let atRisk = 0;
    let critical = 0;
    let scoreSum = 0;

    const scored = users.map((u) => {
      const pc = projMap.get(String(u._id)) || 0;
      const h = healthScore(u, pc);
      scoreSum += h.score;
      if (h.band === "healthy") healthy += 1;
      else if (h.band === "at-risk") atRisk += 1;
      else critical += 1;
      return {
        _id: String(u._id),
        company: u.companyName || u.name || u.email,
        email: u.email,
        plan: u.plan,
        projects: pc,
        lastActiveAt: u.lastActiveAt,
        score: h.score,
        band: h.band,
        reasons: h.reasons,
      };
    });

    scored.sort((a, b) => a.score - b.score);

    res.json({
      success: true,
      data: {
        summary: {
          total: users.length,
          healthy,
          atRisk,
          critical,
          avgScore: users.length ? Math.round(scoreSum / users.length) : 0,
        },
        atRisk: scored.filter((s) => s.band !== "healthy").slice(0, 25),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// --- AI Business Insights (rule-based, actionable) --------------------------

// GET /api/admin/insights
async function insights(req, res) {
  try {
    const since30 = new Date(Date.now() - 30 * DAY);
    const since7 = new Date(Date.now() - 7 * DAY);

    const [inactive30, trials, paid, newThisWeek, topState, topCity, planRows] = await Promise.all([
      User.countDocuments({ ...TENANT, $or: [{ lastActiveAt: { $lt: since30 } }, { lastActiveAt: null }] }),
      User.countDocuments({ ...TENANT, plan: "trial" }),
      User.countDocuments({ ...TENANT, plan: { $in: ["pro", "enterprise"] } }),
      User.countDocuments({ ...TENANT, createdAt: { $gte: since7 } }),
      User.aggregate([{ $match: { ...TENANT, state: { $ne: "" } } }, { $group: { _id: "$state", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 }]),
      Project.aggregate([{ $match: { city: { $ne: "" } } }, { $group: { _id: "$city", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 }]),
      User.aggregate([{ $match: TENANT }, { $group: { _id: "$plan", n: { $sum: 1 } } }]),
    ]);

    const planCounts = { free: 0, trial: 0, pro: 0, enterprise: 0 };
    planRows.forEach((r) => (planCounts[r._id] = r.n));
    const mrr = (planCounts.pro || 0) * pricing.pro + (planCounts.enterprise || 0) * pricing.enterprise;

    // Feature usage to surface most/least used.
    const usageResp = await Promise.all([
      Proposal.distinct("ownerId", {}),
      ProjectWorkspace.distinct("ownerId", { "layout.panelCount": { $gt: 0 } }),
      Lead.distinct("ownerId", {}),
      Transaction.distinct("ownerId", {}),
    ]);
    const usage = [
      { label: "Proposal Tool", n: usageResp[0].length },
      { label: "Design Tool", n: usageResp[1].length },
      { label: "CRM", n: usageResp[2].length },
      { label: "Bookkeeping", n: usageResp[3].length },
    ].sort((a, b) => b.n - a.n);

    const cards = [];
    if (inactive30 > 0)
      cards.push({
        id: "churn",
        tone: "warning",
        title: "Churn risk",
        detail: `${inactive30} companies haven't logged in for 30+ days. Trigger a re-engagement campaign.`,
        action: "Re-engage inactive users",
      });
    if (trials > 0)
      cards.push({
        id: "upgrade",
        tone: "success",
        title: "Upgrade opportunity",
        detail: `${trials} companies are on Trial. A targeted upgrade offer could convert them to paid.`,
        action: "Send upgrade offer",
      });
    if (usage.length)
      cards.push({
        id: "top-feature",
        tone: "info",
        title: "Most-used feature",
        detail: `${usage[0].label} leads adoption (${usage[0].n} companies). Double down on what's working.`,
      });
    if (usage.length > 1)
      cards.push({
        id: "least-feature",
        tone: "info",
        title: "Under-adopted feature",
        detail: `${usage[usage.length - 1].label} is used by only ${usage[usage.length - 1].n} companies — consider onboarding nudges.`,
      });
    if (topState[0])
      cards.push({ id: "top-state", tone: "info", title: "Top growing state", detail: `${topState[0]._id} leads with ${topState[0].n} companies.` });
    if (topCity[0])
      cards.push({ id: "top-city", tone: "info", title: "Busiest city", detail: `${topCity[0]._id} has the most projects (${topCity[0].n}).` });
    cards.push({
      id: "revenue",
      tone: "success",
      title: "Revenue forecast",
      detail: `Current MRR is ₹${mrr.toLocaleString("en-IN")} (≈ ₹${(mrr * 12).toLocaleString("en-IN")} ARR) from ${paid} paid companies.`,
    });
    if (newThisWeek > 0)
      cards.push({ id: "growth", tone: "success", title: "Fresh signups", detail: `${newThisWeek} new companies joined this week.` });

    res.json({ success: true, data: { insights: cards } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// --- AI Admin Assistant (natural-language query over real data) -------------

async function answerQuestion(q) {
  const t = q.toLowerCase();
  const has = (...w) => w.every((x) => t.includes(x));
  const hasAny = (...w) => w.some((x) => t.includes(x));

  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);

  // Revenue
  if (hasAny("revenue", "mrr", "arr", "earning", "money")) {
    const rows = await User.aggregate([{ $match: { ...TENANT, plan: { $in: ["pro", "enterprise"] } } }, { $group: { _id: "$plan", n: { $sum: 1 } } }]);
    const c = { pro: 0, enterprise: 0 };
    rows.forEach((r) => (c[r._id] = r.n));
    const mrr = c.pro * pricing.pro + c.enterprise * pricing.enterprise;
    return { answer: `Current MRR is ₹${mrr.toLocaleString("en-IN")} (≈ ₹${(mrr * 12).toLocaleString("en-IN")} ARR) from ${c.pro + c.enterprise} paid companies.` };
  }
  // Proposals today / total
  if (t.includes("proposal")) {
    const today = t.includes("today");
    const n = await Proposal.countDocuments(today ? { createdAt: { $gte: startToday } } : {});
    return { answer: `${n.toLocaleString("en-IN")} proposals generated ${today ? "today" : "in total"}.` };
  }
  // Inactive / not logged in
  if (hasAny("inactive", "not logged", "not login", "haven't logged", "dormant")) {
    const since = new Date(Date.now() - 30 * DAY);
    const list = await User.find({ ...TENANT, $or: [{ lastActiveAt: { $lt: since } }, { lastActiveAt: null }] })
      .select("companyName email")
      .limit(15)
      .lean();
    return {
      answer: `${list.length >= 15 ? "15+" : list.length} companies have been inactive for 30+ days.`,
      rows: list.map((u) => ({ label: u.companyName || u.email, value: u.email })),
    };
  }
  // Subscription expiring
  if (hasAny("expire", "expiring", "renew", "renewal") && hasAny("week", "soon", "this")) {
    const soon = new Date(Date.now() + 7 * DAY);
    const list = await User.find({ ...TENANT, planRenewsAt: { $ne: null, $lte: soon } })
      .select("companyName email planRenewsAt")
      .lean();
    return {
      answer: `${list.length} subscriptions are due to renew within 7 days.`,
      rows: list.map((u) => ({ label: u.companyName || u.email, value: new Date(u.planRenewsAt).toLocaleDateString("en-IN") })),
    };
  }
  // State with most active users
  if (has("state") || (hasAny("which", "top", "highest", "most") && t.includes("state"))) {
    const since = new Date(Date.now() - 30 * DAY);
    const rows = await User.aggregate([
      { $match: { ...TENANT, state: { $ne: "" }, lastActiveAt: { $gte: since } } },
      { $group: { _id: "$state", n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 5 },
    ]);
    if (!rows.length) return { answer: "No active-user location data yet." };
    return {
      answer: `${rows[0]._id} has the most active users (${rows[0].n}).`,
      rows: rows.map((r) => ({ label: r._id, value: `${r.n} active` })),
    };
  }
  // Trials
  if (t.includes("trial")) {
    const n = await User.countDocuments({ ...TENANT, plan: "trial" });
    return { answer: `${n} companies are currently on a Trial plan.` };
  }
  // Companies / users total
  if (hasAny("how many compan", "total compan", "how many user", "total user", "number of compan", "number of user")) {
    const n = await User.countDocuments(TENANT);
    return { answer: `There are ${n.toLocaleString("en-IN")} registered companies on the platform.` };
  }
  // Leads / projects / designs today
  if (hasAny("lead", "project", "design", "boq", "task")) {
    const today = t.includes("today");
    const range = today ? { createdAt: { $gte: startToday } } : {};
    let model = Project;
    let noun = "projects";
    if (t.includes("lead")) { model = Lead; noun = "leads"; }
    else if (t.includes("task")) { model = Task; noun = "tasks"; }
    else if (t.includes("design") || t.includes("boq")) {
      const n = await ProjectWorkspace.countDocuments({ "layout.panelCount": { $gt: 0 } });
      return { answer: `${n} solar designs have been created in total.` };
    }
    const n = await model.countDocuments(range);
    return { answer: `${n.toLocaleString("en-IN")} ${noun} ${today ? "created today" : "in total"}.` };
  }

  return {
    answer:
      "I can answer questions about revenue, proposals, companies, trials, inactive users, subscription renewals, and top states. Try: \"How much revenue this month?\" or \"Which companies haven't logged in for 30 days?\"",
  };
}

// POST /api/admin/assistant  { question }
async function assistant(req, res) {
  try {
    const question = String(req.body.question || "").trim();
    if (!question) return res.status(400).json({ success: false, message: "Ask a question." });
    const result = await answerQuestion(question);
    res.json({ success: true, data: { question, ...result } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// --- Audit Logs -------------------------------------------------------------

// GET /api/admin/audit?category=&search=&limit=
async function auditLogs(req, res) {
  try {
    const filter = {};
    if (req.query.category) filter.category = req.query.category;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).trim(), "i");
      filter.$or = [{ action: rx }, { actorEmail: rx }, { targetLabel: rx }];
    }
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const logs = await AuditLog.find(filter).sort({ at: -1 }).limit(limit).lean();
    res.json({ success: true, data: logs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// --- License & Credit Management --------------------------------------------

// PATCH /api/admin/companies/:id/credits  { credits?, limits? }
async function updateCredits(req, res) {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === "admin") return res.status(404).json({ success: false, message: "Company not found" });
    const patch = {};
    if (req.body.credits) {
      ["proposal", "design", "ai"].forEach((k) => {
        if (typeof req.body.credits[k] === "number") patch[`credits.${k}`] = Math.max(0, req.body.credits[k]);
      });
    }
    if (req.body.limits) {
      ["storageMb", "teamMembers", "apiMonthly"].forEach((k) => {
        if (typeof req.body.limits[k] === "number") patch[`limits.${k}`] = Math.max(0, req.body.limits[k]);
      });
    }
    const updated = await User.findByIdAndUpdate(req.params.id, { $set: patch }, { new: true });
    void logAudit(req, "billing.credits_update", {
      category: "billing",
      targetType: "user",
      targetId: String(user._id),
      targetLabel: user.companyName || user.email,
      meta: patch,
    });
    res.json({ success: true, data: { credits: updated.credits, limits: updated.limits }, message: "Credits updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// --- Data Export (CSV) ------------------------------------------------------

function toCsv(rows, columns) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const header = columns.map((c) => c.label).join(",");
  const body = rows.map((r) => columns.map((c) => esc(c.get(r))).join(",")).join("\n");
  return `${header}\n${body}`;
}

// GET /api/admin/export/:type  → text/csv
async function exportData(req, res) {
  try {
    const type = req.params.type;
    let rows = [];
    let columns = [];

    if (type === "companies" || type === "users") {
      rows = await User.find(TENANT).lean();
      columns = [
        { label: "Company", get: (r) => r.companyName || r.name },
        { label: "Email", get: (r) => r.email },
        { label: "Phone", get: (r) => r.phone },
        { label: "City", get: (r) => r.city },
        { label: "State", get: (r) => r.state },
        { label: "Plan", get: (r) => r.plan },
        { label: "Status", get: (r) => r.accountStatus },
        { label: "Joined", get: (r) => r.createdAt?.toISOString?.().slice(0, 10) },
        { label: "LastActive", get: (r) => r.lastActiveAt?.toISOString?.().slice(0, 10) || "" },
      ];
    } else if (type === "projects") {
      rows = await Project.find().lean();
      columns = [
        { label: "Project", get: (r) => r.projectName },
        { label: "Customer", get: (r) => r.contactName },
        { label: "City", get: (r) => r.city },
        { label: "State", get: (r) => r.state },
        { label: "Stage", get: (r) => r.stage },
        { label: "CapacityKw", get: (r) => r.capacityKw },
        { label: "Value", get: (r) => r.quotedAmount || 0 },
      ];
    } else if (type === "proposals") {
      rows = await Proposal.find().lean();
      columns = [
        { label: "Client", get: (r) => r.clientName },
        { label: "CapacityKw", get: (r) => r.systemCapacityKw },
        { label: "Amount", get: (r) => r.quotedAmount },
        { label: "Status", get: (r) => r.status },
        { label: "Created", get: (r) => r.createdAt?.toISOString?.().slice(0, 10) },
      ];
    } else if (type === "revenue") {
      rows = await Transaction.find({ type: "income" }).lean();
      columns = [
        { label: "Date", get: (r) => r.date?.toISOString?.().slice(0, 10) },
        { label: "Category", get: (r) => r.category },
        { label: "Amount", get: (r) => r.amount },
        { label: "Customer", get: (r) => r.customerName || r.partyName },
      ];
    } else if (type === "audit") {
      rows = await AuditLog.find().sort({ at: -1 }).limit(2000).lean();
      columns = [
        { label: "At", get: (r) => r.at?.toISOString?.() },
        { label: "Actor", get: (r) => r.actorEmail },
        { label: "Action", get: (r) => r.action },
        { label: "Target", get: (r) => r.targetLabel },
        { label: "IP", get: (r) => r.ip },
      ];
    } else {
      return res.status(400).json({ success: false, message: "Unknown export type" });
    }

    void logAudit(req, "data.export", { category: "system", meta: { type, count: rows.length } });
    const csv = toCsv(rows, columns);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="staredge-${type}-${Date.now()}.csv"`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// --- Platform Performance ---------------------------------------------------

// GET /api/admin/performance
async function performance(req, res) {
  const mongoose = require("mongoose");
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const load = os.loadavg()[0];
  const cpus = os.cpus().length;
  res.json({
    success: true,
    data: {
      api: "healthy",
      database: mongoose.connection.readyState === 1 ? "healthy" : "critical",
      databaseState: states[mongoose.connection.readyState] || "unknown",
      uptimeSeconds: Math.round(process.uptime()),
      cpuCores: cpus,
      loadAvg1: Math.round(load * 100) / 100,
      loadPct: cpus ? Math.min(100, Math.round((load / cpus) * 100)) : 0,
      memTotalMb: Math.round(totalMem / 1024 / 1024),
      memUsedMb: Math.round((totalMem - freeMem) / 1024 / 1024),
      memUsedPct: Math.round(((totalMem - freeMem) / totalMem) * 100),
      processMemMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      node: process.version,
      platform: `${os.type()} ${os.release()}`,
    },
  });
}

// --- Maintenance Mode -------------------------------------------------------

// GET /api/admin/maintenance
async function getMaintenance(req, res) {
  const s = await PlatformSetting.getSingleton();
  res.json({ success: true, data: { maintenanceMode: s.maintenanceMode, maintenanceMessage: s.maintenanceMessage, maintenanceUntil: s.maintenanceUntil } });
}

// PUT /api/admin/maintenance  { maintenanceMode, maintenanceMessage?, maintenanceUntil? }
async function setMaintenance(req, res) {
  try {
    const s = await PlatformSetting.getSingleton();
    if (typeof req.body.maintenanceMode === "boolean") s.maintenanceMode = req.body.maintenanceMode;
    if (typeof req.body.maintenanceMessage === "string") s.maintenanceMessage = req.body.maintenanceMessage;
    if (req.body.maintenanceUntil !== undefined) s.maintenanceUntil = req.body.maintenanceUntil ? new Date(req.body.maintenanceUntil) : null;
    s.updatedBy = req.user?.email || "";
    await s.save();
    void logAudit(req, s.maintenanceMode ? "system.maintenance_on" : "system.maintenance_off", {
      category: "system",
      meta: { until: s.maintenanceUntil },
    });
    res.json({ success: true, data: s, message: "Maintenance settings updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  featureUsage,
  customerSuccess,
  insights,
  assistant,
  auditLogs,
  updateCredits,
  exportData,
  performance,
  getMaintenance,
  setMaintenance,
};
