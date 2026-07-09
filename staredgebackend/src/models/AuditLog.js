const mongoose = require("mongoose");

// Immutable record of every important action on the platform. Append-only —
// nothing is ever updated or deleted (enforced by only ever calling create()).
const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: String, default: "" },
    actorEmail: { type: String, default: "" },
    actorRole: { type: String, default: "" },
    action: { type: String, required: true, index: true }, // e.g. "user.suspend"
    category: { type: String, default: "general", index: true }, // auth | user | billing | campaign | security | system
    targetType: { type: String, default: "" },
    targetId: { type: String, default: "" },
    targetLabel: { type: String, default: "" },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    at: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

auditLogSchema.index({ at: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);
