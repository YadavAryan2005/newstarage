const mongoose = require("mongoose");

// Supplier profile for the vendor ledger (PRD §2.D). Outstanding balance is
// derived on read from expense transactions vs. payments, not stored here.
const vendorSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

    companyName: { type: String, required: true, trim: true },
    gstNumber: { type: String, default: "" },
    contactPerson: { type: String, default: "" },
    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    address: { type: String, default: "" },

    paymentTerms: { type: String, default: "" }, // e.g. "Net 30"
    // Opening balance the EPC already owed the vendor before tracking started.
    openingBalance: { type: Number, default: 0 },

    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

vendorSchema.index({ ownerId: 1, companyName: 1 });

module.exports = mongoose.model("Vendor", vendorSchema);
