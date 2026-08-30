// BestCarRental AI backend — a small but real backend service:
//   1. Proxies chat requests to OpenRouter (keeps the API key server-side)
//   2. Persists qualified leads to a real database (lowdb / JSON file)
//   3. Runs a webhook automation engine: any lead saved is dispatched to every
//      registered webhook, with delivery attempts logged for auditing.
//
// Run with:  npm run server (from the project root) — reads server/.env
// Everything here uses only free services (OpenRouter's free models, no paid infra).

import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import { nanoid } from "nanoid";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  loadDashboardData,
  computeSummary,
  computeTransactions,
  computeSalesAnalytics,
  computeEmployeeAttendance,
  createOrderRecord,
  appendLiveOrder,
} from "./dashboard.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load the single .env at the project root (not server/.env) — one file for
// both the frontend (Vite auto-loads root .env, exposing only VITE_-prefixed
// keys to the browser bundle) and the backend (everything else, read here).
dotenv.config({ path: path.join(__dirname, "..", ".env") });

/* ---------------------------------- Database ---------------------------------- */

const dbFile = path.join(__dirname, "data", "db.json");
const adapter = new JSONFile(dbFile);
const db = new Low(adapter, { leads: [], webhooks: [], deliveries: [] });

await db.read();
db.data ||= { leads: [], webhooks: [], deliveries: [] };
await db.write();

/* ---------------------------------- App setup ---------------------------------- */

const app = express();
app.use(express.json({ limit: "1mb" }));

// Supports exact origins ("https://myapp.vercel.app") and simple wildcard
// patterns ("https://*.vercel.app") so Vercel's per-branch preview URLs —
// which change on every deploy — don't need to be added one by one.
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173").split(",").map((o) => o.trim());
const originMatchers = allowedOrigins.map((pattern) => {
  if (!pattern.includes("*")) return pattern;
  const regex = new RegExp("^" + pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
  return regex;
});
app.use(
  cors({
    origin(origin, callback) {
      // No Origin header (curl, server-to-server, same-origin) — allow.
      if (!origin) return callback(null, true);
      const ok = originMatchers.some((m) => (m instanceof RegExp ? m.test(origin) : m === origin));
      callback(null, ok);
    },
  })
);

const PORT = process.env.PORT || 8787;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";

/* ---------------------------------- Rental inventory ---------------------------------- */
const rentalInventoryFile = path.join(__dirname, "data", "rentalInventory.json");
const rentalInventory = JSON.parse(fs.readFileSync(rentalInventoryFile, "utf8"));
const rentalCars = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "carCatalog.json"), "utf8"));

function validDateTime(value) {
  return typeof value === "string" && !Number.isNaN(new Date(value).getTime());
}

function isOverlapping(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart).getTime() < new Date(bEnd).getTime() && new Date(aEnd).getTime() > new Date(bStart).getTime();
}

function findLocation(city, region) {
  return rentalInventory.some((row) => row.city === city && row.region === region);
}

function findAvailableCars(city, region, pickupAt, dropoffAt) {
  return rentalInventory
    .filter((row) => row.city === city && row.region === region && row.available !== false)
    .filter((row) => !row.bookings.some((booking) => isOverlapping(pickupAt, dropoffAt, booking.pickupAt, booking.dropoffAt)))
    .map((row) => row.carName)
    .filter((name, index, list) => list.indexOf(name) === index);
}

