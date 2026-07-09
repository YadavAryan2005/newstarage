const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// The Staredge OS is an EPC workspace, so users are EPC companies.
// Schema mirrors the mainstaredge Epc model (minus marketplace-only fields).
const userSchema = new mongoose.Schema(
  {
    companyName: { type: String, trim: true, default: "" },
    name: { type: String, trim: true, default: "" },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Mobile number is required"],
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
      select: false, // never returned unless explicitly .select("+password")
    },
    city: { type: String, trim: true, default: "" },
    state: { type: String, trim: true, default: "" },
    epcType: {
      type: String,
      enum: [
        "",
        "Residential Installer",
        "Commercial EPC",
        "Industrial EPC",
        "Utility-scale EPC",
        "Freelancer / Installer",
      ],
      default: "",
    },
    servicesOffered: {
      type: String,
      enum: ["", "Solar EPC", "Design & Engineering", "Installation", "O&M (Maintenance)"],
      default: "",
    },
    // "epc" for tenant companies, "admin" for the Staredge platform team. Set at
    // creation only (admin is seeded); tenants can never elevate themselves.
    role: { type: String, default: "epc", immutable: true },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved", // no admin approval flow in the OS; accounts are active on signup
    },

    // --- Platform (Super Admin) fields --------------------------------------
    // Account lifecycle managed from the admin console.
    accountStatus: { type: String, enum: ["active", "suspended"], default: "active", index: true },
    // Subscription tier. MRR is derived from these (see PLAN_PRICING).
    plan: { type: String, enum: ["free", "trial", "pro", "enterprise"], default: "free", index: true },
    trialEndsAt: { type: Date, default: null },
    planRenewsAt: { type: Date, default: null },
    // Presence / engagement signals for the live dashboard.
    lastLoginAt: { type: Date, default: null },
    lastActiveAt: { type: Date, default: null },
    // Email marketing opt-out — set true when a recipient unsubscribes (via the
    // Brevo webhook). Campaign sends exclude opted-out users.
    emailOptOut: { type: Boolean, default: false },

    // License & credit management, administered from the Super Admin console.
    credits: {
      proposal: { type: Number, default: 50 },
      design: { type: Number, default: 25 },
      ai: { type: Number, default: 100 },
    },
    limits: {
      storageMb: { type: Number, default: 2048 },
      teamMembers: { type: Number, default: 5 },
      apiMonthly: { type: Number, default: 1000 },
    },

    refreshToken: { type: String, default: null, select: false },
  },
  { timestamps: true }
);

// Hash the password whenever it changes.
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Monthly price (INR) per subscription tier — the single source of truth for
// MRR / revenue estimates on the admin dashboard.
userSchema.statics.PLAN_PRICING = { free: 0, trial: 0, pro: 2999, enterprise: 9999 };
userSchema.statics.PAID_PLANS = ["pro", "enterprise"];

// Strip sensitive fields from any JSON response.
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model("User", userSchema);
