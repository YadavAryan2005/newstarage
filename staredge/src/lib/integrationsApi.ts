// API client + provider catalog for Lead Source Integrations.
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

// Base host for the public ingest webhook URL shown to users (strip the /api).
const INGEST_BASE = `${BASE_URL}/ingest`;

export type IntegrationCategory =
  | "Digital Advertising"
  | "CRM & Marketing"
  | "Communication"
  | "Website & Landing Pages"
  | "Marketplace & Other";

export interface ProviderDef {
  provider: string;
  displayName: string;
  category: IntegrationCategory;
  hint: string;
}

// The full supported-source catalog (MVP + future-ready). Every provider flows
// leads through the same token webhook, so adding a new one is just a catalog
// entry — no backend change (open integration architecture).
export const PROVIDER_CATALOG: ProviderDef[] = [
  // Digital Advertising
  { provider: "meta_ads", displayName: "Meta Ads (Facebook & Instagram)", category: "Digital Advertising", hint: "Facebook & Instagram lead forms" },
  { provider: "google_ads", displayName: "Google Ads Lead Forms", category: "Digital Advertising", hint: "Search & display lead forms" },
  { provider: "youtube_ads", displayName: "YouTube Lead Campaigns", category: "Digital Advertising", hint: "Video lead campaigns" },
  { provider: "linkedin_ads", displayName: "LinkedIn Lead Gen Forms", category: "Digital Advertising", hint: "B2B campaign manager" },
  { provider: "whatsapp_ads", displayName: "WhatsApp Click-to-Chat Ads", category: "Digital Advertising", hint: "Click-to-chat campaigns" },
  // CRM & Marketing
  { provider: "hubspot", displayName: "HubSpot", category: "CRM & Marketing", hint: "Sync contacts & forms" },
  { provider: "zoho", displayName: "Zoho CRM", category: "CRM & Marketing", hint: "Sync leads from Zoho" },
  { provider: "salesforce", displayName: "Salesforce", category: "CRM & Marketing", hint: "Sync leads from Salesforce" },
  { provider: "mailchimp", displayName: "Mailchimp", category: "CRM & Marketing", hint: "Marketing audiences" },
  { provider: "webhook", displayName: "Webhook / API", category: "CRM & Marketing", hint: "Generic inbound webhook" },
  // Communication
  { provider: "whatsapp_api", displayName: "WhatsApp Business API", category: "Communication", hint: "Inbound WhatsApp enquiries" },
  { provider: "telegram", displayName: "Telegram", category: "Communication", hint: "Bot-captured enquiries" },
  { provider: "gmail", displayName: "Gmail", category: "Communication", hint: "Parse enquiry emails" },
  { provider: "outlook", displayName: "Outlook Email", category: "Communication", hint: "Parse enquiry emails" },
  // Website & Landing Pages
  { provider: "website_form", displayName: "Staredge Website Forms", category: "Website & Landing Pages", hint: "Built-in site forms" },
  { provider: "custom_form", displayName: "Custom Website Forms", category: "Website & Landing Pages", hint: "Embed capture widget" },
  { provider: "landing_page", displayName: "Landing Page Integrations", category: "Website & Landing Pages", hint: "Campaign landing pages" },
  // Marketplace & Other
  { provider: "indiamart", displayName: "IndiaMART", category: "Marketplace & Other", hint: "Marketplace enquiries" },
  { provider: "tradeindia", displayName: "TradeIndia", category: "Marketplace & Other", hint: "Marketplace enquiries" },
  { provider: "justdial", displayName: "JustDial", category: "Marketplace & Other", hint: "Marketplace enquiries" },
  { provider: "referral_partner", displayName: "Referral Partners", category: "Marketplace & Other", hint: "Partner referrals" },
  { provider: "dealer_network", displayName: "Dealer Networks", category: "Marketplace & Other", hint: "Dealer submissions" },
  { provider: "exhibition", displayName: "Exhibition / Event", category: "Marketplace & Other", hint: "Event registrations" },
  { provider: "csv", displayName: "Manual Import (CSV/Excel)", category: "Marketplace & Other", hint: "Bulk upload" },
];

export const INTEGRATION_CATEGORIES: IntegrationCategory[] = [
  "Digital Advertising",
  "CRM & Marketing",
  "Communication",
  "Website & Landing Pages",
  "Marketplace & Other",
];

export interface Integration {
  _id: string;
  ownerId: string;
  provider: string;
  category: IntegrationCategory;
  displayName: string;
  status: "connected" | "disconnected";
  config: Record<string, unknown>;
  webhookToken: string;
  autoNotify: boolean;
  leadCount: number;
  lastLeadAt: string | null;
  connectedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformStat {
  platform: string;
  leads: number;
  conversions: number;
  conversionRate: number;
  costPerLead: number;
  revenue: number;
  roi: number;
}
export interface CampaignStat extends Omit<PlatformStat, "platform"> {
  campaign: string;
}
export interface IntegrationAnalytics {
  byPlatform: PlatformStat[];
  byCampaign: CampaignStat[];
}

export function ingestUrl(token: string): string {
  return `${INGEST_BASE}/${token}`;
}

async function request<T>(path: string, options: RequestInit = {}, _retried = false): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...authHeaders(), ...(options.headers || {}) },
    credentials: "include",
    cache: "no-store",
  });
  if (res.status === 401 && !_retried) {
    const refreshed = await tryRefreshToken();
    if (refreshed) return request<T>(path, options, true);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const err = new Error(json.message || `Request failed (${res.status})`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return json as T;
}

export function listIntegrations() {
  return request<{ success: boolean; data: Integration[] }>("/integrations").then((r) => r.data);
}

export function getIntegrationAnalytics() {
  return request<{ success: boolean; data: IntegrationAnalytics }>("/integrations/analytics").then((r) => r.data);
}

export function connectIntegration(p: ProviderDef, config: Record<string, unknown> = {}) {
  return request<{ success: boolean; data: Integration }>("/integrations/connect", {
    method: "POST",
    body: JSON.stringify({
      provider: p.provider,
      category: p.category,
      displayName: p.displayName,
      config,
    }),
  }).then((r) => r.data);
}

export function disconnectIntegration(id: string) {
  return request<{ success: boolean; data: Integration }>(`/integrations/${id}/disconnect`, {
    method: "POST",
  }).then((r) => r.data);
}

export function regenerateToken(id: string) {
  return request<{ success: boolean; data: Integration }>(`/integrations/${id}/regenerate-token`, {
    method: "POST",
  }).then((r) => r.data);
}

export function simulateLead(id: string) {
  return request<{ success: boolean; data: { duplicate: boolean; lead: { _id: string } } }>(
    `/integrations/${id}/simulate`,
    { method: "POST", body: JSON.stringify({}) }
  ).then((r) => r.data);
}
