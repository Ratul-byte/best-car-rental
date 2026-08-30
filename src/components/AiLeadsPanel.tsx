import { useEffect, useState } from "react";
import {
  checkBackendHealth,
  deleteWebhookViaBackend,
  listDeliveriesViaBackend,
  listLeadsViaBackend,
  listWebhooksViaBackend,
  registerWebhookViaBackend,
  testWebhookViaBackend,
  type BackendLead,
  type DeliveryRecord,
  type HealthStatus,
  type WebhookRecord,
} from "../lib/ai/backendClient";
import { getLeads } from "../lib/ai/leadStore";
import type { Lead } from "../lib/ai/assistantEngine";

function fmt(dateStr?: string) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleString();
}

function fmtLocation(city?: string, region?: string) {
  if (!city) return "—";
  return region ? `${region}, ${city}` : city;
}

function fmtWhen(date?: string, time?: string) {
  if (!date) return "—";
  return time ? `${date} ${time}` : date;
}

/**
 * AI Leads & Automation — embedded as a section inside the Admin Dashboard
 * (see sidebarMenu's "Automation" group in dashboardData.ts), not a standalone
 * route. Shows leads captured by the AI assistant and the webhook automation
 * engine that dispatches them. Works with or without the /server backend
 * running (falls back to browser-only lead storage when it's offline).
 */
