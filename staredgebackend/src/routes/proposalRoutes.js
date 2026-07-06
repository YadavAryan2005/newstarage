const express = require("express");
const ctrl = require("../controllers/proposalController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();
router.use(authenticate);

router.get("/", ctrl.listProposals);
router.get("/stats", ctrl.proposalStats);
router.post("/", ctrl.createProposal);
router.get("/:id", ctrl.getProposal);
router.put("/:id", ctrl.updateProposal);
router.delete("/:id", ctrl.deleteProposal);

module.exports = router;
