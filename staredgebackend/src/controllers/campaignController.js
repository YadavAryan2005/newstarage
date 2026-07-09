// Email Campaign & Communication Center — Super Admin sends platform-wide
// emails to segmented tenant audiences via Brevo. Live segments are computed
// from the User base; sends go out through the Brevo transactional API tagged
// with the campaign id so the event webhook can attribute engagement back.
const mongoose = require("mongoose");
const Campaign = require("../models/Campaign");
const User = require("../models/User");
const Project = require("../models/Project");
const { sendBrevoEmail, brevoConfigured, getBrevoAccount } = require("../utils/email");
const { logAudit } = require("../utils/audit");

const INACTIVE_DAYS = 30;
const SEND_CONCURRENCY = 8;

function getOwnerId(req) {
  return req.user?.id || "admin";
}

// --- Branded template helpers ----------------------------------------------

function wrap(bodyHtml) {
  return `
  <div style="font-family:'Segoe UI',Tahoma,sans-serif;max-width:600px;margin:0 auto;padding:40px;color:#1e293b;background:#ffffff;border-radius:24px;border:1px solid #f1f5f9;">
    <div style="text-align:center;margin-bottom:28px;">
      <h1 style="font-size:26px;font-weight:800;margin:0;background:linear-gradient(90deg,#1864c6,#0fa6c0,#22b85a);-webkit-background-clip:text;background-clip:text;color:transparent;">STAREDGE ONE</h1>
    </div>
    ${bodyHtml}
    <div style="margin-top:40px;padding-top:24px;border-top:1px solid #f1f5f9;text-align:center;">
      <p style="font-size:11px;color:#94a3b8;margin:0;">Hi {{company}} — you're receiving this as a Staredge One user.</p>
      <p style="font-size:11px;color:#cbd5e1;margin:6px 0 0;">&copy; {{year}} Staredge One • The Operating System for Solar EPCs</p>
      <p style="font-size:11px;margin:6px 0 0;"><a href="{{unsubscribe}}" style="color:#94a3b8;">Unsubscribe</a></p>
    </div>
  </div>`;
}

function body(heading, paragraphs, cta) {
  const paras = paragraphs
    .map((p) => `<p style="font-size:15px;line-height:1.6;color:#475569;margin:0 0 16px;">${p}</p>`)
    .join("");
  const button = cta
    ? `<div style="text-align:center;margin:28px 0 8px;"><a href="${cta.href}" style="display:inline-block;background:linear-gradient(90deg,#1864c6,#22b85a);color:#fff;font-weight:700;font-size:15px;text-decoration:none;padding:13px 28px;border-radius:999px;">${cta.label}</a></div>`
    : "";
  return `<h2 style="font-size:22px;font-weight:800;color:#0f172a;margin:0 0 16px;">${heading}</h2>${paras}${button}`;
}

