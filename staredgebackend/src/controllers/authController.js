const jwt = require("jsonwebtoken");
const User = require("../models/User");
const TOKEN_CONFIG = require("../config/token");
const { sendEmailOTP, brevoConfigured } = require("../utils/email");
const {
  generateAccessToken,
  generateRefreshToken,
  setTokenCookies,
  clearTokenCookies,
} = require("../utils/generateTokens");
const { logAudit } = require("../utils/audit");

// In-memory OTP store keyed by lowercased email → { otp, expiresAt }.
// Fine for a single-instance dev/prototype backend; swap for Redis in prod.
const otpStore = new Map();
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes (matches the email copy)

// POST /api/auth/send-otp   { email }
async function sendOtp(req, res) {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    // Block sending to an address that already has an account.
    const existing = await User.findOne({ email });
    if (existing) {
      return res
        .status(409)
        .json({ success: false, message: "An account with this email already exists" });
    }

    const otp = String(Math.floor(1000 + Math.random() * 9000));
    otpStore.set(email, { otp, expiresAt: Date.now() + OTP_TTL_MS });
    console.log(`[OTP] ${email} -> ${otp}`);

    // Send via Brevo when configured; otherwise fall back to a dev flow so the
    // verification screen is fully testable without email credentials.
    if (brevoConfigured()) {
      const sent = await sendEmailOTP(email, otp);
      if (!sent) {
        return res.status(500).json({
          success: false,
          message: "Could not send the verification email. Please try again.",
        });
      }
      return res.status(200).json({ success: true, message: "Verification code sent to your email" });
    }

    // Dev fallback (no email provider configured).
    return res.status(200).json({
      success: true,
      message: "Verification code generated (dev mode — email not configured)",
      devOtp: process.env.NODE_ENV === "production" ? undefined : otp,
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    res.status(500).json({ success: false, message: "Failed to send OTP" });
  }
}

// POST /api/auth/verify-otp   { email, otp }
async function verifyOtp(req, res) {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const otp = String(req.body?.otp || "").trim();
    if (!email || !otp) {
      return res.status(400).json({ success: false, message: "Email and OTP are required" });
    }

    const stored = otpStore.get(email);
    if (!stored) {
      return res
        .status(400)
        .json({ success: false, message: "No code found. Please request a new one." });
    }
    if (Date.now() > stored.expiresAt) {
      otpStore.delete(email);
      return res.status(400).json({ success: false, message: "Code expired. Please request a new one." });
    }
    if (stored.otp !== otp) {
      return res.status(400).json({ success: false, message: "Invalid code. Please try again." });
    }

    otpStore.delete(email);
    res.status(200).json({ success: true, message: "Email verified" });
  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({ success: false, message: "Failed to verify OTP" });
  }
}

// POST /api/auth/register
async function register(req, res) {
  try {
    const { email, password, confirmPassword, ...rest } = req.body || {};

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Email and password are required" });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ success: false, message: "Passwords do not match" });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ success: false, message: "Password must be at least 6 characters" });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res
        .status(409)
        .json({ success: false, message: "An account with this email already exists" });
    }

    const user = await User.create({ email, password, ...rest });

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    setTokenCookies(res, accessToken, refreshToken);

    res.status(201).json({
      success: true,
      message: "Registration successful",
      user, // toJSON strips password/refreshToken
      accessToken,
      refreshToken,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages[0], errors: messages });
    }
    console.error("Register error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
    if (!user) {
      void logAudit(req, "auth.login_failed", {
        category: "security",
        actorEmail: email.toLowerCase(),
        meta: { reason: "no_account" },
      });
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      void logAudit(req, "auth.login_failed", {
        category: "security",
        actorEmail: user.email,
        actorId: String(user._id),
        meta: { reason: "bad_password" },
      });
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    // Suspended accounts (set from the admin console) can't sign in.
    if (user.accountStatus === "suspended") {
      void logAudit(req, "auth.login_blocked", {
        category: "security",
        actorEmail: user.email,
        actorId: String(user._id),
        meta: { reason: "suspended" },
      });
      return res
        .status(403)
        .json({ success: false, message: "This account has been suspended. Contact Staredge support." });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    user.refreshToken = refreshToken;
    const now = new Date();
    user.lastLoginAt = now;
    user.lastActiveAt = now;
    await user.save({ validateBeforeSave: false });

    void logAudit(req, "auth.login", {
      category: "auth",
      actorEmail: user.email,
      actorId: String(user._id),
      actorRole: user.role,
    });

    setTokenCookies(res, accessToken, refreshToken);

    res.status(200).json({
      success: true,
      message: "Login successful",
      user, // toJSON strips password/refreshToken
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
}

// POST /api/auth/refresh-token
async function refreshAccessToken(req, res) {
  try {
    const token = req.cookies?.refresh_token || req.headers["x-refresh-token"];
    if (!token) {
      return res.status(401).json({ success: false, message: "Refresh token not found" });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, TOKEN_CONFIG.refresh.secret());
    } catch {
      return res
        .status(403)
        .json({ success: false, message: "Invalid or expired refresh token" });
    }

    const user = await User.findById(decoded.id).select("+refreshToken");
    if (!user || user.refreshToken !== token) {
      return res.status(403).json({ success: false, message: "Invalid refresh token" });
    }

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);
    user.refreshToken = newRefreshToken;
    await user.save({ validateBeforeSave: false });

    setTokenCookies(res, newAccessToken, newRefreshToken);

    res.status(200).json({
      success: true,
      message: "Tokens refreshed successfully",
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    console.error("Refresh token error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
}

// PUT /api/auth/me  (protected) — update the signed-in EPC company profile.
async function updateMe(req, res) {
  try {
    // Whitelist editable fields; email/password/role are handled elsewhere.
    const EDITABLE = [
      "companyName",
      "name",
      "phone",
      "city",
      "state",
      "epcType",
      "servicesOffered",
    ];
    const patch = {};
    for (const key of EDITABLE) {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    }

    const user = await User.findByIdAndUpdate(req.user.id, { $set: patch }, {
      new: true,
      runValidators: true,
    });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.status(200).json({ success: true, message: "Profile updated", user });
  } catch (error) {
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages[0], errors: messages });
    }
    console.error("UpdateMe error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
}

// POST /api/auth/logout
async function logout(req, res) {
  try {
    const token = req.cookies?.refresh_token;
    if (token) {
      try {
        const decoded = jwt.verify(token, TOKEN_CONFIG.refresh.secret());
        await User.findByIdAndUpdate(decoded.id, { refreshToken: null });
      } catch {
        // token may be expired; still clear cookies
      }
    }
    clearTokenCookies(res);
    res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
}

// GET /api/auth/me  (protected)
async function getMe(req, res) {
  try {
    // Bump presence so the admin dashboard's "online now" reflects real activity.
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { lastActiveAt: new Date() } },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.status(200).json({ success: true, user });
  } catch (error) {
    console.error("GetMe error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
}

module.exports = { register, login, refreshAccessToken, logout, getMe, updateMe, sendOtp, verifyOtp };
