const express = require("express");
const ctrl = require("../controllers/invoiceController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();
router.use(authenticate);

router.get("/", ctrl.listInvoices);
router.post("/", ctrl.createInvoice);
router.get("/:id", ctrl.getInvoice);
router.put("/:id", ctrl.updateInvoice);
router.delete("/:id", ctrl.deleteInvoice);

module.exports = router;
