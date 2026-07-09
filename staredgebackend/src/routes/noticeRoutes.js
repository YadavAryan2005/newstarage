const express = require("express");
const content = require("../controllers/contentController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();

// Tenant-facing content — announcements/notifications banner+bell and the
// product changelog ("What's new"). Requires a logged-in tenant.
router.use(authenticate);
router.get("/notices", content.tenantNotices);
router.get("/changelog", content.tenantChangelog);

module.exports = router;
