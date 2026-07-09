const jwt = require("jsonwebtoken");
const TOKEN_CONFIG = require("../config/token");

// Verify the access token from the cookie OR the Authorization header.
const authenticate = (req, res, next) => {
  const token =
    req.cookies?.access_token ||
    req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: "Access token not found. Please login." });
  }

  try {
    const decoded = jwt.verify(token, TOKEN_CONFIG.access.secret());
    req.user = { id: decoded.id, role: decoded.role, email: decoded.email };
    next();
  } catch {
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired access token" });
  }
};

// Optional role gate (kept for parity with mainstaredge; single-role app for now).
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ success: false, message: "Access denied. Insufficient permissions." });
    }
    next();
  };
};

// Gate for the Super Admin console — must be chained after `authenticate`.
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ success: false, message: "Admin access required." });
  }
  next();
};

module.exports = { authenticate, authorize, requireAdmin };
