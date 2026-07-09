const SiteSurvey = require("../models/SiteSurvey");
const Project = require("../models/Project");
const Task = require("../models/Task");

// Surveys are scoped to the authenticated EPC user (same convention as projects).
function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

// Sequential survey code: SRV-<year>-<0001..>.
async function nextSurveyCode(ownerId) {
  const year = new Date().getFullYear();
  const seq = (await SiteSurvey.countDocuments({ ownerId })) + 1;
  return `SRV-${year}-${String(seq).padStart(4, "0")}`;
}

// Append a timeline event, de-duplicating consecutive identical milestones so a
// double-save doesn't spam the timeline.
function pushTimeline(survey, event, note = "") {
  const last = survey.timeline[survey.timeline.length - 1];
  if (last && last.event === event && !note) return;
  survey.timeline.push({ event, note, at: new Date() });
}

// Create (or refresh) the linked "Survey" Task in the Task module so scheduled
// surveys show up on the team's task board (PRD §2).
async function upsertSurveyTask(ownerId, survey) {
  const title = `Site Survey — ${survey.customer?.name || survey.code}`;
  const payload = {
    ownerId,
    title,
    description: survey.customer?.address || "",
    taskType: "Survey",
    relatedModule: "Project",
    relatedId: survey.projectId ? String(survey.projectId) : "",
    relatedLabel: survey.code,
    assignTo: "Installation Team",
    assigneeName: survey.assignedEngineer || "",
    dueDate: survey.scheduledDate || null,
    dueTime: survey.scheduledTime || "",
    status: "Pending",
  };

  if (survey.taskId) {
    const updated = await Task.findByIdAndUpdate(survey.taskId, { $set: payload }, { new: true });
    if (updated) return updated;
  }
  const task = await Task.create(payload);
  survey.taskId = task._id;
  return task;
}

