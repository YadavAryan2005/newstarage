const Vendor = require("../models/Vendor");
const Transaction = require("../models/Transaction");

function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

// GET /api/vendors — each vendor with a derived outstanding balance.
async function listVendors(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const vendors = await Vendor.find({ ownerId }).sort({ companyName: 1 }).lean();

    const agg = await Transaction.aggregate([
      { $match: { ownerId, type: "expense", vendorId: { $ne: null } } },
      {
        $group: {
          _id: "$vendorId",
          purchases: { $sum: "$amount" },
          paid: { $sum: { $cond: [{ $eq: ["$paymentMode", "Pending"] }, 0, "$amount"] } },
          pending: { $sum: { $cond: [{ $eq: ["$paymentMode", "Pending"] }, "$amount", 0] } },
          lastPurchase: { $max: "$date" },
        },
      },
    ]);
    const byVendor = new Map(agg.map((a) => [String(a._id), a]));

    const data = vendors.map((v) => {
      const a = byVendor.get(String(v._id)) || { purchases: 0, pending: 0, lastPurchase: null };
      return {
        ...v,
        totalPurchases: a.purchases,
        outstandingBalance: (v.openingBalance || 0) + a.pending,
        lastPurchase: a.lastPurchase,
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function createVendor(req, res) {
  try {
    const ownerId = getOwnerId(req);
    if (!req.body?.companyName) {
      return res.status(400).json({ success: false, message: "companyName is required" });
    }
    const vendor = await Vendor.create({ ...req.body, ownerId });
    res.status(201).json({ success: true, data: vendor, message: "Vendor created" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateVendor(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const vendor = await Vendor.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: req.body || {} },
      { new: true }
    );
    if (!vendor) return res.status(404).json({ success: false, message: "Vendor not found" });
    res.json({ success: true, data: vendor, message: "Vendor updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteVendor(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const vendor = await Vendor.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!vendor) return res.status(404).json({ success: false, message: "Vendor not found" });
    res.json({ success: true, message: "Vendor deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/vendors/:id/ledger — purchase history + running balance.
async function vendorLedger(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const vendor = await Vendor.findOne({ _id: req.params.id, ownerId }).lean();
    if (!vendor) return res.status(404).json({ success: false, message: "Vendor not found" });

    const txns = await Transaction.find({ ownerId, vendorId: vendor._id })
      .sort({ date: 1, createdAt: 1 })
      .lean();

    let balance = vendor.openingBalance || 0;
    const rows = txns.map((t) => {
      // A pending expense increases what we owe (debit); a settled one is a payment (credit).
      const owed = t.paymentMode === "Pending" ? t.amount : 0;
      const paid = t.paymentMode === "Pending" ? 0 : t.amount;
      balance += owed - paid;
      return {
        date: t.date,
        description: t.category || t.remarks || "Purchase",
        purchase: owed,
        payment: paid,
        balance,
        invoiceNumber: t.invoiceNumber,
      };
    });

    res.json({
      success: true,
      data: {
        vendor,
        rows,
        totalPurchases: txns.reduce((s, t) => s + t.amount, 0),
        outstandingBalance: balance,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = { listVendors, createVendor, updateVendor, deleteVendor, vendorLedger };
