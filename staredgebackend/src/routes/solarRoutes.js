const express = require("express");
const { getIrradiance } = require("../controllers/solarController");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();

router.use(authenticate);
// Real global solar-resource data for the design tool's energy simulation.
router.get("/irradiance", getIrradiance);

module.exports = router;
