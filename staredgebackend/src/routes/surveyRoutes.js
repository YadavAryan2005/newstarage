const express = require("express");
const ctrl = require("../controllers/surveyController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();

// Every survey route requires a logged-in user; surveys are scoped to req.user.id.
router.use(authenticate);

router.get("/", ctrl.listSurveys);
router.get("/stats", ctrl.surveyStats);
router.post("/", ctrl.createSurvey);
router.post("/skip", ctrl.skipSurvey);

router.get("/:id", ctrl.getSurvey);
router.put("/:id", ctrl.updateSurvey);
router.delete("/:id", ctrl.deleteSurvey);

router.post("/:id/complete", ctrl.completeSurvey);
router.post("/:id/sync", ctrl.syncToProject);
router.post("/:id/reschedule", ctrl.rescheduleSurvey);
router.post("/:id/cancel", ctrl.cancelSurvey);
router.post("/:id/report", ctrl.markReportGenerated);

module.exports = router;
