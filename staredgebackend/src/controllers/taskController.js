const Task = require("../models/Task");

function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

// Derive the concrete reminder timestamp from the due date + reminder choice so
// a future notification worker can query `reminderAt <= now`.
function computeReminderAt(dueDate, dueTime, reminder, explicit) {
  if (reminder === "Custom") return explicit ? new Date(explicit) : null;
  if (!dueDate || reminder === "None") return null;
  const base = new Date(dueDate);
  if (dueTime && /^\d{1,2}:\d{2}$/.test(dueTime)) {
    const [h, m] = dueTime.split(":").map(Number);
    base.setHours(h, m, 0, 0);
  }
  const offsets = { "30 minutes before": 30 * 60000, "1 hour before": 60 * 60000, "1 day before": 24 * 3600000 };
  const off = offsets[reminder];
  return off ? new Date(base.getTime() - off) : null;
}

function normalizeBody(body) {
  const patch = { ...body };
  if (patch.dueDate === "") patch.dueDate = null;
  if (patch.dueDate || patch.dueTime || patch.reminder) {
    patch.reminderAt = computeReminderAt(
      patch.dueDate,
      patch.dueTime,
      patch.reminder || "None",
      patch.reminderAt
    );
  }
  if (patch.status === "Completed" && !patch.completedAt) patch.completedAt = new Date();
  if (patch.status && patch.status !== "Completed") patch.completedAt = null;
  return patch;
}

// GET /api/tasks?status=&type=&assignTo=&from=&to=&range=today|week|overdue
async function listTasks(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const q = { ownerId };
    const { status, taskType, assignTo, range, from, to, related } = req.query;

    if (status) q.status = status;
    if (taskType) q.taskType = taskType;
    if (assignTo) q.assignTo = assignTo;
    if (related) q.relatedModule = related;

    const now = new Date();
    if (range === "today") {
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      const end = new Date(now); end.setHours(23, 59, 59, 999);
      q.dueDate = { $gte: start, $lte: end };
    } else if (range === "week") {
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      const end = new Date(start); end.setDate(end.getDate() + 7);
      q.dueDate = { $gte: start, $lte: end };
    } else if (range === "upcoming") {
      // Open tasks scheduled beyond the next 7 days.
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      const after = new Date(start); after.setDate(after.getDate() + 7);
      q.dueDate = { $gt: after };
      q.status = { $in: ["Pending", "In Progress"] };
    } else if (range === "overdue") {
      q.dueDate = { $lt: now };
      q.status = { $in: ["Pending", "In Progress"] };
    } else if (from || to) {
      q.dueDate = {};
      if (from) q.dueDate.$gte = new Date(from);
      if (to) q.dueDate.$lte = new Date(to);
    }

    const tasks = await Task.find(q).sort({ dueDate: 1, priority: -1, createdAt: -1 }).lean();
    res.json({ success: true, data: tasks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/tasks/stats — dashboard widgets (today / overdue / team performance)
async function taskStats(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const now = new Date();
    const startToday = new Date(now); startToday.setHours(0, 0, 0, 0);
    const endToday = new Date(now); endToday.setHours(23, 59, 59, 999);
    const startWeek = new Date(now); startWeek.setDate(startWeek.getDate() - 7);

    const open = { $in: ["Pending", "In Progress"] };

    const [dueToday, overdue, completedThisWeek, pending, highPriority, byAssignee] =
      await Promise.all([
        Task.countDocuments({ ownerId, status: open, dueDate: { $gte: startToday, $lte: endToday } }),
        Task.countDocuments({ ownerId, status: open, dueDate: { $lt: startToday } }),
        Task.countDocuments({ ownerId, status: "Completed", completedAt: { $gte: startWeek } }),
        Task.countDocuments({ ownerId, status: open }),
        Task.countDocuments({ ownerId, status: open, priority: { $in: ["High", "Urgent"] } }),
        Task.aggregate([
          { $match: { ownerId } },
          {
            $group: {
              _id: "$assignTo",
              total: { $sum: 1 },
              completed: { $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] } },
              pending: { $sum: { $cond: [{ $in: ["$status", ["Pending", "In Progress"]] }, 1, 0] } },
            },
          },
          { $sort: { total: -1 } },
        ]),
      ]);

    res.json({
      success: true,
      data: { dueToday, overdue, completedThisWeek, pending, highPriority, byAssignee },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function createTask(req, res) {
  try {
    const ownerId = getOwnerId(req);
    if (!req.body?.title) {
      return res.status(400).json({ success: false, message: "title is required" });
    }
    const task = await Task.create({ ...normalizeBody(req.body), ownerId });
    res.status(201).json({ success: true, data: task, message: "Task created" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function getTask(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const task = await Task.findOne({ _id: req.params.id, ownerId }).lean();
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });
    res.json({ success: true, data: task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateTask(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: normalizeBody(req.body || {}) },
      { new: true }
    );
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });
    res.json({ success: true, data: task, message: "Task updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteTask(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const task = await Task.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });
    res.json({ success: true, message: "Task deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = { listTasks, taskStats, createTask, getTask, updateTask, deleteTask };
