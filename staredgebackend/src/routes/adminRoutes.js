const express = require("express");
const ctrl = require("../controllers/adminController");
const campaign = require("../controllers/campaignController");
const ops = require("../controllers/adminOpsController");
const content = require("../controllers/contentController");
const { authenticate, requireAdmin } = require("../middlewares/auth");

const router = express.Router();

// The entire Super Admin surface requires a logged-in admin.
router.use(authenticate, requireAdmin);

router.get("/overview", ctrl.overview);
router.get("/analytics", ctrl.analytics);
router.get("/activity", ctrl.activity);
router.get("/geo", ctrl.geo);
router.get("/health", ctrl.health);

router.get("/companies", ctrl.listCompanies);
router.get("/companies/:id", ctrl.getCompany);

router.get("/users", ctrl.listUsers);
router.patch("/users/:id", ctrl.updateUser);
router.post("/users/:id/reset-password", ctrl.resetPassword);
router.delete("/users/:id", ctrl.deleteUser);

// --- Email Campaign & Communication Center ---------------------------------
router.get("/email/status", campaign.emailStatus);
router.get("/email/segments", campaign.listSegments);
router.post("/email/segment-preview", campaign.previewSegment);
router.get("/email/templates", campaign.listTemplates);

router.get("/campaigns", campaign.listCampaigns);
router.post("/campaigns", campaign.createCampaign);
router.get("/campaigns/:id", campaign.getCampaign);
router.put("/campaigns/:id", campaign.updateCampaign);
router.delete("/campaigns/:id", campaign.deleteCampaign);
router.post("/campaigns/:id/duplicate", campaign.duplicateCampaign);
router.post("/campaigns/:id/test", campaign.sendTest);
router.post("/campaigns/:id/send", campaign.sendCampaign);

// --- Intelligence & Operations ---------------------------------------------
router.get("/feature-usage", ops.featureUsage);
router.get("/customer-success", ops.customerSuccess);
router.get("/insights", ops.insights);
router.post("/assistant", ops.assistant);
router.get("/audit", ops.auditLogs);
router.patch("/companies/:id/credits", ops.updateCredits);
router.get("/export/:type", ops.exportData);
router.get("/performance", ops.performance);
router.get("/maintenance", ops.getMaintenance);
router.put("/maintenance", ops.setMaintenance);

// --- Announcements & Changelog ---------------------------------------------
router.get("/announcements", content.listAnnouncements);
router.post("/announcements", content.createAnnouncement);
router.put("/announcements/:id", content.updateAnnouncement);
router.delete("/announcements/:id", content.deleteAnnouncement);

router.get("/changelog", content.listChangelogAdmin);
router.post("/changelog", content.createChangelog);
router.put("/changelog/:id", content.updateChangelog);
router.delete("/changelog/:id", content.deleteChangelog);

module.exports = router;