const TEMPLATES = [
  {
    id: "welcome",
    name: "Welcome Email",
    type: "Product Update",
    subject: "Welcome to Staredge One 🎉",
    html: wrap(body("Welcome aboard, {{company}}!", [
      "We're thrilled to have you on Staredge One — the all-in-one operating system for Solar EPCs.",
      "Design rooftops in 3D, generate BOQs and proposals, run your CRM, and track every project from a single workspace.",
    ], { label: "Open your dashboard", href: "https://staredge.one/dashboard" })),
  },
  {
    id: "feature",
    name: "New Feature Launch",
    type: "New Feature Announcement",
    subject: "New in Staredge One: {{feature}}",
    html: wrap(body("A powerful new feature just landed 🚀", [
      "We've shipped something we think you'll love. It's designed to make your EPC workflow faster and smarter.",
      "Log in to try it out today.",
    ], { label: "See what's new", href: "https://staredge.one/dashboard" })),
  },
  {
    id: "newsletter",
    name: "Monthly Newsletter",
    type: "Newsletter",
    subject: "Your Staredge One monthly round-up ☀️",
    html: wrap(body("This month at Staredge One", [
      "Here's a round-up of product updates, solar industry insights, and tips to help you win more projects.",
      "Thanks for being part of the community.",
    ])),
  },
  {
    id: "renewal",
    name: "Subscription Renewal",
    type: "Subscription Renewal Reminder",
    subject: "Your Staredge One plan renews soon",
    html: wrap(body("A quick heads-up, {{company}}", [
      "Your subscription is coming up for renewal. Keep your workspace, designs, and pipeline running without interruption.",
    ], { label: "Manage subscription", href: "https://staredge.one/dashboard" })),
  },
  {
    id: "trial",
    name: "Trial Expiry Reminder",
    type: "Subscription Renewal Reminder",
    subject: "Your Staredge One trial ends soon ⏳",
    html: wrap(body("Don't lose your momentum", [
      "Your free trial is ending soon. Upgrade now to keep designing, quoting, and closing solar projects.",
    ], { label: "Upgrade now", href: "https://staredge.one/dashboard" })),
  },
  {
    id: "maintenance",
    name: "Maintenance Announcement",
    type: "Maintenance Notification",
    subject: "Scheduled maintenance notice",
    html: wrap(body("Scheduled maintenance", [
      "We'll be performing scheduled maintenance to improve platform performance. Staredge One may be briefly unavailable during this window.",
      "We appreciate your patience.",
    ])),
  },
  {
    id: "webinar",
    name: "Webinar Invitation",
    type: "Webinar Invitation",
    subject: "You're invited: Staredge One live webinar",
    html: wrap(body("Join our live webinar 🎥", [
      "Learn how top Solar EPCs use Staredge One to design faster and win more deals. Live Q&A included.",
    ], { label: "Reserve your seat", href: "https://staredge.one" })),
  },
  {
    id: "festival",
    name: "Festival Greetings",
    type: "Promotional Offer",
    subject: "Season's greetings from Staredge One 🪔",
    html: wrap(body("Wishing you a bright season, {{company}}", [
      "Thank you for powering India's solar future with us. Here's to more sunshine and successful projects ahead!",
    ])),
  },
];

// --- Recipient resolution ----------------------------------------------------

function segmentToFilter(segment) {
  const since = new Date(Date.now() - INACTIVE_DAYS * 24 * 60 * 60 * 1000);
  switch (segment) {
    case "free":
      return { plan: "free" };
    case "trial":
      return { plan: "trial" };
    case "paid":
      return { plan: { $in: ["pro", "enterprise"] } };
    case "enterprise":
      return { plan: "enterprise" };
    case "active":
      return { lastActiveAt: { $gte: since } };
    case "inactive":
      return { $or: [{ lastActiveAt: { $lt: since } }, { lastActiveAt: null }] };
    case "all":
    case "companies":
    case "newsletter":
    default:
      return {};
  }
}

async function resolveRecipients(audience = {}) {
  const filter = {
    role: { $ne: "admin" },
    accountStatus: { $ne: "suspended" },
    emailOptOut: { $ne: true },
    email: { $exists: true, $ne: "" },
    ...segmentToFilter(audience.segment || "all"),
  };

  if (audience.plan) filter.plan = audience.plan;
  if (audience.state) filter.state = new RegExp(`^${audience.state}$`, "i");
  if (audience.city) filter.city = new RegExp(`^${audience.city}$`, "i");
  if (audience.activity === "active" || audience.activity === "inactive") {
    Object.assign(filter, segmentToFilter(audience.activity));
  }
  if (audience.registeredWithinDays > 0) {
    filter.createdAt = { $gte: new Date(Date.now() - audience.registeredWithinDays * 24 * 60 * 60 * 1000) };
  }

  let users = await User.find(filter).select("email name companyName _id").lean();

  // Project-count segmentation needs a join.
  if (audience.minProjects > 0 && users.length) {
    const ids = users.map((u) => String(u._id));
    const counts = await Project.aggregate([
      { $match: { ownerId: { $in: ids } } },
      { $group: { _id: "$ownerId", count: { $sum: 1 } } },
    ]);
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    users = users.filter((u) => (map.get(String(u._id)) || 0) >= audience.minProjects);
  }

  return users.map((u) => ({
    _id: String(u._id),
    email: u.email,
    name: u.companyName || u.name || u.email,
    company: u.companyName || u.name || "there",
  }));
}