// GET /api/surveys?status=&engineer=&range=today|upcoming&projectId=
async function listSurveys(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const q = { ownerId };
    const { status, engineer, range, projectId } = req.query;

    if (status) q.status = status;
    if (engineer) q.assignedEngineer = engineer;
    if (projectId) q.projectId = projectId;

    const now = new Date();
    if (range === "today") {
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      const end = new Date(now); end.setHours(23, 59, 59, 999);
      q.scheduledDate = { $gte: start, $lte: end };
    } else if (range === "upcoming") {
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      q.scheduledDate = { $gt: start };
      q.status = q.status || "Scheduled";
    }

    const surveys = await SiteSurvey.find(q).sort({ scheduledDate: 1, createdAt: -1 }).lean();
    res.json({ success: true, data: surveys });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/surveys/stats — Survey Dashboard cards + analytics (PRD §1 / §12).
async function surveyStats(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const surveys = await SiteSurvey.find({ ownerId }).lean();

    const now = new Date();
    const startToday = new Date(now); startToday.setHours(0, 0, 0, 0);
    const endToday = new Date(now); endToday.setHours(23, 59, 59, 999);

    const isToday = (s) =>
      s.scheduledDate &&
      new Date(s.scheduledDate) >= startToday &&
      new Date(s.scheduledDate) <= endToday;

    const completed = surveys.filter((s) => s.status === "Completed");
    const pending = surveys.filter((s) => ["Scheduled", "In Progress"].includes(s.status));

    const durations = completed.map((s) => s.durationMinutes).filter((d) => typeof d === "number" && d > 0);
    const avgSurveyTime = durations.length
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : 0;

    const decided = surveys.filter((s) => ["Completed", "Cancelled", "Skipped"].includes(s.status));
    const completionRate = decided.length
      ? Math.round((completed.length / decided.length) * 100)
      : 0;

    // Per-engineer performance (assigned vs completed).
    const engMap = new Map();
    for (const s of surveys) {
      const key = s.assignedEngineer || "Unassigned";
      const row = engMap.get(key) || { engineer: key, assigned: 0, completed: 0 };
      row.assigned += 1;
      if (s.status === "Completed") row.completed += 1;
      engMap.set(key, row);
    }

    res.json({
      success: true,
      data: {
        total: surveys.length,
        pending: pending.length,
        completed: completed.length,
        today: surveys.filter(isToday).length,
        upcoming: surveys.filter(
          (s) => s.status === "Scheduled" && s.scheduledDate && new Date(s.scheduledDate) > endToday
        ).length,
        cancelled: surveys.filter((s) => s.status === "Cancelled").length,
        skipped: surveys.filter((s) => s.status === "Skipped").length,
        engineers: [...new Set(surveys.map((s) => s.assignedEngineer).filter(Boolean))],
        avgSurveyTime,
        completionRate,
        byEngineer: [...engMap.values()].sort((a, b) => b.assigned - a.assigned),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/surveys/:id
async function getSurvey(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const survey = await SiteSurvey.findOne({ _id: req.params.id, ownerId }).lean();
    if (!survey) return res.status(404).json({ success: false, message: "Survey not found" });
    res.json({ success: true, data: survey });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/surveys — schedule a new survey (PRD §2). Body may pre-fill customer
// details / projectId. Auto-creates the linked Task and moves the project to the
// "Site Survey" stage.
async function createSurvey(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = req.body || {};

    const code = await nextSurveyCode(ownerId);
    const survey = new SiteSurvey({ ...body, ownerId, code, status: "Scheduled" });

    pushTimeline(survey, "Survey Scheduled");
    if (survey.assignedEngineer) pushTimeline(survey, "Engineer Assigned", survey.assignedEngineer);

    await upsertSurveyTask(ownerId, survey);
    await survey.save();

    // Reflect on the project board.
    if (survey.projectId) {
      await Project.updateOne(
        { _id: survey.projectId, ownerId, stage: "New Project" },
        { $set: { stage: "Site Survey" } }
      );
    }

    res.status(201).json({ success: true, data: survey, message: `Survey ${code} scheduled` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PUT /api/surveys/:id — autosave form data. Detects media uploads and the
// start-of-work transition so the timeline stays accurate.
async function updateSurvey(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const survey = await SiteSurvey.findOne({ _id: req.params.id, ownerId });
    if (!survey) return res.status(404).json({ success: false, message: "Survey not found" });

    const body = req.body || {};
    const hadMedia = (survey.media || []).length;

    // Assign editable fields (whitelist of top-level sections).
    const FIELDS = [
      "assignedEngineer", "scheduledDate", "scheduledTime", "customerNotified",
      "customer", "gps", "site", "electrical", "roofMeasurements", "obstacles",
      "structural", "existingElectrical", "media", "notes", "checklist", "signatures",
    ];
    for (const key of FIELDS) {
      if (body[key] !== undefined) survey[key] = body[key];
    }

    // First edit after scheduling flips the survey to "In Progress".
    if (survey.status === "Scheduled" && body._start !== false) {
      survey.status = "In Progress";
      survey.startedAt = survey.startedAt || new Date();
      pushTimeline(survey, "Survey Started");
    }
    if ((survey.media || []).length > hadMedia) {
      pushTimeline(survey, "Photos Uploaded");
    }
    if (survey.gps?.latitude != null && !survey.gps.capturedAt) {
      survey.gps.capturedAt = new Date();
    }

    await survey.save();
    res.json({ success: true, data: survey, message: "Survey saved" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/surveys/:id/complete — validates the mandatory checklist, then marks
// the survey Completed and records duration (PRD §4).
async function completeSurvey(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const survey = await SiteSurvey.findOne({ _id: req.params.id, ownerId });
    if (!survey) return res.status(404).json({ success: false, message: "Survey not found" });

    const missing = (survey.checklist || [])
      .filter((c) => c.mandatory && !c.done)
      .map((c) => c.label);
    if (missing.length) {
      return res.status(400).json({
        success: false,
        message: `Complete all mandatory items first: ${missing.join(", ")}`,
        missing,
      });
    }

    survey.status = "Completed";
    survey.submittedAt = new Date();
    survey.completedAt = new Date();
    if (survey.startedAt) {
      survey.durationMinutes = Math.max(
        1,
        Math.round((survey.submittedAt.getTime() - new Date(survey.startedAt).getTime()) / 60000)
      );
    }
    pushTimeline(survey, "Survey Submitted");

    // Close the linked task.
    if (survey.taskId) {
      await Task.updateOne(
        { _id: survey.taskId, ownerId },
        { $set: { status: "Completed", completedAt: new Date() } }
      );
    }

    await survey.save();
    res.json({ success: true, data: survey, message: "Survey completed" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/surveys/:id/sync — push survey data into the linked project so the
// Design Tool / Proposal / BOQ / Finance modules open pre-filled (PRD §8).
async function syncToProject(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const survey = await SiteSurvey.findOne({ _id: req.params.id, ownerId });
    if (!survey) return res.status(404).json({ success: false, message: "Survey not found" });
    if (!survey.projectId) {
      return res.status(400).json({ success: false, message: "Survey is not linked to a project" });
    }

    const project = await Project.findOne({ _id: survey.projectId, ownerId });
    if (!project) return res.status(404).json({ success: false, message: "Linked project not found" });

    // Map survey fields onto the project (only overwrite when the survey has a value).
    if (survey.customer?.name) project.contactName = survey.customer.name;
    if (survey.customer?.mobile) project.contactPhone = survey.customer.mobile;
    if (survey.customer?.email) project.contactEmail = survey.customer.email;
    if (survey.customer?.companyName) project.companyName = survey.customer.companyName;
    if (survey.customer?.address) project.address = survey.customer.address;
    if (survey.site?.projectType) project.propertyType = survey.site.projectType;
    if (survey.electrical?.billAmount) project.monthlyBill = String(survey.electrical.billAmount);

    // Advance the pipeline past Site Survey once data is captured.
    if (project.stage === "New Project" || project.stage === "Site Survey") {
      project.stage = "Design in Progress";
    }
    project.activities.push({
      commType: "System",
      title: `Site survey ${survey.code} data synced`,
      system: true,
      at: new Date(),
    });
    await project.save();

    survey.syncedToProjectAt = new Date();
    pushTimeline(survey, "Data Synced to Project");
    await survey.save();

    res.json({ success: true, data: { survey, project }, message: "Survey data synced to project" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/surveys/:id/reschedule  { scheduledDate, scheduledTime, assignedEngineer? }
async function rescheduleSurvey(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const survey = await SiteSurvey.findOne({ _id: req.params.id, ownerId });
    if (!survey) return res.status(404).json({ success: false, message: "Survey not found" });

    if (req.body.scheduledDate !== undefined) survey.scheduledDate = req.body.scheduledDate || null;
    if (req.body.scheduledTime !== undefined) survey.scheduledTime = req.body.scheduledTime || "";
    if (req.body.assignedEngineer !== undefined) survey.assignedEngineer = req.body.assignedEngineer;
    if (survey.status === "Cancelled") survey.status = "Scheduled";

    pushTimeline(survey, "Survey Rescheduled");
    await upsertSurveyTask(ownerId, survey);
    await survey.save();
    res.json({ success: true, data: survey, message: "Survey rescheduled" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/surveys/:id/cancel  { reason? }
async function cancelSurvey(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const survey = await SiteSurvey.findOne({ _id: req.params.id, ownerId });
    if (!survey) return res.status(404).json({ success: false, message: "Survey not found" });

    survey.status = "Cancelled";
    survey.cancelReason = req.body.reason || "";
    pushTimeline(survey, "Survey Cancelled", survey.cancelReason);
    if (survey.taskId) {
      await Task.updateOne({ _id: survey.taskId, ownerId }, { $set: { status: "Cancelled" } });
    }
    await survey.save();
    res.json({ success: true, data: survey, message: "Survey cancelled" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/surveys/skip  { projectId } — skip the survey for a project (PRD §9).
// Creates a lightweight "Skipped" survey record so the project timeline is honest.
async function skipSurvey(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { projectId } = req.body || {};
    if (!projectId) return res.status(400).json({ success: false, message: "projectId is required" });

    const project = await Project.findOne({ _id: projectId, ownerId });
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });

    // Reuse an existing survey for this project if present, else create one.
    let survey = await SiteSurvey.findOne({ ownerId, projectId });
    if (!survey) {
      survey = new SiteSurvey({
        ownerId,
        projectId,
        code: await nextSurveyCode(ownerId),
        customer: {
          name: project.contactName,
          mobile: project.contactPhone,
          email: project.contactEmail,
          companyName: project.companyName,
          address: project.address,
        },
        site: { projectType: project.propertyType },
      });
    }
    survey.status = "Skipped";
    pushTimeline(survey, "Survey Skipped", req.body.reason || "");
    if (survey.taskId) {
      await Task.updateOne({ _id: survey.taskId, ownerId }, { $set: { status: "Cancelled" } });
    }
    await survey.save();

    // Let the project continue straight to design.
    if (project.stage === "New Project" || project.stage === "Site Survey") {
      project.stage = "Design in Progress";
      await project.save();
    }

    res.json({ success: true, data: survey, message: "Site survey skipped" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/surveys/:id/report — stamp report-generated on the timeline (the PDF
// itself is produced client-side via print; PRD §6).
async function markReportGenerated(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const survey = await SiteSurvey.findOne({ _id: req.params.id, ownerId });
    if (!survey) return res.status(404).json({ success: false, message: "Survey not found" });
    survey.reportGeneratedAt = new Date();
    pushTimeline(survey, "Report Generated");
    await survey.save();
    res.json({ success: true, data: survey, message: "Report generated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// DELETE /api/surveys/:id
async function deleteSurvey(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const survey = await SiteSurvey.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!survey) return res.status(404).json({ success: false, message: "Survey not found" });
    if (survey.taskId) await Task.deleteOne({ _id: survey.taskId, ownerId });
    res.json({ success: true, message: "Survey deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  listSurveys,
  surveyStats,
  getSurvey,
  createSurvey,
  updateSurvey,
  completeSurvey,
  syncToProject,
  rescheduleSurvey,
  cancelSurvey,
  skipSurvey,
  markReportGenerated,
  deleteSurvey,
};
