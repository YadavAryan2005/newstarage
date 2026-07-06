const express = require("express");
const ctrl = require("../controllers/taskController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();
router.use(authenticate);

router.get("/", ctrl.listTasks);
router.get("/stats", ctrl.taskStats);
router.post("/", ctrl.createTask);
router.get("/:id", ctrl.getTask);
router.put("/:id", ctrl.updateTask);
router.delete("/:id", ctrl.deleteTask);

module.exports = router;
