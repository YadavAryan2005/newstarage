const mongoose = require("mongoose");

// Categories of lead sources Staredge can connect to. The concrete provider
// catalog (Meta Ads, Google Ads, HubSpot, IndiaMART, …) lives in the frontend
// and is stored per-connection; the backend stays provider-agnostic so new
// sources can be added without schema changes (open integration architecture).
const CATEGORIES = [
  "Digital Advertising",
  "CRM & Marketing",
  "Communication",
  "Website & Landing Pages",
  "Marketplace & Other",
];

const STATUSES = ["connected", "disconnected"];

const integrationSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

    // Stable provider key from the catalog, e.g. "meta_ads", "google_ads",
    // "hubspot", "indiamart", "webhook", "website_form".
    provider: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, default: "Marketplace & Other" },
    displayName: { type: String, default: "" },

    status: { type: String, enum: STATUSES, default: "disconnected" },

    // Free-form provider settings (account id, page id, api key handle, …).
    config: { type: Object, default: {} },

    // Token that authenticates inbound leads at POST /api/ingest/:token.
    webhookToken: { type: String, default: "", index: true },

    autoNotify: { type: Boolean, default: true },
    leadCount: { type: Number, default: 0 },
    lastLeadAt: { type: Date, default: null },
    connectedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

integrationSchema.index({ ownerId: 1, provider: 1 }, { unique: true });

integrationSchema.statics.CATEGORIES = CATEGORIES;
integrationSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model("Integration", integrationSchema);
