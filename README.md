# NetGuard AI

> Real-Time Network Threat Detection & Traffic Intelligence Platform

NetGuard AI is a distributed, SOC-style network intrusion detection platform. It captures
live traffic, generates flows, enforces a rule-based filtering/policy engine, runs an
ensemble ML inference pipeline (XGBoost + LightGBM + CatBoost), computes hybrid threat
scores, raises real-time alerts, and streams everything to a Security Operations Center
dashboard over WebSockets.

It is intentionally **not** a single ML classifier — it is a multi-service system spanning
networking, backend engineering, real-time/event-driven processing, security engineering,
and explainable machine learning.

---

## Architecture (high level)

```
Live Network Traffic
        │
        ▼
Packet Capture Service          (Python · Scapy / PyShark)
        │
        ▼
Traffic Filtering & Policy Engine   ── Allow/Block lists · Protocol/Port rules
        │                              Rate limits · Custom rules · Threat-intel · Geo-IP
        ▼
Flow Generation Engine
        │
        ▼
Feature Extraction
        │
        ▼
Ensemble ML Engine              (Python · FastAPI · XGBoost+LightGBM+CatBoost · SHAP)
        │
        ▼
Threat Scoring Engine           (hybrid: ML + rules + reputation + abnormality)
        │
        ▼
Alert Manager                   (BullMQ workers · severity escalation)
        │
        ▼
WebSocket Broadcast  ──────────►  React SOC Dashboard
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and
[`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md) for the full design.

---

## Services

| Service           | Stack                                   | Responsibility                                            |
|-------------------|-----------------------------------------|-----------------------------------------------------------|
| `capture-service` | Python, Scapy/PyShark                   | Live packet capture → flow assembly → publish to queue    |
| `ml-service`      | Python, FastAPI, XGBoost/LightGBM/CatBoost, SHAP | Ensemble inference + explainability over HTTP     |
| `backend`         | Node.js, Express, JavaScript, Socket.io | API, auth/RBAC, filtering engine, scoring, alerts, WS hub |
| `frontend`        | React (JSX), Vite, Tailwind, Recharts   | SOC dashboard                                             |
| MongoDB           | MongoDB (external)                      | Primary datastore — run locally                           |
| Redis             | Redis (external)                        | Cache + queues + live analytics — run locally             |

---

## Repository layout

```
NetGuard/
├── docs/                 System design, architecture, API, schema, deployment
├── backend/              Node + Express (JavaScript, clean architecture)
├── ml-service/           Python ensemble inference + SHAP (FastAPI)
├── capture-service/      Python packet capture + flow generation
├── frontend/             React (JSX) + Vite SOC dashboard
└── .env.example          Shared environment template
```

---

## Quick start (local, no Docker)

Prerequisites: Node 20+, Python 3.11+, and MongoDB + Redis running locally.

```bash
cp .env.example .env

# 1) ML service
cd ml-service && pip install -r requirements.txt && uvicorn app.main:app --port 8000

# 2) Backend (new terminal)
cd backend && npm install && npm run seed && npm run dev      # :4000

# 3) Frontend (new terminal)
cd frontend && npm install && npm run dev                     # :5173

# 4) Capture service (new terminal) — feeds synthetic traffic
cd capture-service && pip install -r requirements.txt && python -m src.main
```

| URL                          | Service                    |
|------------------------------|----------------------------|
| http://localhost:5173        | Frontend (Vite dev server) |
| http://localhost:4000/api    | Backend API                |
| http://localhost:8000/docs   | ML service (FastAPI docs)  |

Sign in with the seeded admin: `admin@netguard.local` / `ChangeMe123!`.

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for full setup, model training, and
running the capture service against a live interface.

---

## Implementation roadmap

Build order is tracked in [`docs/ROADMAP.md`](docs/ROADMAP.md). High level:

1. **Foundation** — repo structure, docs, schemas, env config
2. **Backend core** — config, logging, error handling, DB, auth/RBAC, base repos
3. **Domain modules** — flows, predictions, alerts, rules, threat-intel, analytics
4. **ML service** — training pipeline, ensemble + voting, SHAP, FastAPI inference
5. **Capture + flow engine** — packet capture, flow assembly, feature extraction
6. **Filtering & scoring** — policy engine, hybrid threat scoring, alert escalation
7. **Real-time** — Socket.io hub, BullMQ workers, Redis cache
8. **Frontend** — SOC dashboard pages
9. **Hardening** — indexes, validation, tests, deployment docs
```