function rentalSearchResult({ pickupCity, pickupRegion, dropoffCity, dropoffRegion, pickupAt, dropoffAt }) {
  if (!pickupCity || !pickupRegion || !dropoffCity || !dropoffRegion) throw new Error("Both pickup and drop-off city and region are required");
  if (pickupCity !== dropoffCity) throw new Error("Pick-up and drop-off must be in the same city; choose another region in that city for drop-off");
  if (!findLocation(pickupCity, pickupRegion)) throw new Error("Pickup region does not belong to the selected city");
  if (!findLocation(dropoffCity, dropoffRegion)) throw new Error("Drop-off region does not belong to the selected city");
  if (!validDateTime(pickupAt) || !validDateTime(dropoffAt)) throw new Error("Valid pickup and drop-off date/time are required");
  if (new Date(dropoffAt).getTime() <= new Date(pickupAt).getTime()) throw new Error("Drop-off must be after pickup");

  const availableCars = findAvailableCars(pickupCity, pickupRegion, pickupAt, dropoffAt);
  return { pickup: { city: pickupCity, region: pickupRegion }, dropoff: { city: dropoffCity, region: dropoffRegion }, pickupAt, dropoffAt, availableCars, total: availableCars.length };
}

app.get("/api/rentals/locations", (_req, res) => {
  const locations = {};
  for (const row of rentalInventory) {
    locations[row.city] ||= [];
    if (!locations[row.city].includes(row.region)) locations[row.city].push(row.region);
  }
  res.json({ locations });
});

app.get("/api/rentals/search", (req, res) => {
  try {
    res.json(rentalSearchResult(req.query));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post("/api/rentals/bookings", (req, res) => {
  try {
    const { carName, pickupCity, pickupRegion, dropoffCity, dropoffRegion, pickupAt, dropoffAt } = req.body || {};
    const result = rentalSearchResult({ pickupCity, pickupRegion, dropoffCity, dropoffRegion, pickupAt, dropoffAt });
    if (!result.availableCars.includes(carName)) return res.status(409).json({ error: `${carName} is no longer available for that pickup region and time` });

    const unit = rentalInventory.find((row) => row.city === pickupCity && row.region === pickupRegion && row.carName === carName && row.available !== false && !row.bookings.some((b) => isOverlapping(pickupAt, dropoffAt, b.pickupAt, b.dropoffAt)));
    if (!unit) return res.status(409).json({ error: `${carName} is no longer available for that pickup region and time` });
    unit.bookings.push({ bookingId: nanoid(10), pickupAt, dropoffAt, dropoffCity, dropoffRegion });
    fs.writeFileSync(rentalInventoryFile, JSON.stringify(rentalInventory, null, 2) + "\n");
    res.status(201).json({ bookingId: unit.bookings.at(-1).bookingId, carName, pickup: { city: pickupCity, region: pickupRegion }, dropoff: { city: dropoffCity, region: dropoffRegion }, pickupAt, dropoffAt });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});


/* ---------------------------------- Dashboard analytics ---------------------------------- */
// Loaded once at startup from server/data/dashboard-seed.json (+ carCatalog.json).
// Restart the server after replacing the seed file to pick up new data.

const dashboardData = loadDashboardData(__dirname);
console.log(
  `Dashboard seed loaded: ${dashboardData.orders?.length ?? 0} orders, ${dashboardData.expenses?.length ?? 0} expenses, ` +
    `${dashboardData.attendance?.length ?? 0} attendance records, ${dashboardData.inventory?.length ?? 0} inventory rows.`
);

app.get("/api/dashboard/summary", (req, res) => {
  const { from, to } = req.query;
  res.json(computeSummary(dashboardData, from, to));
});

app.get("/api/dashboard/transactions", (req, res) => {
  const { search, status, from, to, limit } = req.query;
  const transactions = computeTransactions(dashboardData, {
    search,
    status,
    from,
    to,
    limit: limit ? Number(limit) : undefined,
  });
  res.json({ transactions });
});

app.get("/api/dashboard/sales-analytics", (req, res) => {
  const { year } = req.query;
  res.json(computeSalesAnalytics(dashboardData, year));
});

app.get("/api/dashboard/employee-attendance", (_req, res) => {
  res.json({ attendance: computeEmployeeAttendance(dashboardData) });
});

/** Real-time push: the dashboard keeps one of these connections open and
 * refetches its data the instant a booking event arrives, instead of polling. */
const sseClients = new Set();

app.get("/api/dashboard/stream", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write(":connected\n\n");
  sseClients.add(res);
  const keepAlive = setInterval(() => res.write(":ping\n\n"), 25000);
  req.on("close", () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

function broadcastDashboardEvent(type, payload) {
  const message = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) client.write(message);
}

/** Called whenever a customer completes a booking on the rental site — this is
 * what makes new rentals show up on the dashboard immediately, in every widget
 * (stats, best sellers, transactions, the sales chart, country breakdown), for
 * whichever year/date-range/search the dashboard currently has selected. */
app.post("/api/dashboard/orders", (req, res) => {
  const { carName, pricePerDay, days, payment, country, status, quantity } = req.body || {};
  if (!carName) return res.status(400).json({ error: "carName is required" });

  const order = createOrderRecord({ carName, pricePerDay, days, payment, country, status, quantity });
  dashboardData.orders.unshift(order);
  appendLiveOrder(__dirname, order);

  broadcastDashboardEvent("order.created", order);
  res.status(201).json({ order });
});

/* ---------------------------------- Health ---------------------------------- */

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    hasOpenRouterKey: Boolean(OPENROUTER_API_KEY),
    model: OPENROUTER_MODEL,
    leadCount: db.data.leads.length,
    webhookCount: db.data.webhooks.length,
    dashboard: {
      orders: dashboardData.orders?.length ?? 0,
      expenses: dashboardData.expenses?.length ?? 0,
      attendance: dashboardData.attendance?.length ?? 0,
      inventory: dashboardData.inventory?.length ?? 0,
    },
  });
});

/* ---------------------------------- Chat proxy ---------------------------------- */

app.post("/api/chat", async (req, res) => {
  const { messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages array is required" });
  }
  if (!OPENROUTER_API_KEY) {
    return res.status(503).json({ error: "Server has no OPENROUTER_API_KEY configured" });
  }

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "HTTP-Referer": "https://bestcarrental.app",
        "X-Title": "BestCarRental Assistant",
      },
      body: JSON.stringify({ model: OPENROUTER_MODEL, messages, temperature: 0.6, max_tokens: 500 }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return res.status(response.status).json({ error: `OpenRouter error: ${text.slice(0, 200)}` });
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (!reply) return res.status(502).json({ error: "Empty response from model" });
    res.json({ reply, model: OPENROUTER_MODEL });
  } catch (err) {
    res.status(500).json({ error: `Chat proxy failed: ${err instanceof Error ? err.message : String(err)}` });
  }
});

