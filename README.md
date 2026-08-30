# Best Car Rental

A car rental platform with an AI booking assistant ("Ava"), a live availability
search, an admin dashboard, and a lead-capture backend with webhook
automation.

- **Frontend**: React 19 + Vite + Tailwind (`/src`)
- **Backend**: Express + lowdb (JSON-file DB) (`/server`)
- **AI**: OpenRouter chat completions, proxied through the backend so the API
  key never reaches the browser

## Features

### AI booking assistant ("Ava")
- Chat widget (`src/components/AIAssistant.tsx`) that recommends cars from the
  live catalog based on budget, passenger count, trip type, and free-text
  keywords (`recommendCars()` in `assistantEngine.ts`).
- Understands natural conversation rather than a fixed form: it extracts
  structured details (name, email, phone, budget, passengers, trip type, car
  of interest) out of whatever the visitor types, in any order, over multiple
  turns (`extractLeadFragments()`).
- Runs a guided multi-turn flow for **live availability search**: city →
  pickup/drop-off region → pickup/drop-off date → pickup/drop-off time, then
  calls the real availability endpoint and reports actual available cars for
  that window (not a guess).
- Falls back to a scripted, template-based reply mode automatically if no LLM
  call succeeds (missing API key, backend down, or an OpenRouter error) — the
  app keeps working, just without free-form AI replies (`offlineAssistantReply()`).
- Three-tier reply strategy per message: (1) try the backend `/api/chat`
  proxy, (2) if that fails, try a client-side OpenRouter key if one is
  configured, (3) if both fail, use the offline fallback.

### Lead capture + qualification
- Every chat turn is scanned for new lead details and merged into a running
  draft for that visitor's session.
- A lead is considered **qualified** once it has an email plus at least one
  of: budget, trip type, passenger count, pickup city, or a car of interest
  (`isQualified()` in `leadStore.ts`).
- Qualified leads are saved two ways depending on what's available:
  - **Backend mode**: POSTed to `/api/leads`, persisted to `server/data/db.json`,
    and visible in the admin "AI Leads" panel.
  - **Offline/no-backend mode**: kept in the browser's `localStorage` (client-only
    lead store) so the demo still functions without a server.

### Webhook automation engine
- Real automation, not a mock: any webhook URL registered via
  `/api/webhooks` (visible/manageable from the AI Leads admin panel) is
  called automatically every time a new lead is saved.
- **How it fires**: `POST /api/leads` → lead is written to the DB →
  `dispatchLeadToWebhooks()` loops over every *active* registered webhook →
  each one receives a `POST` with `{ source, event: "lead.qualified", sentAt, lead }`.
- Every delivery attempt (success or failure) is logged to `db.data.deliveries`
  with status, HTTP status code, and any error message, viewable via
  `GET /api/deliveries` — so you get a full audit trail, not just fire-and-forget.
- A "Send test" button (`POST /api/webhooks/:id/test`) sends a sample lead
  payload to a webhook so you can verify a Zapier/Make/Pipedream/n8n endpoint
  before relying on it live.
- This is how you'd wire real lead notifications: point a webhook at Zapier,
  Make.com, Slack (via an incoming webhook), or your own CRM's inbound API.

### Admin dashboard (`/`)
- Revenue/earnings summary, best-selling vehicles, transaction table with
  search/status/date filtering, sales analytics by year, and employee
  attendance — all computed from `server/data/dashboard-seed.json` plus any
  real bookings made on the site (`server/dashboard.js`).
- Real bookings made through `/rental` are appended to
  `server/data/live-orders.json` and merged with the seed data at read time,
  so the dashboard reflects live activity without touching the seed file.
- Swappable demo data: replace `dashboard-seed.json` with your own dataset in
  the same shape and the dashboard picks it up with no code changes.

### Live rental availability
- A real search flow (`src/lib/rentalClient.ts` + `/api/rentals/*`) against
  configured city/region inventory — returns which specific cars are actually
  free for a given pickup/drop-off window, used both by the manual search UI
  and by Ava when a visitor asks "what's available."

## Routes

| Path      | Page                                    |
| --------- | ---------------------------------------- |
| `/`       | Admin dashboard (sales, attendance, live orders) |
| `/rental` | Public car rental site + Ava chat assistant |

## Project structure

```
src/
  components/AIAssistant.tsx   # Chat widget: message flow, search-draft state
  components/AiLeadsPanel.tsx  # Admin view of captured leads / webhooks
  lib/ai/assistantEngine.ts    # System prompt, recommendation scoring, lead extraction
  lib/ai/openrouterClient.ts   # Direct-from-browser OpenRouter call (dev fallback)
  lib/ai/backendClient.ts      # Calls the Express backend (/api/*)
  lib/ai/leadStore.ts          # Client-only lead store + webhook forwarding (no-backend mode)
  lib/rentalClient.ts          # Availability search client
  pages/                       # Dashboard, CarRental, AiLeads pages
server/
  index.js                     # Express app: chat proxy, leads, webhooks, dashboard data
  dashboard.js                 # Dashboard data aggregation helpers
  data/                        # JSON "database" (db.json, catalog, seed data)
```

## Prerequisites

