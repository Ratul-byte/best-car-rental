// Client for the real backend service in /server (Express + JSON-file DB + webhook
// automation engine). All calls are best-effort: if the backend isn't running, callers
// should catch and fall back to the client-only logic in openrouterClient.ts / leadStore.ts.

import type { ChatMessage } from "./openrouterClient";
import type { Lead } from "./assistantEngine";

const RAW_BASE = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_BACKEND_URL;
// Explicit VITE_BACKEND_URL always wins (e.g. when the API is hosted on a
// different domain than the frontend). Otherwise: in dev, default to the
// local backend on :8787; in a production build, default to "" (same origin)
// since the recommended deploy serves the API and the static site from one
// process — an empty base means fetches resolve relative to wherever the
// site itself is hosted, instead of silently pointing at localhost.
const RAW_DEV = (import.meta as ImportMeta & { env?: Record<string, boolean | undefined> }).env?.DEV;
export const BACKEND_URL = RAW_BASE ?? (RAW_DEV ? "http://localhost:8787" : "");

export interface HealthStatus {
  ok: boolean;
  hasOpenRouterKey: boolean;
  model: string;
  leadCount: number;
  webhookCount: number;
}

export interface WebhookRecord {
  id: string;
  url: string;
  label: string;
  createdAt: string;
  active: boolean;
}

export interface DeliveryRecord {
  id: string;
  webhookId: string;
  webhookUrl: string;
  event: string;
  status: "delivered" | "failed";
  statusCode: number | null;
  errorMessage: string | null;
  attemptedAt: string;
}

export interface BackendLead extends Lead {
  id: string;
  source: string;
  createdAt: string;
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 5000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `Request failed (${res.status})`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function checkBackendHealth(): Promise<HealthStatus | null> {
  try {
    return await request<HealthStatus>("/api/health", undefined, 2500);
  } catch {
    return null;
  }
}

export async function chatViaBackend(messages: ChatMessage[]): Promise<string> {
  const data = await request<{ reply: string }>("/api/chat", {
    method: "POST",
    body: JSON.stringify({ messages }),
  });
  return data.reply;
}

export async function saveLeadViaBackend(lead: Lead): Promise<BackendLead> {
  const data = await request<{ lead: BackendLead }>("/api/leads", {
    method: "POST",
    body: JSON.stringify(lead),
  });
  return data.lead;
}

export async function listLeadsViaBackend(): Promise<BackendLead[]> {
  const data = await request<{ leads: BackendLead[] }>("/api/leads");
  return data.leads;
}

export async function listWebhooksViaBackend(): Promise<WebhookRecord[]> {
  const data = await request<{ webhooks: WebhookRecord[] }>("/api/webhooks");
  return data.webhooks;
}

export async function registerWebhookViaBackend(url: string, label?: string): Promise<WebhookRecord> {
  const data = await request<{ webhook: WebhookRecord }>("/api/webhooks", {
    method: "POST",
    body: JSON.stringify({ url, label }),
  });
  return data.webhook;
}

export async function deleteWebhookViaBackend(id: string): Promise<void> {
  await request<void>(`/api/webhooks/${id}`, { method: "DELETE" });
}

export async function testWebhookViaBackend(id: string): Promise<DeliveryRecord> {
  const data = await request<{ delivery: DeliveryRecord }>(`/api/webhooks/${id}/test`, { method: "POST" });
  return data.delivery;
}

export async function listDeliveriesViaBackend(): Promise<DeliveryRecord[]> {
  const data = await request<{ deliveries: DeliveryRecord[] }>("/api/deliveries");
  return data.deliveries;
}
