const mongoose = require("mongoose");

// Singleton platform-wide settings (maintenance mode, etc.). A single document
// with a fixed key so it can be fetched/updated cheaply.
const platformSettingSchema = new mongoose.Schema(
  {
    key: { type: String, default: "platform", unique: true, index: true },

    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: {
      type: String,
      default: "Staredge One is undergoing scheduled maintenance. We'll be back shortly.",
    },
    maintenanceUntil: { type: Date, default: null },

    updatedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

// Fetch the singleton, creating it on first use.
platformSettingSchema.statics.getSingleton = async function () {
  let doc = await this.findOne({ key: "platform" });
  if (!doc) doc = await this.create({ key: "platform" });
  return doc;
};

module.exports = mongoose.model("PlatformSetting", platformSettingSchema);
