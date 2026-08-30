import type { Lead } from "./assistantEngine";

// Lightweight "backend" for captured leads: persists to localStorage (acts as the
// database) and optionally forwards each qualified lead to a webhook URL the person
// configures (e.g. a free Zapier / Make.com / Pipedream webhook) — this is the
// automation/integration hook a real backend would expose via an API route.

const LEADS_KEY = "bestcarrental_ai_leads";
const WEBHOOK_KEY = "bestcarrental_lead_webhook_url";
export const LEAD_EVENT = "bestcarrental:new-lead";

export function getLeads(): Lead[] {
  try {
    const raw = localStorage.getItem(LEADS_KEY);
    return raw ? (JSON.parse(raw) as Lead[]) : [];
  } catch {
    return [];
  }
}

export function saveLead(lead: Lead) {
  try {
    const existing = getLeads();
    existing.unshift(lead);
    localStorage.setItem(LEADS_KEY, JSON.stringify(existing.slice(0, 50)));
    window.dispatchEvent(new CustomEvent(LEAD_EVENT, { detail: lead }));
  } catch {
    /* ignore storage errors */
  }
  forwardToWebhook(lead);
}

export function getWebhookUrl(): string {
  try {
    return localStorage.getItem(WEBHOOK_KEY) || "";
  } catch {
    return "";
  }
}

export function setWebhookUrl(url: string) {
  try {
    if (url) localStorage.setItem(WEBHOOK_KEY, url);
    else localStorage.removeItem(WEBHOOK_KEY);
  } catch {
    /* ignore */
  }
}

/** Fire-and-forget POST to a user-configured automation webhook (Zapier/Make/Pipedream/etc). */
function forwardToWebhook(lead: Lead) {
  const url = getWebhookUrl();
  if (!url) return;
  fetch(url, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: "BestCarRental AI Assistant", lead }),
  }).catch(() => {
    /* best-effort automation hook; ignore network failures */
  });
}

/** Merge new fragments into a running lead draft without discarding known fields. */
export function mergeLead(current: Lead, fragment: Partial<Lead>): Lead {
  return {
    ...current,
    ...Object.fromEntries(Object.entries(fragment).filter(([, v]) => v !== undefined && v !== "")),
    capturedAt: current.capturedAt || new Date().toISOString(),
  };
}

export function isQualified(lead: Lead): boolean {
  return Boolean(
    lead.email &&
      (lead.budgetPerDay || lead.tripType || lead.passengers || lead.pickupCity || lead.carModel)
  );
}
