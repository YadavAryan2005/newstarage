require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const financeRoutes = require("./routes/financeRoutes");
const vendorRoutes = require("./routes/vendorRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const proposalRoutes = require("./routes/proposalRoutes");
const leadRoutes = require("./routes/leadRoutes");
const integrationRoutes = require("./routes/integrationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const noticeRoutes = require("./routes/noticeRoutes");
const solarRoutes = require("./routes/solarRoutes");
const surveyRoutes = require("./routes/surveyRoutes");
const boqRoutes = require("./routes/boqRoutes");
const { ingestLead } = require("./controllers/integrationController");
const { ensureAdmin } = require("./utils/ensureAdmin");
const { processScheduledCampaigns, brevoWebhook } = require("./controllers/campaignController");

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser tools (no origin) and any configured client origin.
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, true); // permissive in dev; tighten for production
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());

app.get("/", (req, res) => res.json({ success: true, service: "staredgebackend", status: "ok" }));
app.get("/api/health", (req, res) => res.json({ success: true, status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/finance", financeRoutes);
app.use("/api/vendors", vendorRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/proposals", proposalRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/integrations", integrationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/solar", solarRoutes);
app.use("/api/surveys", surveyRoutes);
app.use("/api/boqs", boqRoutes);
app.use("/api", noticeRoutes);

// Public, token-authenticated lead ingest for webhooks / ad-platform / API
// submissions. No login — the per-integration token in the URL authorises it.
app.post("/api/ingest/:token", ingestLead);

// Public Brevo event webhook (opens/clicks/bounces/unsubscribes) — attributes
// engagement to campaigns via the campaign tag. Configure in the Brevo console.
app.post("/api/email/brevo-webhook/:token", brevoWebhook);
app.post("/api/email/brevo-webhook", brevoWebhook);

app.use((req, res) => res.status(404).json({ success: false, message: "Route not found" }));

const PORT = process.env.PORT || 5001;

connectDB().then(async () => {
  await ensureAdmin(); // guarantee the Super Admin account exists
  // Fire due scheduled email campaigns every minute.
  setInterval(() => void processScheduledCampaigns(), 60 * 1000);
  app.listen(PORT, () => console.log(`[server] staredgebackend listening on http://localhost:${PORT}`));
});