function personalize(html, recipient) {
  const unsubscribe = `${process.env.CLIENT_URL?.split(",")[0] || "https://staredge.one"}/unsubscribe?e=${encodeURIComponent(
    recipient.email
  )}`;
  return String(html || "")
    .replaceAll("{{company}}", recipient.company || "there")
    .replaceAll("{{name}}", recipient.name || "there")
    .replaceAll("{{email}}", recipient.email || "")
    .replaceAll("{{year}}", String(new Date().getFullYear()))
    .replaceAll("{{unsubscribe}}", unsubscribe);
}

// Core delivery — sends to every resolved recipient, batched, and records stats.
async function deliver(campaign) {
  const recipients = await resolveRecipients(campaign.audience);
  campaign.status = "sending";
  campaign.stats.recipients = recipients.length;
  campaign.lastError = "";
  await campaign.save();

  const tag = `campaign_${campaign._id}`;
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < recipients.length; i += SEND_CONCURRENCY) {
    const batch = recipients.slice(i, i + SEND_CONCURRENCY);
    const results = await Promise.all(
      batch.map((r) =>
        sendBrevoEmail({
          to: r.email,
          toName: r.name,
          senderName: campaign.senderName || "Staredge One",
          subject: personalize(campaign.subject, r),
          htmlContent: personalize(campaign.htmlContent, r),
          tags: [tag],
        }).catch(() => false)
      )
    );
    results.forEach((ok) => (ok ? (sent += 1) : (failed += 1)));
  }

  campaign.stats.sent = sent;
  campaign.stats.failed = failed;
  campaign.stats.delivered = sent; // baseline; the webhook refines bounces/opens
  campaign.status = sent === 0 && failed > 0 ? "failed" : "sent";
  campaign.sentAt = new Date();
  if (sent === 0 && failed > 0) campaign.lastError = "All sends failed — check Brevo configuration.";
  await campaign.save();
  return campaign;
}

// --- HTTP handlers -----------------------------------------------------------

// GET /api/admin/email/status
async function emailStatus(req, res) {
  const configured = brevoConfigured();
  const account = configured ? await getBrevoAccount() : null;
  res.json({
    success: true,
    data: {
      configured,
      senderEmail: process.env.SENDER_EMAIL || null,
      account: account
        ? {
            email: account.email,
            company: account.companyName,
            plan: Array.isArray(account.plan) ? account.plan[0]?.type : undefined,
            credits: Array.isArray(account.plan) ? account.plan[0]?.credits : undefined,
          }
        : null,
    },
  });
}

