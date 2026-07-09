const mongoose = require("mongoose");

// ── Enumerations (mirror the BOQ Module PRD) ────────────────────────────────
// The full material taxonomy a Solar EPC BOQ is classified into (PRD §3).
const BOQ_CATEGORIES = [
  "Solar Modules",
  "Inverters",
  "Mounting Structure",
  "DC Cables",
  "AC Cables",
  "Earthing Materials",
  "Lightning Protection",
  "DCDB",
  "ACDB",
  "Junction Boxes",
  "Connectors (MC4)",
  "Conduits & Cable Trays",
  "Fasteners & Hardware",
  "Monitoring System",
  "Net Metering Materials",
  "Safety Equipment",
  "Installation Consumables",
  "Labour",
  "Transportation",
  "Miscellaneous",
];

const BOQ_STATUSES = ["Draft", "Under Review", "Approved", "Rejected", "Final"];
const BOQ_SOURCES = ["Design Tool", "Project", "Proposal", "Manual"];
const TEMPLATE_TYPES = ["Residential", "Commercial", "Industrial", "Ground Mounted"];

// A single BOQ line (PRD §4). Money is stored per-unit; line totals are derived
// by the totals helper so there is exactly one source of truth for arithmetic.
const boqItemSchema = new mongoose.Schema(
  {
    category: { type: String, enum: BOQ_CATEGORIES, default: "Miscellaneous" },
    name: { type: String, default: "" },
    description: { type: String, default: "" },
    brand: { type: String, default: "" },
    model: { type: String, default: "" },
    unit: { type: String, default: "Nos" },
    quantity: { type: Number, default: 0 },
    unitPrice: { type: Number, default: 0 },
    discountPct: { type: Number, default: 0 },
    gstPct: { type: Number, default: 18 },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", default: null },
    vendorName: { type: String, default: "" },
    notes: { type: String, default: "" },
  },
  { _id: true }
);

// Named snapshot for version management (PRD §8) — stores everything needed to
// restore the BOQ to a prior state plus the totals at that time for compare.
const versionSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    note: { type: String, default: "" },
    items: { type: [mongoose.Schema.Types.Mixed], default: [] },
    charges: { type: mongoose.Schema.Types.Mixed, default: null },
    inputs: { type: mongoose.Schema.Types.Mixed, default: null },
    totals: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const boqSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },
    code: { type: String, default: "", index: true }, // BOQ-YYYY-XXXX

    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null, index: true },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", default: null },

    title: { type: String, default: "Untitled BOQ" },
    source: { type: String, enum: BOQ_SOURCES, default: "Manual" },
    status: { type: String, enum: BOQ_STATUSES, default: "Draft", index: true },
    templateType: { type: String, enum: TEMPLATE_TYPES, default: "Residential" },

    // Snapshot of the design inputs the BOQ was generated from (systemSizeKw is
    // used for the cost-per-kW metric and downstream Finance sync).
    inputs: {
      customerName: { type: String, default: "" },
      location: { type: String, default: "" },
      systemSizeKw: { type: Number, default: 0 },
      moduleWattage: { type: Number, default: 545 },
      roofType: { type: String, default: "RCC" },
      inverterPhase: { type: String, default: "Single Phase" },
      companyLogo: { type: String, default: "" },
    },

    items: { type: [boqItemSchema], default: [] },

    // Additional non-material charges (PRD §6). Each carries its own GST rate.
    charges: {
      labour: { type: Number, default: 0 },
      transportation: { type: Number, default: 0 },
      misc: { type: Number, default: 0 },
      gstPct: { type: Number, default: 18 },
    },

    // Margin applied to the costed grand total to derive the selling price.
    margin: {
      mode: { type: String, enum: ["percent", "amount"], default: "percent" },
      value: { type: Number, default: 30 },
    },

    notes: { type: String, default: "" },

    // Computed on every save (see recomputeTotals) so the dashboard, analytics
    // and downstream syncs never have to recalculate.
    totals: {
      materialCost: { type: Number, default: 0 }, // Σ qty·unitPrice (pre-discount)
      discountTotal: { type: Number, default: 0 },
      taxableAmount: { type: Number, default: 0 }, // material − discount + charges
      gstTotal: { type: Number, default: 0 },
      chargesTotal: { type: Number, default: 0 },
      grandTotal: { type: Number, default: 0 }, // costed total incl. GST
      sellingPrice: { type: Number, default: 0 },
      profit: { type: Number, default: 0 },
      costPerKw: { type: Number, default: 0 },
    },

    // Sharing — a random token makes the BOQ viewable as a standalone document
    // without auth (PRD §10). Null until the user generates a link.
    shareToken: { type: String, default: null, index: true, sparse: true },
    sharedAt: { type: Date, default: null },

    versions: { type: [versionSchema], default: [] },

    approvedAt: { type: Date, default: null },
    syncedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

boqSchema.index({ ownerId: 1, status: 1 });
boqSchema.index({ ownerId: 1, updatedAt: -1 });

// Single source of truth for BOQ arithmetic. Also exported for the controller /
// generator so pre-persisted objects can be costed identically.
function computeTotals(doc) {
  const items = doc.items || [];
  let materialCost = 0;
  let discountTotal = 0;
  let itemsTaxable = 0;
  let itemsGst = 0;

  for (const it of items) {
    const base = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
    const disc = base * ((Number(it.discountPct) || 0) / 100);
    const taxable = base - disc;
    const gst = taxable * ((Number(it.gstPct) || 0) / 100);
    materialCost += base;
    discountTotal += disc;
    itemsTaxable += taxable;
    itemsGst += gst;
  }

  const charges = doc.charges || {};
  const chargesBase =
    (Number(charges.labour) || 0) + (Number(charges.transportation) || 0) + (Number(charges.misc) || 0);
  const chargesGst = chargesBase * ((Number(charges.gstPct) || 0) / 100);

  const taxableAmount = itemsTaxable + chargesBase;
  const gstTotal = itemsGst + chargesGst;
  const grandTotal = Math.round(taxableAmount + gstTotal);

  const margin = doc.margin || {};
  const sellingPrice =
    margin.mode === "amount"
      ? Math.round(grandTotal + (Number(margin.value) || 0))
      : Math.round(grandTotal * (1 + (Number(margin.value) || 0) / 100));

  const kw = Number(doc.inputs?.systemSizeKw) || 0;

  return {
    materialCost: Math.round(materialCost),
    discountTotal: Math.round(discountTotal),
    taxableAmount: Math.round(taxableAmount),
    gstTotal: Math.round(gstTotal),
    chargesTotal: Math.round(chargesBase + chargesGst),
    grandTotal,
    sellingPrice,
    profit: sellingPrice - grandTotal,
    costPerKw: kw > 0 ? Math.round(grandTotal / kw) : 0,
  };
}

boqSchema.pre("save", function recompute(next) {
  this.totals = computeTotals(this);
  next();
});

boqSchema.statics.BOQ_CATEGORIES = BOQ_CATEGORIES;
boqSchema.statics.BOQ_STATUSES = BOQ_STATUSES;
boqSchema.statics.BOQ_SOURCES = BOQ_SOURCES;
boqSchema.statics.TEMPLATE_TYPES = TEMPLATE_TYPES;
boqSchema.statics.computeTotals = computeTotals;

module.exports = mongoose.model("Boq", boqSchema);
