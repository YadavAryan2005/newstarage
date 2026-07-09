const mongoose = require("mongoose");

// Platform-wide email campaigns sent from the Super Admin console via Brevo.
const CAMPAIGN_TYPES = [
  "Product Update",
  "New Feature Announcement",
  "Release Notes",
  "Newsletter",
  "Webinar Invitation",
  "Demo Invitation",
  "Maintenance Notification",
  "Promotional Offer",
  "Subscription Renewal Reminder",
  "Educational Content",
  "Customer Success Story",
];

const STATUSES = ["draft", "scheduled", "sending", "sent", "failed"];

// The audience filter resolved to real recipients at send time (see
// campaignController.resolveRecipients). `segment` is a named preset; the
// individual fields refine it for smart segmentation.
const audienceSchema = new mongoose.Schema(
  {
    segment: { type: String, default: "all" },
    plan: { type: String, default: "" }, // free|trial|pro|enterprise
    state: { type: String, default: "" },
    city: { type: String, default: "" },
    activity: { type: String, default: "" }, // active|inactive
    minProjects: { type: Number, default: 0 },
    registeredWithinDays: { type: Number, default: 0 },
  },
  { _id: false }
);

const statsSchema = new mongoose.Schema(
  {
    recipients: { type: Number, default: 0 },
    sent: { type: Number, default: 0 },
    delivered: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    opened: { type: Number, default: 0 },
    clicked: { type: Number, default: 0 },
    bounced: { type: Number, default: 0 },
    unsubscribed: { type: Number, default: 0 },
    spam: { type: Number, default: 0 },
  },
  { _id: false }
);

const campaignSchema = new mongoose.Schema(
  {
    // Scoped to the admin who owns the console (kept for parity / multi-admin).
    ownerId: { type: String, required: true, index: true, default: "admin" },

    name: { type: String, required: true, trim: true },
    type: { type: String, enum: CAMPAIGN_TYPES, default: "Newsletter" },
    subject: { type: String, default: "" },
    previewText: { type: String, default: "" },
    htmlContent: { type: String, default: "" },
    senderName: { type: String, default: "Staredge One" },

    audience: { type: audienceSchema, default: () => ({}) },

    status: { type: String, enum: STATUSES, default: "draft", index: true },
    scheduledAt: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    lastError: { type: String, default: "" },

    stats: { type: statsSchema, default: () => ({}) },
  },
  { timestamps: true }
);

campaignSchema.index({ ownerId: 1, createdAt: -1 });
campaignSchema.statics.CAMPAIGN_TYPES = CAMPAIGN_TYPES;
campaignSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model("Campaign", campaignSchema);
