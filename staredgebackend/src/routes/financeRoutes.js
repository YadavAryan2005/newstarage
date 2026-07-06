const express = require("express");
const ctrl = require("../controllers/financeController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();
router.use(authenticate);

// Cash-flow dashboard + reports
router.get("/summary", ctrl.financeSummary);
router.get("/profitability", ctrl.projectProfitability);

// Customer ledger
router.get("/customers", ctrl.listCustomers);
router.get("/ledger/customer", ctrl.customerLedger);

// Transactions (income + expense)
router.get("/transactions", ctrl.listTransactions);
router.post("/transactions", ctrl.createTransaction);
router.put("/transactions/:id", ctrl.updateTransaction);
router.delete("/transactions/:id", ctrl.deleteTransaction);

module.exports = router;
