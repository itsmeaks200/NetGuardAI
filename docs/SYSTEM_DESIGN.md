# System Design Document

## 1. Goals & non-goals

**Goals**
- Capture live traffic and process **thousands of flows/sec** in near real-time.
- Hybrid detection: deterministic rule/policy engine **+** ensemble ML.
- Explainable predictions (SHAP) surfaced to analysts.
- SOC-grade UX: live feeds, search, rule management, threat intel.
- Production engineering: clean architecture, DI, observability, containerized.

**Non-goals**
- Not a packet-level forensic tool; flow-level analysis only.
- Not a managed multi-tenant SaaS (single-org deployment assumed).
- Geo-IP and live capture are best-effort and environment-dependent.

## 2. Key design decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| ML transport | Separate FastAPI service over HTTP | Python ML ecosystem; language isolation; independent scaling |
| Detection model | Two-stage hybrid (rules → ML) | Deterministic fast-path + generalization; mirrors real IDS/SIEM |
| Async work | BullMQ on Redis | Keep ingest path fast; event-driven escalation/analytics |
| Real-time | Socket.io rooms | Selective broadcast, auth on handshake, reconnection |
| Backend shape | Clean/layered + DI | Testable, framework-agnostic domain, clear boundaries |
| Threat score | Weighted blend, not raw ML conf | Reflects rules + reputation + abnormality, not just model |

## 3. Capacity & performance

- Capture service buffers and emits flows in batches to amortize HTTP overhead.
- Backend ingest is non-blocking: persist flow → enqueue scoring → respond.
- Redis rolling counters drive rate-limit/flood detection in O(1) per packet/flow.
- Hot-path Mongo writes use lean documents + bulk ops; analytics via aggregation.
- WebSocket fan-out is sampled under load (emit summaries, not every flow).

## 4. Threat scoring model

```
score = 0.30 * mlConfidence(0..100)
      + 0.25 * ruleSeverity(0..100)
      + 0.20 * reputation(0..100)
      + 0.15 * trafficAbnormality(0..100)
      + 0.10 * historicalActivity(0..100)
```
Clamped to `[0,100]`. Bands: 0–20 INFO, 21–40 LOW, 41–60 MEDIUM, 61–80 HIGH,
81–100 CRITICAL. Weights are config-driven.

## 5. Ensemble & voting

```
soft:     p = mean(p_xgb, p_lgbm, p_cat)
weighted: p = w_xgb*p_xgb + w_lgbm*p_lgbm + w_cat*p_cat   (default 0.40/0.35/0.25)
```
Weights configurable; default weighted weights derived from validation F1.
`attackType = argmax(p)`, `confidence = max(p)`.

## 6. Alert escalation rules

- Multiple distinct attacks from one source within a window → escalate severity.
- N consecutive malicious flows from a source → escalate.
- CRITICAL → immediate WebSocket push (+ optional external notify hook).
- Escalations recorded in `alerts.escalations[]` with reason + timestamp.

## 7. Failure modes

| Failure | Handling |
|---------|----------|
| ml-service down | Fall back to rule-only scoring; mark prediction `mlUnavailable`; retry queue |
| Redis down | Degrade: disable cache + queues, process inline; log + alert |
| Mongo down | Fail ingest fast, capture-service buffers/backs off |
| Flow burst | Sampling + batching + queue backpressure |

## 8. Security

- JWT access (short TTL) + rotating refresh (hashed, revocable).
- RBAC permission matrix enforced in middleware, not controllers.
- Internal endpoints require shared secret + network isolation.
- Input validated at boundary (zod); secrets via env only.
- Audit trail in `securityevents` for policy/rule/auth changes.

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for component detail and
[`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md) for persistence.
