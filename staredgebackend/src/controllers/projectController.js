const Project = require("../models/Project");
const ProjectWorkspace = require("../models/ProjectWorkspace");
const Task = require("../models/Task");
const { saveDesignToS3, loadDesignFromS3 } = require("../utils/designStore");

const PROJECT_STAGES = Project.PROJECT_STAGES;

// Projects are scoped to the authenticated EPC user. `authenticate` middleware
// (applied on projectRoutes) sets req.user, so ownerId is the user's id.
function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

// Derive a 0–100 completion percentage from the stage's position on the
// pipeline. An explicit `progress` value on the project always wins.
function stageProgress(project) {
  if (typeof project.progress === "number") return project.progress;
  const idx = PROJECT_STAGES.indexOf(project.stage || "New Project");
  if (idx < 0) return 0;
  return Math.round((idx / (PROJECT_STAGES.length - 1)) * 100);
}

// Count open (Pending / In Progress) tasks per project in one query, returned
// as a { projectId: count } map so list/detail can attach `pendingTasks`.
async function pendingTaskMap(ownerId, projectIds) {
  if (!projectIds.length) return new Map();
  const rows = await Task.aggregate([
    {
      $match: {
        ownerId,
        relatedModule: "Project",
        relatedId: { $in: projectIds.map(String) },
        status: { $in: ["Pending", "In Progress"] },
      },
    },
    { $group: { _id: "$relatedId", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

// Build the lightweight per-tool completion summary the dashboard badges use.
function buildSummary(ws) {
  const safe = ws || {};
  const boq = safe.boq || {};
  const finance = safe.finance || {};
  const layout = safe.layout || {};
  const quotation = safe.quotation || {};

  const paybackYears =
    finance.results && typeof finance.results === "object"
      ? Number(finance.results.paybackPeriod || finance.results.paybackYears || 0) || undefined
      : undefined;

  return {
    boq: {
      complete: Boolean(boq.inputs && Array.isArray(boq.items) && boq.items.length > 0),
      totalAmount: boq.totalAmount || 0,
      updatedAt: boq.updatedAt || undefined,
    },
    finance: {
      complete: Boolean(finance.inputs && finance.results),
      paybackYears,
      updatedAt: finance.updatedAt || undefined,
    },
    layout: {
      complete: Boolean(layout.panelCount && layout.panelCount > 0),
      panelCount: layout.panelCount || 0,
      systemSizeKw: layout.systemSizeKw || 0,
      updatedAt: layout.updatedAt || undefined,
    },
    quotation: {
      complete: Boolean(quotation.total && quotation.total > 0),
      total: quotation.total || 0,
      updatedAt: quotation.updatedAt || undefined,
    },
  };
}

// GET /api/projects
async function listProjects(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const projects = await Project.find({ ownerId }).sort({ updatedAt: -1 }).lean();

    const ids = projects.map((p) => p._id);
    const [workspaces, taskMap] = await Promise.all([
      ProjectWorkspace.find({ projectId: { $in: ids } }).lean(),
      pendingTaskMap(ownerId, ids),
    ]);
    const wsByProject = new Map(workspaces.map((w) => [String(w.projectId), w]));

    const data = projects.map((p) => ({
      ...p,
      progressPct: stageProgress(p),
      pendingTasks: taskMap.get(String(p._id)) || 0,
      workspaceSummary: buildSummary(wsByProject.get(String(p._id))),
    }));

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/projects
async function createProject(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = req.body || {};
    if (!body.projectName || !body.contactName) {
      return res
        .status(400)
        .json({ success: false, message: "projectName and contactName are required" });
    }

    const project = await Project.create({ ...body, ownerId });
    res.status(201).json({ success: true, data: project, message: "Project created" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/projects/:id
async function getProject(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOne({ _id: req.params.id, ownerId }).lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });

    const [ws, taskMap] = await Promise.all([
      ProjectWorkspace.findOne({ projectId: project._id }).lean(),
      pendingTaskMap(ownerId, [project._id]),
    ]);
    res.json({
      success: true,
      data: {
        ...project,
        progressPct: stageProgress(project),
        pendingTasks: taskMap.get(String(project._id)) || 0,
        workspaceSummary: buildSummary(ws),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PUT /api/projects/:id
async function updateProject(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: req.body || {} },
      { new: true }
    );
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });
    res.json({ success: true, data: project, message: "Project updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PUT /api/projects/:id/status
// { interactionStatus?, projectStatus?, stage?, priority?, progress? }
// Moving a card on the Kanban board persists here via `stage`.
async function updateProjectStatus(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const patch = {};
    if (req.body.interactionStatus) patch.interactionStatus = req.body.interactionStatus;
    if (req.body.projectStatus) patch.projectStatus = req.body.projectStatus;
    if (req.body.stage) patch.stage = req.body.stage;
    if (req.body.priority) patch.priority = req.body.priority;
    if (req.body.progress !== undefined) patch.progress = req.body.progress;

    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: patch },
      { new: true }
    );
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });
    res.json({
      success: true,
      data: { ...project.toObject(), progressPct: stageProgress(project) },
      message: "Status updated",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/projects/stats — summary cards for the Project dashboard header.
async function projectStats(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const projects = await Project.find({ ownerId }).lean();

    const now = Date.now();
    const weekAhead = now + 7 * 24 * 60 * 60 * 1000;
    const isCompleted = (p) => p.stage === "Project Completed";
    const isInstalling = (p) =>
      ["Installation", "Testing & Commissioning"].includes(p.stage);

    const totalValue = projects.reduce((sum, p) => sum + (p.quotedAmount || 0), 0);
    const dueThisWeek = projects.filter(
      (p) => !isCompleted(p) && p.dueDate && new Date(p.dueDate).getTime() <= weekAhead
    ).length;

    // Per-stage counts drive the board column badges / analytics.
    const byStage = PROJECT_STAGES.map((stage) => ({
      stage,
      count: projects.filter((p) => (p.stage || "New Project") === stage).length,
    }));

    res.json({
      success: true,
      data: {
        total: projects.length,
        inProgress: projects.filter((p) => !isCompleted(p)).length,
        completed: projects.filter(isCompleted).length,
        totalValue,
        installing: projects.filter(isInstalling).length,
        netMeteringPending: projects.filter((p) => p.stage === "Net Metering").length,
        dueThisWeek,
        byStage,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// DELETE /api/projects/:id
async function deleteProject(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });
    await ProjectWorkspace.deleteOne({ projectId: project._id });
    res.json({ success: true, message: "Project deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/projects/:id/workspace
async function getWorkspace(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOne({ _id: req.params.id, ownerId }).lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });

    let ws = await ProjectWorkspace.findOne({ projectId: project._id });
    if (!ws) {
      ws = await ProjectWorkspace.create({ projectId: project._id, ownerId });
    }

    const data = ws.toObject();

    // When the design lives in S3, that copy is authoritative — hydrate the
    // layout from it so reopening restores exactly what was saved. Falls back
    // to the Mongo mirror if S3 is unconfigured or the object is unreachable.
    if (data.layout?.designKey) {
      const s3Design = await loadDesignFromS3(data.layout.designKey);
      if (s3Design) {
        data.layout = { ...data.layout, ...s3Design };
      }
    }

    res.json({ success: true, data, summary: buildSummary(data) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PUT /api/projects/:id/workspace   { boq?, finance?, layout?, quotation? }
async function saveWorkspace(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOne({ _id: req.params.id, ownerId });
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });

    const patch = {};
    for (const key of ["boq", "finance", "layout", "quotation", "engineering"]) {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    }

    // Persist the design to S3 (authoritative store) when configured, keeping
    // the layout fields in Mongo as a mirror + summary source. The upload is
    // best-effort: a failure must not lose the design, so we still save Mongo.
    if (patch.layout) {
      try {
        const stored = await saveDesignToS3(ownerId, String(project._id), patch.layout);
        if (stored) {
          patch.layout = { ...patch.layout, designKey: stored.key, designUrl: stored.url };
        }
      } catch (err) {
        console.error("[saveWorkspace] S3 design upload failed:", err.message);
      }
    }

    const ws = await ProjectWorkspace.findOneAndUpdate(
      { projectId: project._id },
      { $set: { ...patch, ownerId } },
      { new: true, upsert: true }
    );

    // Keep the project's quoted amount in sync when a quotation total is saved.
    if (patch.quotation && typeof patch.quotation.total === "number") {
      project.quotedAmount = patch.quotation.total;
      await project.save();
    }

    res.json({
      success: true,
      data: ws,
      summary: buildSummary(ws.toObject()),
      message: "Workspace saved",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/projects/:id/versions  { name, note } — snapshot current design.
async function saveVersion(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOne({ _id: req.params.id, ownerId });
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });

    const ws = await ProjectWorkspace.findOne({ projectId: project._id });
    if (!ws) return res.status(400).json({ success: false, message: "Nothing to snapshot yet" });

    ws.versions.push({
      name: req.body.name || `Version ${ws.versions.length + 1}`,
      note: req.body.note || "",
      layout: ws.layout,
      engineering: ws.engineering,
      panelCount: ws.layout?.panelCount || 0,
      systemSizeKw: ws.layout?.systemSizeKw || 0,
      createdAt: new Date(),
    });
    await ws.save();
    res.status(201).json({ success: true, data: ws.versions, message: "Version saved" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/projects/:id/versions
async function listVersions(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOne({ _id: req.params.id, ownerId }).lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });
    const ws = await ProjectWorkspace.findOne({ projectId: project._id }).lean();
    res.json({ success: true, data: ws?.versions || [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/projects/:id/versions/:versionId/restore
async function restoreVersion(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOne({ _id: req.params.id, ownerId });
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });
    const ws = await ProjectWorkspace.findOne({ projectId: project._id });
    if (!ws) return res.status(404).json({ success: false, message: "Workspace not found" });
    const v = ws.versions.id(req.params.versionId);
    if (!v) return res.status(404).json({ success: false, message: "Version not found" });

    if (v.layout) ws.layout = v.layout;
    if (v.engineering) ws.engineering = v.engineering;
    await ws.save();
    res.json({ success: true, data: ws, message: `Restored "${v.name}"` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// DELETE /api/projects/:id/versions/:versionId
async function deleteVersion(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const project = await Project.findOne({ _id: req.params.id, ownerId });
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });
    const ws = await ProjectWorkspace.findOne({ projectId: project._id });
    if (!ws) return res.status(404).json({ success: false, message: "Workspace not found" });
    ws.versions = ws.versions.filter((v) => String(v._id) !== req.params.versionId);
    await ws.save();
    res.json({ success: true, data: ws.versions, message: "Version deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  listProjects,
  createProject,
  getProject,
  updateProject,
  updateProjectStatus,
  projectStats,
  deleteProject,
  getWorkspace,
  saveWorkspace,
  saveVersion,
  listVersions,
  restoreVersion,
  deleteVersion,
};