/* ---------------------------------- Leads ---------------------------------- */

app.get("/api/leads", async (_req, res) => {
  await db.read();
  res.json({ leads: db.data.leads });
});

app.post("/api/leads", async (req, res) => {
  const lead = req.body || {};
  await db.read();

  const record = {
    id: nanoid(10),
    name: lead.name || null,
    email: lead.email || null,
    phone: lead.phone || null,
    budgetPerDay: lead.budgetPerDay || null,
    passengers: lead.passengers || null,
    tripType: lead.tripType || null,
    carModel: lead.carModel || null,
    pickupCity: lead.pickupCity || null,
    pickupRegion: lead.pickupRegion || null,
    dropoffCity: lead.dropoffCity || null,
    dropoffRegion: lead.dropoffRegion || null,
    pickupDate: lead.pickupDate || null,
    pickupTime: lead.pickupTime || null,
    dropoffDate: lead.dropoffDate || null,
    dropoffTime: lead.dropoffTime || null,
    interestedCarId: lead.interestedCarId || null,
    source: lead.source || "ai-assistant",
    createdAt: new Date().toISOString(),
  };

  db.data.leads.unshift(record);
  await db.write();

  // Fire-and-log webhook automation for every registered endpoint.
  await dispatchLeadToWebhooks(record);

  res.status(201).json({ lead: record });
});

