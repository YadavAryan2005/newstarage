const mongoose = require("mongoose");

// ── Enumerations (mirror the PRD's Site Survey Module) ──────────────────────
const SURVEY_STATUSES = ["Scheduled", "In Progress", "Completed", "Skipped", "Cancelled"];
const PROJECT_TYPES = ["Residential", "Commercial", "Industrial", "Ground Mounted"];
const ROOF_TYPES = ["RCC", "Metal Sheet", "Tile Roof", "Ground"];
const PHASES = ["Single Phase", "Three Phase"];
const ROOF_ACCESSIBILITY = ["Easy", "Moderate", "Difficult"];
const CONDITIONS = ["Excellent", "Good", "Fair", "Poor"];

// Categories a survey photo/video can be tagged with (drives the media grid).
const MEDIA_CATEGORIES = [
  "Roof",
  "Front Elevation",
  "Meter",
  "Electrical Panel",
  "Surrounding Area",
  "Drone",
  "Video",
  "Other",
];

// The events that make up the survey timeline (PRD §11).
const TIMELINE_EVENTS = [
  "Survey Scheduled",
  "Engineer Assigned",
  "Survey Started",
  "Photos Uploaded",
  "Survey Submitted",
  "Report Generated",
  "Data Synced to Project",
  "Survey Rescheduled",
  "Survey Cancelled",
  "Survey Skipped",
];

// Default mandatory checklist (PRD §4). Admin-configurable in a later iteration;
// stored per-survey so historical surveys keep the checklist they were completed
// against. `mandatory` items block completion until `done` is true.
const DEFAULT_CHECKLIST = [
  { key: "electricityBill", label: "Electricity Bill Uploaded", mandatory: true },
  { key: "roofPhotos", label: "Roof Photos Uploaded", mandatory: true },
  { key: "roofMeasurements", label: "Roof Measurements Completed", mandatory: true },
  { key: "customerSignature", label: "Customer Signature", mandatory: true },
  { key: "gpsCaptured", label: "GPS Captured", mandatory: true },
  { key: "meterPhoto", label: "Meter Photo Uploaded", mandatory: true },
  { key: "panelPhoto", label: "Electrical Panel Photo", mandatory: false },
  { key: "obstacleDetails", label: "Obstacle Details", mandatory: false },
];

const mediaSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    url: { type: String, default: "" }, // data URL or hosted URL
    type: { type: String, default: "image" }, // image | video
    category: { type: String, enum: MEDIA_CATEGORIES, default: "Other" },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const obstacleSchema = new mongoose.Schema(
  {
    type: { type: String, default: "" }, // Water Tank / Chimney / Lift Room / …
    quantity: { type: Number, default: 1 },
    size: { type: String, default: "" },
    location: { type: String, default: "" },
  },
  { _id: true }
);

const checklistItemSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, default: "" },
    mandatory: { type: Boolean, default: false },
    done: { type: Boolean, default: false },
  },
  { _id: false }
);

const signatureSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    dataUrl: { type: String, default: "" }, // base64 PNG from the signature pad
    signedAt: { type: Date, default: null },
  },
  { _id: false }
);

