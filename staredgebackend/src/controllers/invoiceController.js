const Invoice = require("../models/Invoice");

function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

// Recompute totals from line items + GST rate so the client can't send stale sums.
function recomputeTotals(body) {
  const items = Array.isArray(body.lineItems) ? body.lineItems : [];
  const lineItems = items.map((it) => ({
    ...it,
    amount: Number(it.quantity || 0) * Number(it.rate || 0),
  }));
  const subtotal = lineItems.reduce((s, it) => s + it.amount, 0);
  const gstRate = Number(body.gstRate ?? 18);
  const gstAmount = Math.round((subtotal * gstRate) / 100);
  return { lineItems, subtotal, gstRate, gstAmount, total: subtotal + gstAmount };
}

// Derive status from paid amount unless the caller explicitly set it.
function deriveStatus(body, total, amountPaid) {
  if (body.status) return body.status;
  if (amountPaid <= 0) return "Draft";
  if (amountPaid >= total) return "Paid";
  return "Partially Paid";
}

async function nextInvoiceNumber(ownerId) {
  const year = new Date().getFullYear();
  const count = await Invoice.countDocuments({ ownerId });
  return `INV-${year}-${String(count + 1).padStart(4, "0")}`;
}

// GET /api/invoices?status=&from=&to=
async function listInvoices(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { status, from, to } = req.query;
    const q = { ownerId };
    if (status) q.status = status;
    if (from || to) {
      q.issueDate = {};
      if (from) q.issueDate.$gte = new Date(from);
      if (to) q.issueDate.$lte = new Date(to);
    }
    const data = await Invoice.find(q).sort({ issueDate: -1 }).lean();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function getInvoice(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const inv = await Invoice.findOne({ _id: req.params.id, ownerId }).lean();
    if (!inv) return res.status(404).json({ success: false, message: "Invoice not found" });
    res.json({ success: true, data: inv });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function createInvoice(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = { ...(req.body || {}) };
    if (body.projectId === "") body.projectId = null;

    const totals = recomputeTotals(body);
    const amountPaid = Number(body.amountPaid || 0);
    const invoiceNumber = body.invoiceNumber || (await nextInvoiceNumber(ownerId));

    const invoice = await Invoice.create({
      ...body,
      ...totals,
      amountPaid,
      invoiceNumber,
      status: deriveStatus(body, totals.total, amountPaid),
      ownerId,
    });
    res.status(201).json({ success: true, data: invoice, message: "Invoice created" });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: "Invoice number already exists" });
    }
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateInvoice(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = { ...(req.body || {}) };
    if (body.projectId === "") body.projectId = null;

    const patch = { ...body };
    if (Array.isArray(body.lineItems) || body.gstRate !== undefined) {
      Object.assign(patch, recomputeTotals(body));
    }
    if (patch.total !== undefined || body.amountPaid !== undefined || body.status) {
      const total = patch.total ?? body.total ?? 0;
      patch.status = deriveStatus(body, total, Number(body.amountPaid || 0));
    }

    const invoice = await Invoice.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: patch },
      { new: true }
    );
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });
    res.json({ success: true, data: invoice, message: "Invoice updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteInvoice(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const invoice = await Invoice.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });
    res.json({ success: true, message: "Invoice deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = { listInvoices, getInvoice, createInvoice, updateInvoice, deleteInvoice };