/* ---------------------------------- Webhooks (automation) ---------------------------------- */

app.get("/api/webhooks", async (_req, res) => {
  await db.read();
  res.json({ webhooks: db.data.webhooks });
});

app.post("/api/webhooks", async (req, res) => {
  const { url, label } = req.body || {};
  if (!url || !/^https?:\/\//i.test(url)) {
    return res.status(400).json({ error: "A valid http(s) url is required" });
  }
  await db.read();
  const webhook = { id: nanoid(8), url, label: label || url, createdAt: new Date().toISOString(), active: true };
  db.data.webhooks.push(webhook);
  await db.write();
  res.status(201).json({ webhook });
});

app.delete("/api/webhooks/:id", async (req, res) => {
  await db.read();
  db.data.webhooks = db.data.webhooks.filter((w) => w.id !== req.params.id);
  await db.write();
  res.status(204).end();
});

app.post("/api/webhooks/:id/test", async (req, res) => {
  await db.read();
  const webhook = db.data.webhooks.find((w) => w.id === req.params.id);
  if (!webhook) return res.status(404).json({ error: "Webhook not found" });

  const delivery = await deliverWebhook(webhook, {
    event: "webhook.test",
    sentAt: new Date().toISOString(),
    sample: {
      name: "Test Lead",
      email: "test@example.com",
      tripType: "Weekend getaway",
      carModel: "Tesla Model 3",
      pickupCity: "Dhaka",
      pickupRegion: "Gulshan",
      pickupDate: "2026-09-10",
      pickupTime: "10:00",
    },
  });
  res.json({ delivery });
});

app.get("/api/deliveries", async (_req, res) => {
  await db.read();
  res.json({ deliveries: db.data.deliveries.slice(0, 100) });
});

/* ---------------------------------- Automation engine ---------------------------------- */

async function dispatchLeadToWebhooks(lead) {
  await db.read();
  const active = db.data.webhooks.filter((w) => w.active !== false);
  for (const webhook of active) {
    await deliverWebhook(webhook, { event: "lead.qualified", sentAt: new Date().toISOString(), lead });
  }
}

async function deliverWebhook(webhook, payload) {
  const attemptedAt = new Date().toISOString();
  let status = "failed";
  let statusCode = null;
  let errorMessage = null;

  try {
    const response = await fetch(webhook.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "BestCarRental AI Assistant", ...payload }),
    });
    statusCode = response.status;
    status = response.ok ? "delivered" : "failed";
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : String(err);
  }

  const deliveryRecord = {
    id: nanoid(10),
    webhookId: webhook.id,
    webhookUrl: webhook.url,
    event: payload.event,
    status,
    statusCode,
    errorMessage,
    attemptedAt,
  };

  await db.read();
  db.data.deliveries.unshift(deliveryRecord);
  db.data.deliveries = db.data.deliveries.slice(0, 200);
  await db.write();

  return deliveryRecord;
}

/* ---------------------------------- Start ---------------------------------- */

// Optional: serve the built frontend (pnpm build → dist/) from this same
// process, so the whole app deploys as one service with no CORS to configure.
// If dist/ doesn't exist (e.g. running only the API in dev), this is skipped
// and the frontend is expected to be served separately (e.g. `pnpm dev`).
const distDir = path.join(__dirname, "..", "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  // SPA fallback: any non-API GET request resolves to index.html so client-side
  // routes (react-router's "/" and "/rental") work on a hard refresh or direct link.
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
  console.log("Serving built frontend from dist/ — the app is available at this same URL/port.");
}

app.listen(PORT, () => {
  console.log(`BestCarRental AI backend listening on http://localhost:${PORT}`);
  console.log(OPENROUTER_API_KEY ? "OpenRouter key detected — live AI chat enabled." : "No OPENROUTER_API_KEY set — /api/chat will return 503 until one is added.");
});
