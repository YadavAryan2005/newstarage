const express = require("express");
const ctrl = require("../controllers/boqController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();

// Public, unauthenticated standalone document view (shareable link, PRD §10).
// Registered before the auth gate so recipients don't need an account.
router.get("/shared/:token", ctrl.getSharedBoq);

router.use(authenticate);

router.get("/", ctrl.listBoqs);
router.get("/stats", ctrl.boqStats);
router.post("/", ctrl.createBoq);

router.get("/:id", ctrl.getBoq);
router.put("/:id", ctrl.updateBoq);
router.delete("/:id", ctrl.deleteBoq);

router.post("/:id/duplicate", ctrl.duplicateBoq);
router.put("/:id/status", ctrl.setStatus);
router.post("/:id/sync", ctrl.syncBoq);

router.post("/:id/share", ctrl.shareBoq);
router.delete("/:id/share", ctrl.unshareBoq);

router.get("/:id/versions", ctrl.listVersions);
router.post("/:id/versions", ctrl.saveVersion);
router.post("/:id/versions/:versionId/restore", ctrl.restoreVersion);

module.exports = router;
