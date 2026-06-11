# Architecture

> **Note:** Docker/Compose and the nginx reverse proxy have been removed for now —
> services run directly on their own ports for local development (the Vite dev server
> proxies `/api` and `/socket.io` to the backend; see [`DEPLOYMENT.md`](DEPLOYMENT.md)).
> The nginx-fronted topology below remains the intended production layout for when
> containerization is reintroduced.

## 1. Service topology

```
                         ┌──────────────────────────────────────────────┐
                         │                  nginx (reverse proxy)        │
                         │   /            → frontend                     │
                         │   /api         → backend                     │
                         │   /socket.io   → backend (WS upgrade)         │
                         └───────────────┬──────────────────────────────┘
                                         │
         ┌───────────────────────────────┼───────────────────────────────┐
         │                               │                               │
         ▼                               ▼                               ▼
   ┌───────────┐                  ┌──────────────┐                ┌──────────────┐
   │ frontend  │                  │   backend    │  HTTP /predict │  ml-service  │
   │ React/Vite│                  │ Node/Express │ ─────────────► │ FastAPI      │
   └───────────┘                  │  Socket.io   │ ◄───────────── │ XGB/LGBM/Cat │
                                  └───┬──────┬───┘    prediction   │ + SHAP       │
                                      │      │                     └──────────────┘
                            Mongoose  │      │ ioredis / BullMQ
                                      ▼      ▼
                                ┌─────────┐ ┌────────┐
                                │ MongoDB │ │ Redis  │
                                └─────────┘ └────────┘
                                      ▲
                       flows (HTTP/queue)
                                      │
                              ┌───────────────┐
                              │ capture-service│  Scapy / PyShark
                              │ flow generation│
                              └───────────────┘
```

## 2. Data flow (happy path)

1. `capture-service` sniffs packets, assembles flows by 5-tuple, extracts features.
2. Each flow is POSTed to `backend` (`/internal/flows/ingest`) or pushed to a Redis queue.
3. `backend` runs the **Filtering & Policy Engine** (Stage 1, rule-based):
   - allowlist/blocklist, protocol/port rules, rate limits, custom rules, threat-intel.
   - A hard block short-circuits: emit `SecurityEvent` + `Alert`, optionally skip ML.
4. If not short-circuited, `backend` calls `ml-service` `/predict` (Stage 2, ML):
   - ensemble returns `attackType`, per-model + ensemble `confidence`, top SHAP features.
5. **Threat Scoring Engine** combines ML confidence + rule severity + reputation +
   traffic abnormality + history → `0–100` score → severity band.
6. `Prediction` + updated `ThreatIntelligence` persisted; `Alert` created if warranted.
7. Alert/analytics post-processing runs in **BullMQ** workers.
8. `backend` broadcasts via **Socket.io** rooms; dashboard updates live.

## 3. Backend layering (clean architecture)

Backend is **Node.js + Express in plain JavaScript** (CommonJS modules).

```
src/
├── domain/            Enums, domain helpers, repository contract (JSDoc-typed)
├── application/       Use cases / services — orchestrates domain (no framework)
├── infrastructure/    Mongoose models + repo impls, redis, ml client, queues, logger
├── interfaces/        Express routes/controllers, socket handlers, validation, middleware
├── shared/            Config, errors, logger, utils
├── container.js       Composition root (manual dependency injection)
├── app.js             Express wiring
└── index.js           Bootstrap + graceful shutdown
```

Dependency rule: `interfaces → application → domain`; `infrastructure` implements the
`domain` repository contract and is wired at the edge in `container.js`. Domain has zero
framework imports.

Patterns: **Repository** (data access behind a common base), **Service Layer** (use
cases), **Dependency Injection** (manual composition root — no decorator framework,
since the codebase is plain JS), plus structured logging, centralized error handling,
and zod schema validation at the boundary.

## 4. Hybrid detection pipeline

| Stage | Engine            | Output                                              |
|-------|-------------------|-----------------------------------------------------|
| 1     | Rule-based filter | block/allow decision, rule hits, evidence, severity |
| 2     | Ensemble ML       | attack type, confidence, SHAP top features          |
| Merge | Threat scoring    | final 0–100 score, severity band, decision          |

Rule-based stage gives deterministic, explainable, low-latency coverage (blocklists,
SYN-flood, port-scan, rate limits). ML stage generalizes to learned attack patterns.
The merge step is where "hybrid IDS" lives.

## 5. Real-time & scalability

- **Socket.io** rooms: `traffic`, `alerts`, `predictions`, plus per-severity rooms.
- **Redis**: response cache for analytics, rolling counters for rate-limit detection,
  live threat stats, and BullMQ queue backend.
- **BullMQ workers**: alert escalation, reputation recompute, analytics rollups — keeps
  the request/ingest path fast and makes processing event-driven.
- **MongoDB**: compound indexes on hot query paths, aggregation pipelines for analytics,
  TTL/rollup strategy for raw flows.

## 6. Cross-cutting

- Config via env, validated at boot (zod). Fail fast on bad config.
- Correlation/request id propagated through logs and to ml-service calls.
- Centralized error handler maps `AppError` → HTTP; unexpected errors → 500 + log.
- AuthN: JWT access + rotating refresh. AuthZ: RBAC permission matrix middleware.
