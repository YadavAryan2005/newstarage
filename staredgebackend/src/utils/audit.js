const AuditLog = require("../models/AuditLog");

// Best-effort client IP (behind a proxy, X-Forwarded-For wins).
function clientIp(req) {
  const fwd = req.headers?.["x-forwarded-for"];
  if (fwd) return String(fwd).split(",")[0].trim();
  return req.ip || req.socket?.remoteAddress || "";
}

// Append an immutable audit entry. Never throws — auditing must not break the
// request it records.
async function logAudit(req, action, opts = {}) {
  try {
    await AuditLog.create({
      actorId: req?.user?.id || opts.actorId || "",
      actorEmail: req?.user?.email || opts.actorEmail || "",
      actorRole: req?.user?.role || opts.actorRole || "",
      action,
      category: opts.category || "general",
      targetType: opts.targetType || "",
      targetId: opts.targetId || "",
      targetLabel: opts.targetLabel || "",
      meta: opts.meta || {},
      ip: clientIp(req),
      userAgent: req?.headers?.["user-agent"] || "",
      at: new Date(),
    });
  } catch (err) {
    console.error("[audit] failed to record", action, err.message);
  }
}

module.exports = { logAudit, clientIp };
