const express = require("express");
const ctrl = require("../controllers/vendorController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();
router.use(authenticate);

router.get("/", ctrl.listVendors);
router.post("/", ctrl.createVendor);
router.put("/:id", ctrl.updateVendor);
router.delete("/:id", ctrl.deleteVendor);
router.get("/:id/ledger", ctrl.vendorLedger);

module.exports = router;
