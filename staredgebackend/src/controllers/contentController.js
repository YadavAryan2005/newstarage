// Announcements Center, In-App Notifications, and Changelog / Release notes.
// Admin authors content; tenants read it via /api/notices and /api/changelog.
const Announcement = require("../models/Announcement");
const Changelog = require("../models/Changelog");
const PlatformSetting = require("../models/PlatformSetting");
const User = require("../models/User");
const { logAudit } = require("../utils/audit");

const paidPlans = ["pro", "enterprise"];

function matchesAudience(ann, user) {
  const seg = ann.audience?.segment || "all";
  if (seg === "paid" && !paidPlans.includes(user.plan)) return false;
  if (seg === "free" && user.plan !== "free") return false;
  if (seg === "trial" && user.plan !== "trial") return false;
  if (ann.audience?.state && ann.audience.state !== user.state) return false;
  return true;
}

// ===== Admin: Announcements =================================================

async function listAnnouncements(req, res) {
  try {
    const items = await Announcement.find().sort({ pinned: -1, publishedAt: -1 }).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

const ANN_FIELDS = ["title", "body", "type", "audience", "showBanner", "showBell", "active", "pinned", "ctaLabel", "ctaHref", "expiresAt"];

async function createAnnouncement(req, res) {
  try {
    if (!req.body.title) return res.status(400).json({ success: false, message: "Title is required" });
    const patch = {};
    ANN_FIELDS.forEach((k) => req.body[k] !== undefined && (patch[k] = req.body[k]));
    const ann = await Announcement.create({ ...patch, createdBy: req.user?.email || "" });
    void logAudit(req, "announcement.create", { category: "system", targetType: "announcement", targetId: String(ann._id), targetLabel: ann.title });
    res.status(201).json({ success: true, data: ann, message: "Announcement published" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateAnnouncement(req, res) {
  try {
    const ann = await Announcement.findById(req.params.id);
    if (!ann) return res.status(404).json({ success: false, message: "Announcement not found" });
    ANN_FIELDS.forEach((k) => req.body[k] !== undefined && (ann[k] = req.body[k]));
    await ann.save();
    res.json({ success: true, data: ann, message: "Announcement updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteAnnouncement(req, res) {
  try {
    const ann = await Announcement.findByIdAndDelete(req.params.id);
    if (!ann) return res.status(404).json({ success: false, message: "Announcement not found" });
    void logAudit(req, "announcement.delete", { category: "system", targetType: "announcement", targetLabel: ann.title });
    res.json({ success: true, message: "Announcement deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ===== Admin: Changelog =====================================================

async function listChangelogAdmin(req, res) {
  try {
    const items = await Changelog.find().sort({ releaseDate: -1 }).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

const CL_FIELDS = ["version", "title", "items", "releaseDate", "published"];

async function createChangelog(req, res) {
  try {
    if (!req.body.version) return res.status(400).json({ success: false, message: "Version is required" });
    const patch = {};
    CL_FIELDS.forEach((k) => req.body[k] !== undefined && (patch[k] = req.body[k]));
    const cl = await Changelog.create({ ...patch, createdBy: req.user?.email || "" });
    void logAudit(req, "changelog.create", { category: "system", targetLabel: `v${cl.version}` });
    res.status(201).json({ success: true, data: cl, message: "Release published" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateChangelog(req, res) {
  try {
    const cl = await Changelog.findById(req.params.id);
    if (!cl) return res.status(404).json({ success: false, message: "Release not found" });
    CL_FIELDS.forEach((k) => req.body[k] !== undefined && (cl[k] = req.body[k]));
    await cl.save();
    res.json({ success: true, data: cl, message: "Release updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteChangelog(req, res) {
  try {
    const cl = await Changelog.findByIdAndDelete(req.params.id);
    if (!cl) return res.status(404).json({ success: false, message: "Release not found" });
    res.json({ success: true, message: "Release deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ===== Tenant-facing ========================================================

// GET /api/notices — active announcements for the signed-in tenant + maintenance.
async function tenantNotices(req, res) {
  try {
    const user = (await User.findById(req.user.id).select("plan state").lean()) || { plan: "free", state: "" };
    const now = new Date();
    const anns = await Announcement.find({
      active: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    })
      .sort({ pinned: -1, publishedAt: -1 })
      .limit(30)
      .lean();

    const visible = anns.filter((a) => matchesAudience(a, user));
    const setting = await PlatformSetting.getSingleton();

    res.json({
      success: true,
      data: {
        banners: visible.filter((a) => a.showBanner),
        bell: visible.filter((a) => a.showBell),
        maintenance: setting.maintenanceMode
          ? { active: true, message: setting.maintenanceMessage, until: setting.maintenanceUntil }
          : { active: false },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/changelog — published releases (tenant "What's new").
async function tenantChangelog(req, res) {
  try {
    const items = await Changelog.find({ published: true }).sort({ releaseDate: -1 }).limit(20).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  listChangelogAdmin,
  createChangelog,
  updateChangelog,
  deleteChangelog,
  tenantNotices,
  tenantChangelog,
};
