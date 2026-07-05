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

const projectSchema = new mongoose.Schema(
  {
    // Owner of the project (the EPC company). Defaults to a demo owner until auth lands.
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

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
  },
  { timestamps: true }
);

projectSchema.statics.INTERACTION_STATUSES = INTERACTION_STATUSES;
projectSchema.statics.EXECUTION_STATUSES = EXECUTION_STATUSES;

module.exports = mongoose.model("Project", projectSchema);
