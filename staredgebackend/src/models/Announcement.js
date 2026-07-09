const mongoose = require("mongoose");

// Platform announcements the Super Admin broadcasts to tenants. Surfaced in the
// tenant dashboard as a banner and in the notification bell (in-app), and
// optionally emailed. Doubles as the In-App Notification Center source.
const TYPES = ["info", "success", "warning", "release", "maintenance"];

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    body: { type: String, default: "" },
    type: { type: String, enum: TYPES, default: "info" },

    // Targeting — resolved against the tenant when serving /api/notices.
    audience: {
      segment: { type: String, default: "all" }, // all | free | trial | paid
      state: { type: String, default: "" },
    },

    // Where it appears.
    showBanner: { type: Boolean, default: true },
    showBell: { type: Boolean, default: true },

    active: { type: Boolean, default: true, index: true },
    pinned: { type: Boolean, default: false },
    ctaLabel: { type: String, default: "" },
    ctaHref: { type: String, default: "" },

    publishedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

announcementSchema.index({ active: 1, publishedAt: -1 });
announcementSchema.statics.TYPES = TYPES;

module.exports = mongoose.model("Announcement", announcementSchema);
