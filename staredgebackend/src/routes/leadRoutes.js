const express = require("express");
const ctrl = require("../controllers/leadController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();
router.use(authenticate);

// Specific routes before the param routes.
router.get("/", ctrl.listLeads);
router.get("/stats", ctrl.leadStats);
router.post("/", ctrl.createLead);

router.get("/:id", ctrl.getLead);
router.put("/:id", ctrl.updateLead);
router.put("/:id/status", ctrl.updateLeadStatus);
router.post("/:id/activities", ctrl.addActivity);
router.post("/:id/convert", ctrl.convertToProject);
router.delete("/:id", ctrl.deleteLead);

module.exports = router;