- Node.js >= 20
- An [OpenRouter](https://openrouter.ai/keys) API key (free tier works)

## Environment variables

Create a single `.env` file at the **project root** (both Vite and the
Express server read from it):

```dotenv
# Server-side only — never exposed to the browser.
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=openai/gpt-oss-120b:free

# Port the Express API listens on locally.
PORT=8787

# Origins allowed to call the API. Comma-separated; supports wildcards
# for Vercel preview URLs, e.g. https://*.vercel.app
CORS_ORIGIN=http://localhost:5173,http://localhost:8443

# Where the frontend should send API calls. In dev this defaults to
# http://localhost:8787 if unset. In production, set this to your
# deployed backend's URL (no trailing slash).
VITE_BACKEND_URL=http://localhost:8787
```

> Only variables prefixed `VITE_` are exposed to the browser bundle — everything
> else stays server-side. Never put `OPENROUTER_API_KEY` behind a `VITE_` prefix.

## Local development

Run the backend and frontend in two terminals:

```bash
npm install

# Terminal 1 — API server (http://localhost:8787)
npm run server

# Terminal 2 — Vite dev server (http://localhost:8443, see vite.config.ts)
npm run dev
```

Visit `http://localhost:8443/rental` for the assistant, or `/` for the
dashboard. If the backend isn't running or has no `OPENROUTER_API_KEY`, the
chat widget automatically falls back to a scripted, offline reply mode — it
still works, but without live AI responses.

## Building for production

```bash
npm run build     # outputs static site to dist/
npm run preview   # serve the build locally to sanity-check it
```

## Deployment (Vercel + Render)

The frontend and backend deploy as two separate services.

### Backend → Render

1. Create a **Web Service** on Render, pointing at this repo (root directory
   left blank — the server reads `../.env` relative to `server/`, i.e. the
   project root).
2. Build command: `npm install`
3. Start command: `npm run start`
4. Environment variables (set in Render's dashboard, not a committed file):
   ```
   OPENROUTER_API_KEY=<your key>
   OPENROUTER_MODEL=openai/gpt-oss-120b:free
   CORS_ORIGIN=https://<your-vercel-domain>,https://*.vercel.app
   ```
   Don't set `PORT` — Render provides its own and the app already reads
   `process.env.PORT`.
5. Note the resulting URL, e.g. `https://best-car-rental-api.onrender.com`.

> Render's free tier has an **ephemeral filesystem**: `server/data/db.json`
> (captured leads) resets on every redeploy/restart. Fine for testing; for
> real lead persistence, use a paid instance with a persistent disk or swap
> in a hosted database.

### Frontend → Vercel

1. Import this repo as a new Vercel project (Vite preset is auto-detected).
2. Build command: `vite build` · Output directory: `dist` (defaults).
3. Environment variable:
   ```
   VITE_BACKEND_URL=https://best-car-rental-api.onrender.com
   ```
   (no trailing slash)
4. Deploy. `vercel.json` already rewrites all non-asset routes to
   `index.html` for client-side routing.

**After changing `VITE_BACKEND_URL` in Vercel's dashboard, you must trigger a
new deployment** — it's baked into the JS bundle at build time, so re-saving
the variable alone has no effect on an already-built deployment.

### Verifying the connection

Open the deployed site's browser dev tools → Network tab, send a chat
message, and confirm the request goes to
`https://<your-render-url>/api/health` and `/api/chat` — not back to the
Vercel domain itself. A request to the Vercel domain means
`VITE_BACKEND_URL` wasn't present at build time (falls back to same-origin).

## Available scripts

| Script            | Purpose                                  |
| ----------------- | ----------------------------------------- |
| `npm run dev`     | Start Vite dev server                     |
| `npm run build`   | Production build to `dist/`               |
| `npm run preview` | Preview the production build locally      |
| `npm run server`  | Start the Express API server              |
| `npm run start`   | Alias for `npm run server` (used by Render) |
| `npm run format`  | Format source with oxfmt                  |

## How the pieces fit together (end-to-end flow)

1. Visitor sends a message in the chat widget on `/rental`.
2. `AIAssistant.tsx` builds the conversation history plus a fresh system
   prompt (`buildSystemPrompt()` — includes the live car catalog, any active
   availability search results, and everything already known about this
   visitor) and tries, in order:
   1. `POST /api/chat` on the backend (keeps your OpenRouter key server-side).
   2. A client-stored OpenRouter key, called directly from the browser.
   3. The offline scripted fallback (`offlineAssistantReply()`), if both above fail.
3. In parallel, every message is scanned for lead details
   (`extractLeadFragments()`) and merged into that session's lead draft.
4. Once the draft is qualified (see "Lead capture + qualification" above),
   it's saved:
   - to the backend via `POST /api/leads` (persists to `db.json`), or
   - to `localStorage` if there's no backend.
5. Saving a lead via the backend triggers the **webhook automation engine**:
   every registered, active webhook receives a `POST` with the lead payload,
   and the attempt (success/failure, status code) is logged for the admin
   panel to display.
6. If the visitor asks about availability, a separate guided flow collects
   city/region/dates/times, calls `/api/rentals/search`, and reports real
   results — Ava is instructed to treat that as authoritative rather than
   guessing.
7. Any booking made through the site is written to `live-orders.json` and
   immediately reflected in the admin dashboard's stats, alongside the seed
   data.

## Notes

- The AI system prompt and recommendation logic live in
  `src/lib/ai/assistantEngine.ts` — `buildSystemPrompt()` defines Ava's
  persona and rules, `recommendCars()` scores catalog vehicles against
  budget/passengers/category.
- `offlineAssistantReply()` in the same file is a regex/template-based
  fallback used only when no LLM call succeeds (no API key, backend down, or
  the OpenRouter request fails) — it does not use the system prompt.
