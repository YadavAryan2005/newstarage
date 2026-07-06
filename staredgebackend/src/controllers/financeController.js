const Transaction = require("../models/Transaction");
const Project = require("../models/Project");
const Invoice = require("../models/Invoice");

function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

function cleanBody(body) {
  const patch = { ...body };
  ["projectId", "vendorId"].forEach((k) => {
    if (patch[k] === "" || patch[k] === undefined) patch[k] = null;
  });
  if (patch.date === "") patch.date = undefined;
  return patch;
}

// ---------- Transactions (income + expense) ----------

// GET /api/finance/transactions?type=&category=&projectId=&vendorId=&from=&to=&search=
async function listTransactions(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { type, category, projectId, vendorId, from, to, search } = req.query;
    const q = { ownerId };
    if (type) q.type = type;
    if (category) q.category = category;
    if (projectId) q.projectId = projectId;
    if (vendorId) q.vendorId = vendorId;
    if (from || to) {
      q.date = {};
      if (from) q.date.$gte = new Date(from);
      if (to) q.date.$lte = new Date(to);
    }
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      q.$or = [{ partyName: rx }, { customerName: rx }, { remarks: rx }, { invoiceNumber: rx }];
    }
    const data = await Transaction.find(q).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function createTransaction(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const body = cleanBody(req.body || {});
    if (!body.type || !["income", "expense"].includes(body.type)) {
      return res.status(400).json({ success: false, message: "type must be income or expense" });
    }
    if (body.amount === undefined || body.amount === null || Number(body.amount) < 0) {
      return res.status(400).json({ success: false, message: "a valid amount is required" });
    }
    const tx = await Transaction.create({ ...body, ownerId });
    res.status(201).json({ success: true, data: tx, message: "Transaction recorded" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateTransaction(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const tx = await Transaction.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: cleanBody(req.body || {}) },
      { new: true }
    );
    if (!tx) return res.status(404).json({ success: false, message: "Transaction not found" });
    res.json({ success: true, data: tx, message: "Transaction updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function deleteTransaction(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const tx = await Transaction.findOneAndDelete({ _id: req.params.id, ownerId });
    if (!tx) return res.status(404).json({ success: false, message: "Transaction not found" });
    res.json({ success: true, message: "Transaction deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ---------- Cash flow dashboard (PRD §2.F) ----------

// GET /api/finance/summary?from=&to=  → cards + charts data
async function financeSummary(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { from, to } = req.query;
    const match = { ownerId };
    if (from || to) {
      match.date = {};
      if (from) match.date.$gte = new Date(from);
      if (to) match.date.$lte = new Date(to);
    }

    const [totals, byCategory, monthly, receivables, payables] = await Promise.all([
      Transaction.aggregate([
        { $match: match },
        { $group: { _id: "$type", total: { $sum: "$amount" }, gst: { $sum: "$gstAmount" }, count: { $sum: 1 } } },
      ]),
      Transaction.aggregate([
        { $match: { ...match, type: "expense" } },
        { $group: { _id: "$category", total: { $sum: "$amount" } } },
        { $sort: { total: -1 } },
      ]),
      Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: { y: { $year: "$date" }, m: { $month: "$date" }, type: "$type" },
            total: { $sum: "$amount" },
          },
        },
        { $sort: { "_id.y": 1, "_id.m": 1 } },
      ]),
      // Pending receivables: unpaid/partially-paid invoices.
      Invoice.aggregate([
        { $match: { ownerId, status: { $in: ["Sent", "Partially Paid", "Overdue"] } } },
        { $group: { _id: null, total: { $sum: { $subtract: ["$total", "$amountPaid"] } } } },
      ]),
      // Pending payables: expenses logged with a "Pending" payment mode.
      Transaction.aggregate([
        { $match: { ownerId, type: "expense", paymentMode: "Pending" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    const income = totals.find((t) => t._id === "income")?.total || 0;
    const expense = totals.find((t) => t._id === "expense")?.total || 0;
    const gstCollected = totals.find((t) => t._id === "income")?.gst || 0;
    const gstPaid = totals.find((t) => t._id === "expense")?.gst || 0;

    // Fold the monthly aggregation into a clean [{month, income, expense}] series.
    const monthMap = new Map();
    for (const row of monthly) {
      const key = `${row._id.y}-${String(row._id.m).padStart(2, "0")}`;
      const entry = monthMap.get(key) || { month: key, income: 0, expense: 0 };
      entry[row._id.type] = row.total;
      monthMap.set(key, entry);
    }

    res.json({
      success: true,
      data: {
        totalIncome: income,
        totalExpense: expense,
        netProfit: income - expense,
        gstCollected,
        gstPaid,
        pendingReceivables: receivables[0]?.total || 0,
        pendingPayables: payables[0]?.total || 0,
        expenseByCategory: byCategory.map((c) => ({ category: c._id || "Uncategorised", total: c.total })),
        monthly: Array.from(monthMap.values()),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ---------- Customer ledger (PRD §2.C) ----------

// GET /api/finance/ledger/customer?name=  → running-balance statement
async function customerLedger(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { name } = req.query;
    if (!name) return res.status(400).json({ success: false, message: "customer name is required" });
    const rx = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

    const txns = await Transaction.find({
      ownerId,
      $or: [{ customerName: rx }, { partyName: rx }],
    })
      .sort({ date: 1, createdAt: 1 })
      .lean();

    // Income = credit (customer paid us), expense tagged to them = debit.
    let balance = 0;
    const rows = txns.map((t) => {
      const credit = t.type === "income" ? t.amount : 0;
      const debit = t.type === "expense" ? t.amount : 0;
      balance += credit - debit;
      return {
        date: t.date,
        description: t.category || t.remarks || (t.type === "income" ? "Payment received" : "Charge"),
        debit,
        credit,
        balance,
        projectRef: t.projectRef,
      };
    });

    res.json({
      success: true,
      data: {
        customerName: name,
        rows,
        totalCredit: rows.reduce((s, r) => s + r.credit, 0),
        totalDebit: rows.reduce((s, r) => s + r.debit, 0),
        balance,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/finance/customers  → distinct customer names with balances
async function listCustomers(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const rows = await Transaction.aggregate([
      { $match: { ownerId, type: "income" } },
      {
        $group: {
          _id: { $ifNull: ["$customerName", "$partyName"] },
          totalPaid: { $sum: "$amount" },
          lastPayment: { $max: "$date" },
          count: { $sum: 1 },
        },
      },
      { $match: { _id: { $nin: [null, ""] } } },
      { $sort: { totalPaid: -1 } },
    ]);
    res.json({
      success: true,
      data: rows.map((r) => ({
        name: r._id,
        totalPaid: r.totalPaid,
        lastPayment: r.lastPayment,
        count: r.count,
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ---------- Project profitability (PRD §2.E) ----------

// GET /api/finance/profitability  → per-project revenue/cost/margin
async function projectProfitability(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const projects = await Project.find({ ownerId }).lean();

    const agg = await Transaction.aggregate([
      { $match: { ownerId, projectId: { $ne: null } } },
      { $group: { _id: { projectId: "$projectId", type: "$type" }, total: { $sum: "$amount" } } },
    ]);
    const byProject = new Map();
    for (const row of agg) {
      const id = String(row._id.projectId);
      const entry = byProject.get(id) || { income: 0, expense: 0 };
      entry[row._id.type] = row.total;
      byProject.set(id, entry);
    }

    const data = projects.map((p) => {
      const t = byProject.get(String(p._id)) || { income: 0, expense: 0 };
      const contractValue = p.quotedAmount || 0;
      const revenue = Math.max(t.income, 0);
      const totalCost = t.expense;
      const netProfit = (contractValue || revenue) - totalCost;
      const base = contractValue || revenue;
      const kw = p.capacityKw || 0;
      return {
        projectId: p._id,
        projectName: p.projectName,
        capacityKw: kw,
        contractValue,
        revenueReceived: revenue,
        pendingPayment: Math.max(contractValue - revenue, 0),
        totalCost,
        netProfit,
        profitMargin: base > 0 ? Number(((netProfit / base) * 100).toFixed(2)) : 0,
        costPerKw: kw > 0 ? Math.round(totalCost / kw) : 0,
        revenuePerKw: kw > 0 ? Math.round(base / kw) : 0,
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  financeSummary,
  customerLedger,
  listCustomers,
  projectProfitability,
};
