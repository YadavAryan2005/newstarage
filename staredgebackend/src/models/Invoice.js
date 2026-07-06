const mongoose = require("mongoose");

// GST / proforma / advance / final invoices (PRD §2.G).
const INVOICE_TYPES = ["Proforma", "Advance", "Final", "GST"];
const INVOICE_STATUSES = ["Draft", "Sent", "Paid", "Partially Paid", "Overdue", "Cancelled"];

const lineItemSchema = new mongoose.Schema(
  {
    description: { type: String, default: "" },
    quantity: { type: Number, default: 1 },
    unit: { type: String, default: "Nos" },
    rate: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

    invoiceNumber: { type: String, required: true },
    invoiceType: { type: String, enum: INVOICE_TYPES, default: "GST" },
    status: { type: String, enum: INVOICE_STATUSES, default: "Draft" },

    customerName: { type: String, default: "" },
    customerAddress: { type: String, default: "" },
    customerGst: { type: String, default: "" },

    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    projectRef: { type: String, default: "" },

    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date, default: null },

    lineItems: { type: [lineItemSchema], default: [] },
    subtotal: { type: Number, default: 0 },
    gstRate: { type: Number, default: 18 },
    gstAmount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    amountPaid: { type: Number, default: 0 },

    // UPI string encoded into a QR on the invoice (PRD §2.G).
    upiId: { type: String, default: "" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

invoiceSchema.index({ ownerId: 1, issueDate: -1 });
invoiceSchema.index({ ownerId: 1, invoiceNumber: 1 }, { unique: true });

invoiceSchema.statics.INVOICE_TYPES = INVOICE_TYPES;
invoiceSchema.statics.INVOICE_STATUSES = INVOICE_STATUSES;

module.exports = mongoose.model("Invoice", invoiceSchema);
