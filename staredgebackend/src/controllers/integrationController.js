const crypto = require("crypto");
const Integration = require("../models/Integration");
const Lead = require("../models/Lead");

function getOwnerId(req) {
  return req.user?.id || req.header("x-owner-id") || "demo-epc";
}

function newToken() {
  return crypto.randomBytes(24).toString("hex");
}

// Best-effort mapping from an integration provider to the Lead.source enum.
// Anything unknown falls back to "Other" so the pipeline never rejects a lead.
const PROVIDER_SOURCE = {
  meta_ads: "Facebook Ads",
  instagram_ads: "Facebook Ads",
  google_ads: "Google Ads",
  youtube_ads: "Google Ads",
  linkedin_ads: "Other",
  whatsapp_ads: "WhatsApp",
  whatsapp_api: "WhatsApp",
  telegram: "Other",
  gmail: "Other",
  outlook: "Other",
  hubspot: "Other",
  zoho: "Other",
  salesforce: "Other",
  mailchimp: "Other",
  webhook: "Other",
  website_form: "Website",
  custom_form: "Website",
  landing_page: "Website",
  indiamart: "Other",
  tradeindia: "Other",
  justdial: "Other",
  referral_partner: "Referral",
  dealer_network: "Dealer",
  exhibition: "Exhibition/Event",
  csv: "Other",
};

function mapSource(provider) {
  return PROVIDER_SOURCE[provider] || "Other";
}

// Normalise a heterogeneous inbound payload (Meta/Google/webhook/CSV all use
// different field names) into our Lead shape.
function mapPayloadToLead(body, integration) {
  const pick = (...keys) => {
    for (const k of keys) {
      if (body[k] !== undefined && body[k] !== null && body[k] !== "") return body[k];
    }
    return undefined;
  };
  return {
    customerName: pick("customerName", "name", "full_name", "fullName") || "Unknown Lead",
    companyName: pick("companyName", "company") || "",
    mobile: String(pick("mobile", "phone", "phone_number", "phoneNumber") || ""),
    email: pick("email") || "",
    address: pick("address", "full_address") || "",
    city: pick("city") || "",
    state: pick("state") || "",
    pincode: pick("pincode", "zip", "postal_code") || "",
    systemSizeKw: Number(pick("systemSizeKw", "system_size", "systemSize")) || 0,
    monthlyBill: Number(pick("monthlyBill", "monthly_bill")) || 0,
    notes: pick("notes", "message", "comments") || "",
    source: mapSource(integration.provider),
    platform: integration.displayName || integration.provider,
    campaignName: pick("campaignName", "campaign_name", "campaign") || "",
    adSetName: pick("adSetName", "adset_name", "adset") || "",
    adCreativeName: pick("adCreativeName", "ad_name", "creative") || "",
    keyword: pick("keyword", "search_term") || "",
    utmSource: pick("utmSource", "utm_source") || "",
    utmMedium: pick("utmMedium", "utm_medium") || "",
    utmCampaign: pick("utmCampaign", "utm_campaign") || "",
    costPerLead: Number(pick("costPerLead", "cost_per_lead", "cpl")) || 0,
    externalId: String(pick("externalId", "lead_id", "leadId", "id") || ""),
    integrationId: integration._id,
    generatedAt: new Date(),
  };
}

// Detect a duplicate of an inbound lead for this owner. External id wins, then
// mobile, then email.
async function findDuplicate(ownerId, payload) {
  if (payload.externalId) {
    const byExt = await Lead.findOne({ ownerId, externalId: payload.externalId });
    if (byExt) return byExt;
  }
  if (payload.mobile) {
    const byMobile = await Lead.findOne({ ownerId, mobile: payload.mobile });
    if (byMobile) return byMobile;
  }
  if (payload.email) {
    const byEmail = await Lead.findOne({ ownerId, email: payload.email });
    if (byEmail) return byEmail;
  }
  return null;
}

// Shared: create a lead from a normalised payload, bumping integration counters.
async function ingestLeadFor(ownerId, integration, body) {
  const payload = mapPayloadToLead(body, integration);
  const duplicate = await findDuplicate(ownerId, payload);
  if (duplicate) {
    return { duplicate: true, lead: duplicate };
  }
  const lead = await Lead.create({
    ...payload,
    ownerId,
    activities: [
      {
        commType: "System",
        title: `Lead captured from ${payload.platform}`,
        system: true,
        at: new Date(),
      },
    ],
  });
  integration.leadCount = (integration.leadCount || 0) + 1;
  integration.lastLeadAt = new Date();
  await integration.save();
  return { duplicate: false, lead };
}

// ── Authenticated management endpoints ──

