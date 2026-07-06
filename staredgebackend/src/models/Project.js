const mongoose = require("mongoose");

const INTERACTION_STATUSES = ["New", "Contacted", "Proposal Sent", "Won", "Lost"];
const EXECUTION_STATUSES = [
  "N/A",
  "Design & Approval",
  "Procuring Materials",
  "Installation in Progress",
  "Testing & Commissioning",
  "Completed & Handover",
];

// Snapshot of the originating lead's follow-up timeline, migrated on conversion
// so the full customer history stays with the project.
const activitySchema = new mongoose.Schema(
  {
    commType: { type: String, default: "" },
    title: { type: String, default: "" },
    note: { type: String, default: "" },
    nextAction: { type: String, default: "" },
    at: { type: Date, default: Date.now },
    system: { type: Boolean, default: false },
  },
  { _id: false }
);

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    url: { type: String, default: "" },
    type: { type: String, default: "" },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    // Owner of the project (the EPC company). Defaults to a demo owner until auth lands.
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

    // Human-friendly project code (STP-YYYY-XXXX), assigned on lead conversion.
    code: { type: String, default: "", index: true },
    // Back-reference to the lead this project was converted from (if any).
    convertedFromLeadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", default: null },

    projectName: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, trim: true },
    contactPhone: { type: String, default: "" },
    contactEmail: { type: String, default: "" },

    city: { type: String, default: "" },
    state: { type: String, default: "" },
    pincode: { type: String, default: "" },

    propertyType: {
      type: String,
      enum: ["Residential", "Commercial", "Industrial"],
      default: "Residential",
    },
    capacityKw: { type: Number, default: 0 },
    monthlyBill: { type: String, default: "" },
    budget: { type: String, default: "" },
    message: { type: String, default: "" },

    interactionStatus: { type: String, enum: INTERACTION_STATUSES, default: "New" },
    projectStatus: { type: String, enum: EXECUTION_STATUSES, default: "N/A" },
    proposalStatus: { type: String, default: "Draft" },
    quotedAmount: { type: Number, default: null },

    // Migrated from the originating lead on conversion (assigned owner, files,
    // and the full follow-up history) so the project carries the customer story.
    assignedTo: { type: String, default: "" },
    attachments: { type: [attachmentSchema], default: [] },
    activities: { type: [activitySchema], default: [] },
  },
  { timestamps: true }
);

projectSchema.statics.INTERACTION_STATUSES = INTERACTION_STATUSES;
projectSchema.statics.EXECUTION_STATUSES = EXECUTION_STATUSES;

module.exports = mongoose.model("Project", projectSchema);
