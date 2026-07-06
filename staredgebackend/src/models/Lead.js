const mongoose = require("mongoose");

// Ordered sales-pipeline stages a lead moves through (drag-and-drop board).
// "Converted", "Lost" and "On Hold" are terminal/parked states shown via
// filters rather than as regular draggable columns.
const LEAD_STAGES = ["New", "Contacted", "Survey", "Proposal", "Negotiation", "Won"];
const LEAD_STATUSES = [...LEAD_STAGES, "On Hold", "Lost", "Converted"];

const PRIORITIES = ["Low", "Medium", "High", "Hot"];
const CUSTOMER_TYPES = ["Residential", "Commercial", "Industrial", "Ground Mounted", "Institutional"];
const ROOF_TYPES = ["RCC", "Metal Sheet", "Ground", "Carport"];
const TIMELINES = ["Immediate", "Within 1 Month", "Within 3 Months", "Just Exploring"];
const LEAD_SOURCES = [
  "Website", "Facebook Ads", "Google Ads", "Referral", "Existing Customer",
  "Dealer", "WhatsApp", "Cold Calling", "Exhibition/Event", "Organic Search", "Other",
];
const COMM_TYPES = ["Call", "WhatsApp", "Email", "Meeting", "Site Visit", "System"];

// A single entry in the lead's chronological activity timeline. Covers logged
// follow-ups (Call/WhatsApp/…) and system events (created, stage change, convert).
const activitySchema = new mongoose.Schema(
  {
    commType: { type: String, enum: COMM_TYPES, default: "Call" },
    title: { type: String, default: "" }, // e.g. "Initial call completed"
    note: { type: String, default: "" },
    nextAction: { type: String, default: "" },
    at: { type: Date, default: Date.now }, // when it happened
    system: { type: Boolean, default: false }, // auto-logged vs user-entered
  },
  { _id: true, timestamps: true }
);

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    url: { type: String, default: "" },
    type: { type: String, default: "" }, // bill | site-image | document | layout | other
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

    // ── Basic information ──
    customerName: { type: String, required: true, trim: true },
    companyName: { type: String, default: "" },
    mobile: { type: String, default: "" },
    altMobile: { type: String, default: "" },
    email: { type: String, default: "" },
    gstNumber: { type: String, default: "" },

    // ── Address ──
    address: { type: String, default: "" },
    city: { type: String, default: "" },
    state: { type: String, default: "" },
    pincode: { type: String, default: "" },
    mapsLink: { type: String, default: "" },

    // ── Project information ──
    customerType: { type: String, enum: CUSTOMER_TYPES, default: "Residential" },
    systemSizeKw: { type: Number, default: 0 },
    monthlyBill: { type: Number, default: 0 },
    roofType: { type: String, enum: ROOF_TYPES, default: "RCC" },
    timeline: { type: String, enum: TIMELINES, default: "Just Exploring" },

    // ── Source & internal ──
    source: { type: String, enum: LEAD_SOURCES, default: "Website" },
    assignedTo: { type: String, default: "" }, // sales person name
    priority: { type: String, enum: PRIORITIES, default: "Medium" },
    expectedValue: { type: Number, default: 0 },
    expectedCloseDate: { type: Date, default: null },
    notes: { type: String, default: "" },

    // ── Marketing attribution (captured from ad/CRM/website integrations) ──
    platform: { type: String, default: "" }, // e.g. "Meta Ads", "Google Ads"
    campaignName: { type: String, default: "" },
    adSetName: { type: String, default: "" },
    adCreativeName: { type: String, default: "" },
    keyword: { type: String, default: "" }, // Google Ads search term
    utmSource: { type: String, default: "" },
    utmMedium: { type: String, default: "" },
    utmCampaign: { type: String, default: "" },
    costPerLead: { type: Number, default: 0 },
    generatedAt: { type: Date, default: Date.now }, // when the lead was generated at source
    // Link back to the integration that produced this lead + its external id (dedup).
    integrationId: { type: mongoose.Schema.Types.ObjectId, ref: "Integration", default: null },
    externalId: { type: String, default: "" },

    // ── Pipeline ──
    status: { type: String, enum: LEAD_STATUSES, default: "New" },
    lastFollowUpAt: { type: Date, default: null },
    nextFollowUpAt: { type: Date, default: null },

    // ── Timeline + files ──
    activities: { type: [activitySchema], default: [] },
    attachments: { type: [attachmentSchema], default: [] },

    // ── Conversion ──
    convertedProjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    convertedProjectCode: { type: String, default: "" },
    convertedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

leadSchema.index({ ownerId: 1, status: 1 });
leadSchema.index({ ownerId: 1, createdAt: -1 });
leadSchema.index({ ownerId: 1, nextFollowUpAt: 1 });

leadSchema.statics.LEAD_STAGES = LEAD_STAGES;
leadSchema.statics.LEAD_STATUSES = LEAD_STATUSES;
leadSchema.statics.PRIORITIES = PRIORITIES;
leadSchema.statics.CUSTOMER_TYPES = CUSTOMER_TYPES;
leadSchema.statics.ROOF_TYPES = ROOF_TYPES;
leadSchema.statics.TIMELINES = TIMELINES;
leadSchema.statics.LEAD_SOURCES = LEAD_SOURCES;
leadSchema.statics.COMM_TYPES = COMM_TYPES;

module.exports = mongoose.model("Lead", leadSchema);