export default function AiLeadsPanel() {
  const [health, setHealth] = useState<HealthStatus | null | "checking">("checking");
  const [leads, setLeads] = useState<(BackendLead | Lead)[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookRecord[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [newWebhookUrl, setNewWebhookUrl] = useState("");
  const [newWebhookLabel, setNewWebhookLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = async () => {
    const status = await checkBackendHealth();
    setHealth(status);
    if (status) {
      const [l, w, d] = await Promise.all([listLeadsViaBackend(), listWebhooksViaBackend(), listDeliveriesViaBackend()]);
      setLeads(l);
      setWebhooks(w);
      setDeliveries(d);
    } else {
      setLeads(getLeads());
      setWebhooks([]);
      setDeliveries([]);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleAddWebhook = async () => {
    if (!newWebhookUrl.trim()) return;
    setBusy(true);
    setError("");
    try {
      await registerWebhookViaBackend(newWebhookUrl.trim(), newWebhookLabel.trim() || undefined);
      setNewWebhookUrl("");
      setNewWebhookLabel("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register webhook");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteWebhookViaBackend(id);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async (id: string) => {
    setBusy(true);
    try {
      await testWebhookViaBackend(id);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const backendConnected = health && health !== "checking";

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#212b36] font-['Nunito']">AI Leads &amp; Automation</h1>
          <p className="text-[#5B6670] text-sm mt-1">
            Leads captured by the AI assistant, and the webhook automation engine that dispatches them.
          </p>
        </div>
        <button
          onClick={refresh}
          className="self-start bg-white border border-[#e6eaed] text-[#212b36] text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#fbfbfb] transition-colors"
        >
          Refresh
        </button>
      </div>

      {/* Backend status */}
      <div
        className={`rounded-xl p-4 sm:p-5 flex items-start gap-3 ${
          backendConnected ? "bg-[#28c76f]/10 border border-[#28c76f]/20" : "bg-[#FBBC05]/10 border border-[#FBBC05]/25"
        }`}
      >
        <span className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${backendConnected ? "bg-[#28c76f]" : "bg-[#FBBC05]"}`} />
        <div>
          <p className="font-bold text-sm text-[#212b36]">
            {health === "checking" ? "Checking backend service…" : backendConnected ? "Backend service connected" : "Backend service not running"}
          </p>
          <p className="text-xs text-[#5B6670] mt-1 leading-relaxed">
            {backendConnected
              ? `Express API + JSON database at reachable host. Model: ${(health as HealthStatus).model}. OpenRouter key ${
                  (health as HealthStatus).hasOpenRouterKey ? "configured server-side." : "not set — chat proxy will fall back."
                }`
              : "Showing browser-only leads. Start the API from the project root with: npm run server — then refresh this section to see the database and webhook automation engine."}
          </p>
        </div>
      </div>

      {/* Leads table */}
      <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4 sm:p-5">
        <h2 className="font-bold text-[#212b36] mb-4 font-['Nunito']">Captured Leads ({leads.length})</h2>
        <p className="text-xs text-[#90A3BF] mb-3">
          Every valuable input Ava collects during a chat — contact details, the car the visitor is interested in,
          and their full pick-up/drop-off itinerary — shows up here as soon as it's captured.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[980px]">
            <thead>
              <tr className="border-b border-[#f5f5f5] text-left text-[#5B6670] text-xs">
                <th className="py-2 font-semibold">Name</th>
                <th className="py-2 font-semibold">Email</th>
                <th className="py-2 font-semibold">Phone</th>
                <th className="py-2 font-semibold">Car Model</th>
                <th className="py-2 font-semibold">Pick-up</th>
                <th className="py-2 font-semibold">Pick-up Date/Time</th>
                <th className="py-2 font-semibold">Drop-off</th>
                <th className="py-2 font-semibold">Drop-off Date/Time</th>
                <th className="py-2 font-semibold">Trip Type</th>
                <th className="py-2 font-semibold">Budget/day</th>
                <th className="py-2 font-semibold">Passengers</th>
                <th className="py-2 font-semibold text-right">Captured</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l, i) => (
                <tr key={("id" in l && l.id) || i} className="border-b border-[#f9f9f9]">
                  <td className="py-2.5 text-[#212b36] font-medium">{l.name || "—"}</td>
                  <td className="py-2.5 text-[#212b36]">{l.email || "—"}</td>
                  <td className="py-2.5 text-[#212b36]">{l.phone || "—"}</td>
                  <td className="py-2.5 text-[#212b36]">{l.carModel || "—"}</td>
                  <td className="py-2.5 text-[#212b36]">{fmtLocation(l.pickupCity, l.pickupRegion)}</td>
                  <td className="py-2.5 text-[#212b36]">{fmtWhen(l.pickupDate, l.pickupTime)}</td>
                  <td className="py-2.5 text-[#212b36]">{fmtLocation(l.dropoffCity, l.dropoffRegion)}</td>
                  <td className="py-2.5 text-[#212b36]">{fmtWhen(l.dropoffDate, l.dropoffTime)}</td>
                  <td className="py-2.5 text-[#212b36]">{l.tripType || "—"}</td>
                  <td className="py-2.5 text-[#212b36]">{l.budgetPerDay ? `$${l.budgetPerDay}` : "—"}</td>
                  <td className="py-2.5 text-[#212b36]">{l.passengers ?? "—"}</td>
                  <td className="py-2.5 text-right text-[#90A3BF] text-xs">
                    {fmt(("createdAt" in l && l.createdAt) || l.capturedAt)}
                  </td>
                </tr>
              ))}
              {leads.length === 0 && (
                <tr>
                  <td colSpan={12} className="text-center text-[#90A3BF] py-10">
                    No leads yet — chat with the AI assistant on the rental site to generate one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Webhook automation */}
      <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4 sm:p-5">
        <h2 className="font-bold text-[#212b36] mb-1 font-['Nunito']">Webhook Automation</h2>
        <p className="text-xs text-[#90A3BF] mb-4">
          Every qualified lead is automatically POSTed to each active webhook below. {backendConnected ? "" : "Requires the backend service."}
        </p>

        {backendConnected && (
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <input
              value={newWebhookLabel}
              onChange={(e) => setNewWebhookLabel(e.target.value)}
              placeholder="Label (optional)"
              className="px-3 py-2 text-sm border border-[#e6eaed] rounded-lg outline-none focus:border-[#FF9F43] sm:w-40"
            />
            <input
              value={newWebhookUrl}
              onChange={(e) => setNewWebhookUrl(e.target.value)}
              placeholder="https://hooks.zapier.com/..."
              className="flex-1 px-3 py-2 text-sm border border-[#e6eaed] rounded-lg outline-none focus:border-[#FF9F43]"
            />
            <button
              onClick={handleAddWebhook}
              disabled={busy || !newWebhookUrl.trim()}
              className="bg-[#FF9F43] text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#f38f28] disabled:opacity-50 transition-colors shrink-0"
            >
              Add Webhook
            </button>
          </div>
        )}
        {error && <p className="text-xs text-red-500 mb-3">{error}</p>}

        <div className="flex flex-col gap-2">
          {webhooks.map((w) => (
            <div key={w.id} className="flex items-center justify-between gap-3 border border-[#f0f1f4] rounded-xl p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#212b36] truncate">{w.label}</p>
                <p className="text-xs text-[#90A3BF] truncate">{w.url}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => handleTest(w.id)}
                  disabled={busy}
                  className="text-xs font-semibold text-[#092c4c] border border-[#092c4c]/30 px-3 py-1.5 rounded-lg hover:bg-[#092c4c]/5 transition-colors"
                >
                  Send test
                </button>
                <button
                  onClick={() => handleDelete(w.id)}
                  disabled={busy}
                  className="text-xs font-semibold text-red-500 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          {backendConnected && webhooks.length === 0 && (
            <p className="text-sm text-[#90A3BF] py-4 text-center">
              No webhooks registered yet. Add a free Zapier, Make, or Pipedream catch-hook URL above to automate lead
              follow-ups.
            </p>
          )}
        </div>
      </div>

      {/* Delivery log */}
      {backendConnected && (
        <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4 sm:p-5">
          <h2 className="font-bold text-[#212b36] mb-4 font-['Nunito']">Delivery Log</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[520px]">
              <thead>
                <tr className="border-b border-[#f5f5f5] text-left text-[#5B6670] text-xs">
                  <th className="py-2 font-semibold">Event</th>
                  <th className="py-2 font-semibold">Webhook</th>
                  <th className="py-2 font-semibold">Status</th>
                  <th className="py-2 font-semibold text-right">Attempted</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.id} className="border-b border-[#f9f9f9]">
                    <td className="py-2.5 text-[#212b36]">{d.event}</td>
                    <td className="py-2.5 text-[#212b36] truncate max-w-[220px]">{d.webhookUrl}</td>
                    <td className="py-2.5">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          d.status === "delivered" ? "bg-[#28c76f]/10 text-[#28c76f]" : "bg-red-100 text-red-500"
                        }`}
                      >
                        {d.status}
                        {d.statusCode ? ` (${d.statusCode})` : ""}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-[#90A3BF] text-xs">{fmt(d.attemptedAt)}</td>
                  </tr>
                ))}
                {deliveries.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-[#90A3BF] py-10">
                      No delivery attempts yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
