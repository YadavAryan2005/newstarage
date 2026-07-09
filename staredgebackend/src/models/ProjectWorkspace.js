const mongoose = require("mongoose");

/**
 * Per-project workspace that stores the saved state of every design-tool
 * (BOQ, Finance, Layout) plus the derived Quotation. Mixed types keep the
 * tool payloads flexible so the frontend owns their exact shape.
 */
const projectWorkspaceSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      unique: true,
      index: true,
    },
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

    boq: {
      inputs: { type: mongoose.Schema.Types.Mixed, default: null },
      items: { type: [mongoose.Schema.Types.Mixed], default: [] },
      totalAmount: { type: Number, default: 0 },
      updatedAt: { type: Date, default: null },
    },
    finance: {
      inputs: { type: mongoose.Schema.Types.Mixed, default: null },
      results: { type: mongoose.Schema.Types.Mixed, default: null },
      updatedAt: { type: Date, default: null },
    },
    layout: {
      searchQuery: { type: String, default: "" },
      mapCenter: { type: [Number], default: null },
      polygon: { type: [mongoose.Schema.Types.Mixed], default: [] },
      // Placed 3D panels (the design layout), rebuilt in the 3D editor on reopen.
      panels: { type: [mongoose.Schema.Types.Mixed], default: [] },
      panelCount: { type: Number, default: 0 },
      systemSizeKw: { type: Number, default: 0 },
      snapshotImage: { type: String, default: null },
      // When S3 is configured, the full design is uploaded there and these hold
      // the object key + URL. The fields above remain a Mongo mirror so restore
      // still works in dev without AWS credentials.
      designKey: { type: String, default: null },
      designUrl: { type: String, default: null },
      updatedAt: { type: Date, default: null },
    },
    quotation: {
      lineItems: { type: [mongoose.Schema.Types.Mixed], default: [] },
      subtotal: { type: Number, default: 0 },
      gst: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
      notes: { type: String, default: "" },
      updatedAt: { type: Date, default: null },
    },
    // Engineering suite: selected equipment, string design, and the last
    // energy-simulation result. Shape is owned by the frontend solar engine.
    engineering: {
      module: { type: mongoose.Schema.Types.Mixed, default: null },
      inverter: { type: mongoose.Schema.Types.Mixed, default: null },
      stringDesign: { type: mongoose.Schema.Types.Mixed, default: null },
      energy: { type: mongoose.Schema.Types.Mixed, default: null },
      losses: { type: mongoose.Schema.Types.Mixed, default: null },
      updatedAt: { type: Date, default: null },
    },
    // Named design snapshots for versioning / compare / restore.
    versions: {
      type: [
        {
          name: { type: String, default: "" },
          note: { type: String, default: "" },
          layout: { type: mongoose.Schema.Types.Mixed, default: null },
          engineering: { type: mongoose.Schema.Types.Mixed, default: null },
          panelCount: { type: Number, default: 0 },
          systemSizeKw: { type: Number, default: 0 },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ProjectWorkspace", projectWorkspaceSchema);
