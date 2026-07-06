const express = require("express");
const ctrl = require("../controllers/integrationController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();
router.use(authenticate);

router.get("/", ctrl.listIntegrations);
router.get("/analytics", ctrl.integrationAnalytics);
router.post("/connect", ctrl.connectIntegration);
router.post("/:id/disconnect", ctrl.disconnectIntegration);
router.post("/:id/regenerate-token", ctrl.regenerateToken);
router.post("/:id/simulate", ctrl.simulateLead);

module.exports = router;
