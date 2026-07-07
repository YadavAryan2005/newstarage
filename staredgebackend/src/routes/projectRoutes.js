const express = require("express");
const ctrl = require("../controllers/projectController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();

// Every project route requires a logged-in user; projects are scoped to req.user.id.
router.use(authenticate);

router.get("/", ctrl.listProjects);
router.get("/stats", ctrl.projectStats);
router.post("/", ctrl.createProject);
router.get("/:id", ctrl.getProject);
router.put("/:id", ctrl.updateProject);
router.put("/:id/status", ctrl.updateProjectStatus);
router.delete("/:id", ctrl.deleteProject);

router.get("/:id/workspace", ctrl.getWorkspace);
router.put("/:id/workspace", ctrl.saveWorkspace);

module.exports = router;