// GET /api/integrations
async function listIntegrations(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const integrations = await Integration.find({ ownerId }).sort({ updatedAt: -1 }).lean();
    res.json({ success: true, data: integrations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/integrations/connect   { provider, category, displayName, config }
async function connectIntegration(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { provider, category, displayName, config } = req.body || {};
    if (!provider) return res.status(400).json({ success: false, message: "provider is required" });

    let integration = await Integration.findOne({ ownerId, provider });
    if (!integration) {
      integration = new Integration({ ownerId, provider, webhookToken: newToken() });
    }
    if (!integration.webhookToken) integration.webhookToken = newToken();
    integration.category = category || integration.category;
    integration.displayName = displayName || integration.displayName || provider;
    if (config && typeof config === "object") integration.config = { ...integration.config, ...config };
    integration.status = "connected";
    integration.connectedAt = new Date();
    await integration.save();

    res.status(201).json({ success: true, data: integration, message: "Integration connected" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/integrations/:id/disconnect
async function disconnectIntegration(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const integration = await Integration.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: { status: "disconnected" } },
      { new: true }
    );
    if (!integration) return res.status(404).json({ success: false, message: "Integration not found" });
    res.json({ success: true, data: integration, message: "Integration disconnected" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/integrations/:id/regenerate-token
async function regenerateToken(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const integration = await Integration.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      { $set: { webhookToken: newToken() } },
      { new: true }
    );
    if (!integration) return res.status(404).json({ success: false, message: "Integration not found" });
    res.json({ success: true, data: integration, message: "Token regenerated" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/integrations/:id/simulate  — create a sample lead through the pipeline.
async function simulateLead(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const integration = await Integration.findOne({ _id: req.params.id, ownerId });
    if (!integration) return res.status(404).json({ success: false, message: "Integration not found" });

    const sample = {
      name: `Test Lead ${Math.floor(integration.leadCount + 1)}`,
      phone: `+9198${String(Date.now()).slice(-8)}`,
      email: `test${integration.leadCount + 1}@example.com`,
      city: "Sample City",
      campaign: "Test Campaign",
      utm_source: integration.provider,
      cost_per_lead: 400,
      systemSize: 5,
      ...(req.body || {}),
    };
    const result = await ingestLeadFor(ownerId, integration, sample);
    res.status(201).json({ success: true, data: result, message: "Sample lead sent through pipeline" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/integrations/analytics — leads/conversions/CPL/revenue/ROI by platform & campaign.
async function integrationAnalytics(req, res) {
  try {
    const ownerId = getOwnerId(req);

    const group = (idExpr) => [
      { $match: { ownerId } },
      {
        $group: {
          _id: idExpr,
          leads: { $sum: 1 },
          conversions: { $sum: { $cond: [{ $eq: ["$status", "Converted"] }, 1, 0] } },
          totalCost: { $sum: "$costPerLead" },
          revenue: {
            $sum: { $cond: [{ $in: ["$status", ["Won", "Converted"]] }, "$expectedValue", 0] },
          },
        },
      },
      { $sort: { leads: -1 } },
    ];

    const [byPlatformRaw, byCampaignRaw] = await Promise.all([
      Lead.aggregate(group({ $ifNull: ["$platform", ""] })),
      Lead.aggregate([
        { $match: { ownerId, campaignName: { $nin: ["", null] } } },
        {
          $group: {
            _id: "$campaignName",
            leads: { $sum: 1 },
            conversions: { $sum: { $cond: [{ $eq: ["$status", "Converted"] }, 1, 0] } },
            totalCost: { $sum: "$costPerLead" },
            revenue: {
              $sum: { $cond: [{ $in: ["$status", ["Won", "Converted"]] }, "$expectedValue", 0] },
            },
          },
        },
        { $sort: { leads: -1 } },
      ]),
    ]);

    const shape = (rows, key) =>
      rows
        .filter((r) => r._id) // drop the empty/unattributed bucket
        .map((r) => ({
          [key]: r._id,
          leads: r.leads,
          conversions: r.conversions,
          conversionRate: r.leads > 0 ? Math.round((r.conversions / r.leads) * 100) : 0,
          costPerLead: r.leads > 0 ? Math.round(r.totalCost / r.leads) : 0,
          revenue: r.revenue,
          roi: r.totalCost > 0 ? Math.round(((r.revenue - r.totalCost) / r.totalCost) * 100) : 0,
        }));

    res.json({
      success: true,
      data: {
        byPlatform: shape(byPlatformRaw, "platform"),
        byCampaign: shape(byCampaignRaw, "campaign"),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── Public ingest (token-authenticated, no login) ──
// POST /api/ingest/:token
async function ingestLead(req, res) {
  try {
    const integration = await Integration.findOne({ webhookToken: req.params.token });
    if (!integration) {
      return res.status(404).json({ success: false, message: "Invalid ingest token" });
    }
    if (integration.status !== "connected") {
      return res.status(403).json({ success: false, message: "Integration is disconnected" });
    }
    const result = await ingestLeadFor(integration.ownerId, integration, req.body || {});
    res.status(result.duplicate ? 200 : 201).json({
      success: true,
      duplicate: result.duplicate,
      leadId: result.lead._id,
      message: result.duplicate ? "Duplicate lead ignored" : "Lead captured",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  listIntegrations,
  connectIntegration,
  disconnectIntegration,
  regenerateToken,
  simulateLead,
  integrationAnalytics,
  ingestLead,
};