const timelineSchema = new mongoose.Schema(
  {
    event: { type: String, enum: TIMELINE_EVENTS, default: "Survey Scheduled" },
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const siteSurveySchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

    // Human-friendly identifier (SRV-YYYY-XXXX), assigned on create.
    code: { type: String, default: "", index: true },

    // Links back to the project (and optionally the originating lead). A survey
    // can be scheduled standalone, but is normally tied to a project.
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null, index: true },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", default: null },
    // The auto-created Task in the Task module (PRD §2).
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },

    status: { type: String, enum: SURVEY_STATUSES, default: "Scheduled", index: true },

    // ── Scheduling (PRD §2) ──
    scheduledDate: { type: Date, default: null },
    scheduledTime: { type: String, default: "" }, // "HH:mm"
    assignedEngineer: { type: String, default: "" },
    customerNotified: { type: Boolean, default: false },
    cancelReason: { type: String, default: "" },

    // ── Customer Details (PRD §3) ──
    customer: {
      name: { type: String, default: "" },
      mobile: { type: String, default: "" },
      email: { type: String, default: "" },
      companyName: { type: String, default: "" },
      address: { type: String, default: "" },
    },

    // ── GPS & Location (PRD §3 / §9) ──
    gps: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      capturedAt: { type: Date, default: null },
    },

    // ── Site Details ──
    site: {
      projectType: { type: String, enum: PROJECT_TYPES, default: "Residential" },
      roofType: { type: String, enum: ROOF_TYPES, default: "RCC" },
      roofHeight: { type: Number, default: null }, // metres
      numberOfFloors: { type: Number, default: null },
      roofAccessibility: { type: String, enum: ROOF_ACCESSIBILITY, default: "Easy" },
    },

    // ── Electrical Information ──
    electrical: {
      connectedLoad: { type: Number, default: null }, // kW
      monthlyConsumption: { type: Number, default: null }, // kWh
      billAmount: { type: Number, default: null }, // ₹
      meterNumber: { type: String, default: "" },
      discom: { type: String, default: "" },
      connectionType: { type: String, default: "" },
      phase: { type: String, enum: PHASES, default: "Single Phase" },
      sanctionedLoad: { type: Number, default: null }, // kW
    },

    // ── Roof Measurements ──
    roofMeasurements: {
      length: { type: Number, default: null }, // m
      width: { type: Number, default: null }, // m
      totalArea: { type: Number, default: null }, // m²
      availableArea: { type: Number, default: null }, // m²
      tilt: { type: Number, default: null }, // degrees
      azimuth: { type: Number, default: null }, // degrees
    },

    // ── Obstacle Information ──
    obstacles: { type: [obstacleSchema], default: [] },

    // ── Structural Assessment ──
    structural: {
      roofCondition: { type: String, enum: CONDITIONS, default: "Good" },
      roofAge: { type: Number, default: null }, // years
      cracksPresent: { type: Boolean, default: false },
      waterproofing: { type: String, default: "" },
      loadBearing: { type: String, default: "" },
      remarks: { type: String, default: "" },
    },

    // ── Existing Electrical Infrastructure ──
    existingElectrical: {
      mainDistributionBoard: { type: String, default: "" },
      acdbLocation: { type: String, default: "" },
      dcdbLocation: { type: String, default: "" },
      inverterArea: { type: String, default: "" },
      earthingAvailable: { type: Boolean, default: false },
      lightningProtection: { type: Boolean, default: false },
      cableRoute: { type: String, default: "" },
    },

    // ── Photos & Media ──
    media: { type: [mediaSchema], default: [] },

    // ── Notes ──
    notes: {
      engineerRemarks: { type: String, default: "" },
      customerRequirements: { type: String, default: "" },
      specialInstructions: { type: String, default: "" },
    },

    // ── Mandatory checklist (PRD §4) ──
    checklist: { type: [checklistItemSchema], default: () => DEFAULT_CHECKLIST.map((c) => ({ ...c, done: false })) },

    // ── Signatures (PRD §5) ──
    signatures: {
      customer: { type: signatureSchema, default: () => ({}) },
      engineer: { type: signatureSchema, default: () => ({}) },
    },

    // ── Timeline (PRD §11) ──
    timeline: { type: [timelineSchema], default: [] },

    // ── Lifecycle timestamps ──
    startedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    reportGeneratedAt: { type: Date, default: null },
    syncedToProjectAt: { type: Date, default: null },
    // Total active survey minutes (submittedAt − startedAt) — feeds analytics.
    durationMinutes: { type: Number, default: null },
  },
  { timestamps: true }
);

siteSurveySchema.index({ ownerId: 1, status: 1 });
siteSurveySchema.index({ ownerId: 1, scheduledDate: 1 });

siteSurveySchema.statics.SURVEY_STATUSES = SURVEY_STATUSES;
siteSurveySchema.statics.PROJECT_TYPES = PROJECT_TYPES;
siteSurveySchema.statics.ROOF_TYPES = ROOF_TYPES;
siteSurveySchema.statics.PHASES = PHASES;
siteSurveySchema.statics.ROOF_ACCESSIBILITY = ROOF_ACCESSIBILITY;
siteSurveySchema.statics.CONDITIONS = CONDITIONS;
siteSurveySchema.statics.MEDIA_CATEGORIES = MEDIA_CATEGORIES;
siteSurveySchema.statics.TIMELINE_EVENTS = TIMELINE_EVENTS;
siteSurveySchema.statics.DEFAULT_CHECKLIST = DEFAULT_CHECKLIST;

module.exports = mongoose.model("SiteSurvey", siteSurveySchema);
