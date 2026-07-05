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
    role: { type: String, default: "epc", immutable: true },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved", // no admin approval flow in the OS; accounts are active on signup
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

// Strip sensitive fields from any JSON response.
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model("User", userSchema);
