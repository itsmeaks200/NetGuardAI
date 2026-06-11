# Implementation Roadmap

Incremental build plan. Each phase produces something runnable/testable before the next.

## Phase 0 — Foundation  ✅ (in progress)
- [x] Repo layout + monorepo boundaries
- [x] README
- [ ] System design, architecture, schema, API docs
- [ ] `docker-compose.yml` for all services
- [ ] `.env.example`
- [ ] Per-service Dockerfiles + nginx config

## Phase 1 — Backend core
- [ ] TypeScript project, ESLint/Prettier, tsconfig (strict)
- [ ] Layered structure: `domain / application / infrastructure / interfaces`
- [ ] Config loader + schema validation (zod)
- [ ] Structured logger (pino) + request-id middleware
- [ ] Centralized error handling + typed `AppError`
- [ ] Mongoose connection + graceful shutdown
- [ ] Base repository abstraction (Repository Pattern)
- [ ] Dependency-injection container (tsyringe / awilix)

## Phase 2 — Auth & RBAC
- [ ] User model + password hashing (argon2/bcrypt)
- [ ] Register / login / refresh with JWT + rotating refresh tokens
- [ ] Roles: `admin`, `analyst`, `viewer`
- [ ] RBAC middleware (permission matrix)
- [ ] Request validation middleware (zod)

## Phase 3 — Domain modules
- [ ] NetworkFlows (ingest, query, indexes)
- [ ] Predictions (store ensemble output + SHAP)
- [ ] Alerts (severity, status lifecycle, history)
- [ ] Rules (CRUD, validation, execution engine)
- [ ] ThreatIntelligence (reputation, repeat offenders)
- [ ] SecurityEvents (audit/evidence log)
- [ ] Analytics + Reports (aggregation pipelines, CSV export)

## Phase 4 — ML service
- [ ] Data prep for CIC-IDS2017 (label mapping → attack classes)
- [ ] Train XGBoost / LightGBM / CatBoost
- [ ] Soft + weighted voting ensemble (configurable weights)
- [ ] Evaluation: accuracy/precision/recall/F1/ROC-AUC/confusion matrix → reports
- [ ] SHAP global + local explanations
- [ ] FastAPI `/predict`, `/explain`, `/health`, `/models`

## Phase 5 — Capture & flow engine
- [ ] Packet capture (Scapy live + PyShark; pcap replay for dev)
- [ ] Flow assembly keyed by 5-tuple, idle/active timeout
- [ ] Feature extraction (durations, counts, rates, flags, sizes)
- [ ] Publish flows to backend/queue

## Phase 6 — Filtering, scoring, alerting
- [ ] Policy engine (allow/block, protocol, port, rate-limit, custom rules)
- [ ] Hybrid threat score (ML + rule severity + reputation + abnormality + history)
- [ ] Alert escalation rules (repeat source, consecutive malicious)
- [ ] BullMQ workers for alert + analytics processing

## Phase 7 — Real-time + caching
- [ ] Socket.io hub with auth + rooms (traffic / alerts / predictions)
- [ ] Redis cache for live analytics + threat stats
- [ ] Backpressure / sampling for high flow volume

## Phase 8 — Frontend SOC dashboard
- [ ] Auth flow + protected routes by role
- [ ] Overview, Traffic Analytics, Threat Detection, Model Insights
- [ ] SOC page, Threat Intelligence, Rule Management, Traffic Explorer
- [ ] Live feed via Socket.io, Recharts visualizations, SOC search

## Phase 9 — Hardening & docs
- [ ] Compound indexes + query review
- [ ] Unit/integration tests (vitest/jest, pytest)
- [ ] Sequence diagrams, deployment guide, API reference finalization
