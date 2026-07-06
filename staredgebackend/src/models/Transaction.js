const mongoose = require("mongoose");

// A single ledger entry — income OR expense. One model keeps the cash-flow and
// customer/vendor ledger math simple (PRD §2.A / §2.B / §2.C / §2.F).
const TYPES = ["income", "expense"];

const INCOME_CATEGORIES = [
  "Advance Customer Payment",
  "Final Project Payment",
  "AMC Revenue",
  "Consultancy Fees",
  "Design Charges",
  "Brokerage Income",
  "Subsidy Receivable",
  "Other Income",
];

const EXPENSE_CATEGORIES = [
  // Material Purchases
  "Solar Modules",
  "Inverters",
  "Structures",
  "BOS Components",
  "Cables",
  "Earthing Materials",
  // Operational
  "Salaries",
  "Office Rent",
  "Fuel",
  "Marketing",
  "Internet",
  "Electricity",
  "Software Subscriptions",
  "Travel Expenses",
  // Project
  "Installation Labour",
  "Crane Rental",
  "Transportation",
  "Site Survey Costs",
  "Net Metering Fees",
  "Other Expense",
];

const PAYMENT_MODES = ["Cash", "UPI", "Bank Transfer", "Cheque", "Pending"];

const transactionSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },
    type: { type: String, enum: TYPES, required: true },

    category: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },

    // GST handling: gstIncluded says whether `amount` already contains GST;
    // gstAmount is the tax portion (used by the GST summary report).
    gstIncluded: { type: Boolean, default: false },
    gstAmount: { type: Number, default: 0 },

    paymentMode: { type: String, enum: PAYMENT_MODES, default: "Bank Transfer" },
    date: { type: Date, default: Date.now },

    // Party — customer for income, vendor for expense (free text or linked id).
    partyName: { type: String, default: "" },
    customerName: { type: String, default: "" },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", default: null },

    // Project tagging drives the profitability dashboard (PRD §2.E).
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    projectRef: { type: String, default: "" },

    invoiceNumber: { type: String, default: "" },
    remarks: { type: String, default: "" },
    receiptUrl: { type: String, default: "" },
  },
  { timestamps: true }
);

transactionSchema.index({ ownerId: 1, type: 1, date: -1 });
transactionSchema.index({ ownerId: 1, projectId: 1 });
transactionSchema.index({ ownerId: 1, vendorId: 1 });

transactionSchema.statics.TYPES = TYPES;
transactionSchema.statics.INCOME_CATEGORIES = INCOME_CATEGORIES;
transactionSchema.statics.EXPENSE_CATEGORIES = EXPENSE_CATEGORIES;
transactionSchema.statics.PAYMENT_MODES = PAYMENT_MODES;

module.exports = mongoose.model("Transaction", transactionSchema);