// GET /api/admin/email/segments — smart lists with live counts.
async function listSegments(req, res) {
  try {
    const since = new Date(Date.now() - INACTIVE_DAYS * 24 * 60 * 60 * 1000);
    const base = { role: { $ne: "admin" }, emailOptOut: { $ne: true } };
    const [total, free, trial, paid, active, inactive, subscribed, states, cities] = await Promise.all([
      User.countDocuments(base),
      User.countDocuments({ ...base, plan: "free" }),
      User.countDocuments({ ...base, plan: "trial" }),
      User.countDocuments({ ...base, plan: { $in: ["pro", "enterprise"] } }),
      User.countDocuments({ ...base, lastActiveAt: { $gte: since } }),
      User.countDocuments({ ...base, $or: [{ lastActiveAt: { $lt: since } }, { lastActiveAt: null }] }),
      User.countDocuments({ role: { $ne: "admin" }, emailOptOut: { $ne: true } }),
      User.distinct("state", { role: { $ne: "admin" }, state: { $ne: "" } }),
      User.distinct("city", { role: { $ne: "admin" }, city: { $ne: "" } }),
    ]);

    res.json({
      success: true,
      data: {
        segments: [
          { key: "all", label: "All Users", count: total },
          { key: "free", label: "Free Plan Users", count: free },
          { key: "trial", label: "Trial Users", count: trial },
          { key: "paid", label: "Paid Subscribers", count: paid },
          { key: "active", label: "Active Users", count: active },
          { key: "inactive", label: "Inactive Users", count: inactive },
          { key: "companies", label: "All Companies", count: total },
          { key: "newsletter", label: "Newsletter Subscribers", count: subscribed },
        ],
        states: states.sort(),
        cities: cities.sort(),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/admin/email/segment-preview  { audience }
async function previewSegment(req, res) {
  try {
    const recipients = await resolveRecipients(req.body.audience || {});
    res.json({
      success: true,
      data: {
        count: recipients.length,
        sample: recipients.slice(0, 8).map((r) => ({ email: r.email, name: r.name })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/admin/email/templates
function listTemplates(req, res) {
  res.json({ success: true, data: TEMPLATES });
}

// GET /api/admin/campaigns
async function listCampaigns(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const campaigns = await Campaign.find({ ownerId }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: campaigns });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/admin/campaigns/:id
async function getCampaign(req, res) {
  try {
    const c = await Campaign.findById(req.params.id).lean();
    if (!c) return res.status(404).json({ success: false, message: "Campaign not found" });
    res.json({ success: true, data: c });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

const EDITABLE = ["name", "type", "subject", "previewText", "htmlContent", "senderName", "audience"];

// POST /api/admin/campaigns
async function createCampaign(req, res) {
  try {
    const ownerId = getOwnerId(req);
    if (!req.body.name) return res.status(400).json({ success: false, message: "Campaign name is required" });
    const patch = {};
    EDITABLE.forEach((k) => req.body[k] !== undefined && (patch[k] = req.body[k]));
    const campaign = await Campaign.create({ ...patch, ownerId });
    res.status(201).json({ success: true, data: campaign, message: "Campaign saved" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PUT /api/admin/campaigns/:id
async function updateCampaign(req, res) {
  try {
    const c = await Campaign.findById(req.params.id);
    if (!c) return res.status(404).json({ success: false, message: "Campaign not found" });
    if (["sent", "sending"].includes(c.status)) {
      return res.status(400).json({ success: false, message: "A sent campaign can't be edited — duplicate it instead." });
    }
    EDITABLE.forEach((k) => req.body[k] !== undefined && (c[k] = req.body[k]));
    await c.save();
    res.json({ success: true, data: c, message: "Campaign updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/admin/campaigns/:id/duplicate
async function duplicateCampaign(req, res) {
  try {
    const c = await Campaign.findById(req.params.id).lean();
    if (!c) return res.status(404).json({ success: false, message: "Campaign not found" });
    const { _id, createdAt, updatedAt, stats, status, sentAt, scheduledAt, ...rest } = c;
    void _id; void createdAt; void updatedAt; void stats; void status; void sentAt; void scheduledAt;
    const copy = await Campaign.create({ ...rest, name: `${c.name} (copy)`, status: "draft" });
    res.status(201).json({ success: true, data: copy, message: "Campaign duplicated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// DELETE /api/admin/campaigns/:id
async function deleteCampaign(req, res) {
  try {
    const c = await Campaign.findByIdAndDelete(req.params.id);
    if (!c) return res.status(404).json({ success: false, message: "Campaign not found" });
    res.json({ success: true, message: "Campaign deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/admin/campaigns/:id/test  { email }
async function sendTest(req, res) {
  try {
    if (!brevoConfigured()) return res.status(400).json({ success: false, message: "Brevo is not configured." });
    const c = await Campaign.findById(req.params.id).lean();
    if (!c) return res.status(404).json({ success: false, message: "Campaign not found" });
    const to = String(req.body.email || "").trim();
    if (!to) return res.status(400).json({ success: false, message: "A test email address is required" });

    const r = { email: to, name: "Test Recipient", company: "Test Company" };
    const ok = await sendBrevoEmail({
      to,
      senderName: c.senderName || "Staredge One",
      subject: `[TEST] ${personalize(c.subject, r)}`,
      htmlContent: personalize(c.htmlContent, r),
    });
    if (!ok) return res.status(502).json({ success: false, message: "Brevo rejected the test send." });
    res.json({ success: true, message: `Test email sent to ${to}` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/admin/campaigns/:id/send  { mode: "now"|"schedule", scheduledAt? }
async function sendCampaign(req, res) {
  try {
    if (!brevoConfigured()) return res.status(400).json({ success: false, message: "Brevo is not configured." });
    const c = await Campaign.findById(req.params.id);
    if (!c) return res.status(404).json({ success: false, message: "Campaign not found" });
    if (["sent", "sending"].includes(c.status)) {
      return res.status(400).json({ success: false, message: "Campaign is already sending or sent." });
    }
    if (!c.subject || !c.htmlContent) {
      return res.status(400).json({ success: false, message: "Add a subject and email content before sending." });
    }

    if (req.body.mode === "schedule") {
      const when = new Date(req.body.scheduledAt);
      if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
        return res.status(400).json({ success: false, message: "Pick a future date/time to schedule." });
      }
      c.status = "scheduled";
      c.scheduledAt = when;
      await c.save();
      void logAudit(req, "campaign.schedule", {
        category: "campaign",
        targetType: "campaign",
        targetId: String(c._id),
        targetLabel: c.name,
        meta: { scheduledAt: when },
      });
      return res.json({ success: true, data: c, message: `Scheduled for ${when.toLocaleString()}` });
    }

    // Send now — resolve audience for an immediate count, then deliver in the
    // background so the request returns fast.
    const recipients = await resolveRecipients(c.audience);
    if (recipients.length === 0) {
      return res.status(400).json({ success: false, message: "This audience has no reachable recipients." });
    }
    c.status = "sending";
    c.stats.recipients = recipients.length;
    await c.save();
    void logAudit(req, "campaign.send", {
      category: "campaign",
      targetType: "campaign",
      targetId: String(c._id),
      targetLabel: c.name,
      meta: { recipients: recipients.length, type: c.type },
    });
    deliver(c).catch((err) => console.error("[campaign] deliver failed:", err.message));
    res.json({ success: true, data: c, message: `Sending to ${recipients.length} recipients…` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// Called on an interval from server.js to fire due scheduled campaigns.
async function processScheduledCampaigns() {
  try {
    const due = await Campaign.find({ status: "scheduled", scheduledAt: { $lte: new Date() } });
    for (const c of due) {
      console.log(`[campaign] sending scheduled "${c.name}"`);
      await deliver(c).catch((err) => console.error("[campaign] scheduled deliver failed:", err.message));
    }
  } catch (err) {
    console.error("[campaign] scheduler error:", err.message);
  }
}

// POST /api/email/brevo-webhook/:token  (public) — Brevo event notifications.
// Attributes engagement to a campaign via the `campaign_<id>` tag. Configure
// this URL in Brevo → Transactional → Settings → Webhook.
async function brevoWebhook(req, res) {
  try {
    const expected = process.env.BREVO_WEBHOOK_TOKEN;
    if (expected && req.params.token !== expected) {
      return res.status(403).json({ success: false, message: "Invalid webhook token" });
    }

    const events = Array.isArray(req.body) ? req.body : [req.body];
    for (const ev of events) {
      const tags = ev.tags || (ev.tag ? [ev.tag] : []);
      const tag = tags.find((t) => typeof t === "string" && t.startsWith("campaign_"));
      if (!tag) continue;
      const id = tag.replace("campaign_", "");
      if (!mongoose.isValidObjectId(id)) continue;
      const inc = {};
      const event = String(ev.event || "").toLowerCase();

      if (event === "opened" || event === "unique_opened") inc["stats.opened"] = 1;
      else if (event === "click") inc["stats.clicked"] = 1;
      else if (["hard_bounce", "soft_bounce", "blocked", "invalid_email"].includes(event)) {
        inc["stats.bounced"] = 1;
        inc["stats.delivered"] = -1;
      } else if (event === "unsubscribed" || event === "unsubscribe") {
        inc["stats.unsubscribed"] = 1;
        if (ev.email) await User.updateOne({ email: String(ev.email).toLowerCase() }, { $set: { emailOptOut: true } });
      } else if (event === "spam" || event === "complaint") inc["stats.spam"] = 1;

      if (Object.keys(inc).length) await Campaign.updateOne({ _id: id }, { $inc: inc });
    }
    res.json({ success: true });
  } catch (err) {
    // Always 200-ish so Brevo doesn't retry-storm on our bugs.
    res.status(200).json({ success: false, message: err.message });
  }
}

module.exports = {
  emailStatus,
  listSegments,
  previewSegment,
  listTemplates,
  listCampaigns,
  getCampaign,
  createCampaign,
  updateCampaign,
  duplicateCampaign,
  deleteCampaign,
  sendTest,
  sendCampaign,
  processScheduledCampaigns,
  brevoWebhook,
};
