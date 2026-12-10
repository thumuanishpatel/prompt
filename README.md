# AquaBridge Swarm

**Autonomous Emergency Response & Supply Chain Logistics Swarm (PS 02)**

When cyclone-driven flooding cuts off coastal delta clinics, **AquaBridge Swarm** coordinates a hybrid fleet of heavy-duty rigs and medical UAVs:

- Trucks follow a **flood-weighted A\*** route (`km × (1 + 2 × depth/wadingLimit)`) to a **dry perimeter pad**.
- There they hand off to a UAV that enforces **wind-triangle physics** and a **hard 20% battery reserve floor**.
- Cargo is allocated by an exact **0/1 knapsack dynamic programme** maximizing clinical urgency.

A four-agent Gemini swarm narrates each decision. Every route, ETA, battery percentage, and payload allocation is computed by deterministic TypeScript engines—never by the LLM.

## Features

- **Three crisis presets (Godavari Delta operating sector):**
  - `monsoon-surge` (**Delta Surge**): Vainateya Bridge is submerged at `1.3 m`, so truck `RIG-14` detours to Sakhinetipalli Levee and hands off to `AERO-MED-9`.
  - `high-wind-abort` (**Gale-Force Abort**): a `56 km/h` squall breaches the `45 km/h` UAV wind ceiling, so the drone aborts (`WIND_LIMIT`) and the truck fords receding waters directly to Antarvedi Field Clinic.
  - `dual-clinic-triage` (**Twin-Island Triage**): `11.4 kg` of critical medical requests across Antarvedi and Yanam clinics compete for one `5 kg` sortie.
- **Tactical Command Center UI:** Dark Midnight HUD & Daylight Operations themes (`WCAG 2.1 AA`), top 4-card KPI telemetry strip with plan-comparison deltas, interactive sector radar SVG map with concentric range rings, clickable road closures, wind-vector dial, and live mission playback scrubber.
- **Swarm pipeline trace:** Displays each agent's tool, status, execution mode (`gemini | fallback | demo | cached`), latency, and token usage.
- **Mission manifest & export:** Truck and UAV telemetry meters, loaded/deferred cargo tables, and client-side JSON, Markdown, or Print handover export.
- **Runs with or without an API key:** Deterministic Demo Mode works out of the box; Live AI mode uses `GEMINI_API_KEY` on the server.

## Architecture

```mermaid
flowchart LR
  UI["React + Tactical Radar SVG"] -->|POST /api/dispatch| H["Handler: 4KB cap → same-origin → rate limit → Zod → LRU cache"]
  H --> O["Orchestrator"]
  O --> W["Weather Agent<br/>assess_weather"]
  O --> F["Fleet Tracker<br/>plan_fleet"]
  O --> K["Kit Broker<br/>broker_kits"]
  O --> R["Rendezvous Coordinator<br/>coordinate_rendezvous"]
  W & F & K & R --> CORE["shared/core: A* · drone physics · rendezvous · knapsack"]
  O -. live mode, parallel, ≤5 turns .-> GEM["Gemini Flash-Lite → Flash fallback"]
```

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · API: [docs/openapi.yaml](docs/openapi.yaml) · Security: [SECURITY.md](SECURITY.md)

## Verification & Quality Gates

| Check                                                                       | Result                                                                                                    |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                                              | 0 problems                                                                                                |
| `npx tsc --noEmit`                                                          | 0 errors (`strict` + `noUncheckedIndexedAccess`)                                                          |
| `npm run format:check`                                                      | All matched files formatted                                                                               |
| `npm run deadcode` (`knip`)                                                 | 0 unused files/exports                                                                                    |
| `npm run coverage`                                                          | **79/79 tests passed (10 files)** · statements 99.33% · branches 94.28% · functions 99.64% · lines 99.88% |
| Axe accessibility (`tests/ui-a11y.test.tsx` & `tests/ui-features.test.tsx`) | 0 violations (initial, post-dispatch, re-plan, playback, error state)                                     |
| `npm run build`                                                             | JS 268.84 kB (84.39 kB gzip) · CSS 26.95 kB (6.65 kB gzip)                                                |
| `npm audit --audit-level=high`                                              | 0 vulnerabilities                                                                                         |
| `npm run smoke` (local prod server)                                         | 8/8 checks passed                                                                                         |

## Run locally

```bash
npm ci
cp .env.example .env          # optional: add GEMINI_API_KEY for Live AI mode
npm run dev                   # http://localhost:5173 (API served by the same handlers)
npm run check                 # lint + types + format + dead code + coverage
npm run build && PORT=8080 npm start
npm run smoke -- http://127.0.0.1:8080
```

## Deploy

- **Google Cloud Run:** `gcloud run deploy aquabridge-swarm --source . --set-env-vars GEMINI_API_KEY=...` (uses the `Dockerfile` and listens on `$PORT`).
- **Vercel:** import the repository (framework: Vite). Serverless entrypoints are `api/dispatch.ts` and `api/health.ts`. Set `GEMINI_API_KEY` in Project → Environment Variables.

Verify any deployment with `node scripts/smoke.mjs <url>`.

## Project layout

```
shared/   pure domain: Zod schemas, Godavari Delta scenarios, deterministic engines (core/)
server/   handler, security, cache, Gemini agents, Node HTTP adapter, standalone server
api/      Vercel serverless adapters
src/      React UI (Tactical HUD components, hooks, geometry/playback/diff libs)
tests/    Vitest unit, integration, security, and axe accessibility suites
scripts/  live deployment smoke test
```
# prompt
