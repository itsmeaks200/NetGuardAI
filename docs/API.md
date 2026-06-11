# API Contract

Base URL: `/api`. All responses JSON. Auth via `Authorization: Bearer <accessToken>`.
Errors: `{ "error": { "code": string, "message": string, "details"?: any } }`.

Roles: `admin` > `analyst` > `viewer`. Each route lists the minimum role.

---

## Auth  `/api/auth`
| Method | Path        | Role   | Body / Notes                                  |
|--------|-------------|--------|-----------------------------------------------|
| POST   | `/register` | admin* | `{ name, email, password, role }` (*first user bootstrap allowed) |
| POST   | `/login`    | public | `{ email, password }` → `{ accessToken, refreshToken, user }` |
| POST   | `/refresh`  | public | `{ refreshToken }` → new token pair (rotation) |
| POST   | `/logout`   | viewer | revokes refresh token                         |
| GET    | `/me`       | viewer | current user                                  |

---

## Traffic  `/api/traffic`
| Method | Path     | Role   | Notes                                            |
|--------|----------|--------|--------------------------------------------------|
| GET    | `/`      | viewer | list flows; filters: `sourceIP, protocol, port, from, to`; paginated |
| GET    | `/live`  | viewer | recent N flows (cache-backed)                    |
| GET    | `/:id`   | viewer | single flow                                      |

---

## Predictions  `/api/predictions`
| Method | Path       | Role    | Notes                                          |
|--------|------------|---------|------------------------------------------------|
| GET    | `/`        | viewer  | filters: `attackType, severity, sourceIP, from, to` |
| GET    | `/:id`     | viewer  | prediction + SHAP explanation                  |
| POST   | `/predict` | analyst | ad-hoc: `{ features }` → ensemble result       |

---

## Alerts  `/api/alerts`
| Method | Path            | Role    | Notes                                       |
|--------|-----------------|---------|---------------------------------------------|
| GET    | `/`             | viewer  | filters: `severity, status, sourceIP, from, to` |
| POST   | `/`             | analyst | create manual alert                         |
| PATCH  | `/:id/status`   | analyst | `{ status }` acknowledge/resolve            |

---

## Rules  `/api/rules`
| Method | Path             | Role  | Notes                          |
|--------|------------------|-------|--------------------------------|
| GET    | `/`              | analyst |                              |
| POST   | `/`              | admin | create rule (validated)        |
| PUT    | `/:id`           | admin | update                         |
| DELETE | `/:id`           | admin |                                |
| PATCH  | `/:id/toggle`    | admin | enable/disable                 |

---

## Filtering  `/api/filters`
| Method | Path           | Role  | Notes                                   |
|--------|----------------|-------|-----------------------------------------|
| GET    | `/`            | analyst | allow/block lists                     |
| POST   | `/allowlist`   | admin | `{ ip, cidr?, reason? }`                |
| POST   | `/blocklist`   | admin | `{ ip, cidr?, reason?, skipMl? }`       |
| DELETE | `/:id`         | admin |                                         |

---

## Threat Intelligence  `/api/threat-intel`
| Method | Path             | Role   | Notes                               |
|--------|------------------|--------|-------------------------------------|
| GET    | `/`              | viewer | reputation list, sortable           |
| GET    | `/:ip`           | viewer | full profile + history              |
| GET    | `/offenders`     | viewer | top repeat offenders                |

---

## Search  `/api/search`
| Method | Path  | Role   | Notes                                                  |
|--------|-------|--------|--------------------------------------------------------|
| GET    | `/`   | viewer | SOC query DSL: `sourceIP:.. attackType:.. severity:.. protocol:.. port:.. country:..` plus `sort`, `page`, `limit` |

---

## Reports  `/api/reports`
| Method | Path        | Role   | Notes                                  |
|--------|-------------|--------|----------------------------------------|
| GET    | `/`         | viewer | filters + `format=json\|csv` export    |
| GET    | `/models`   | viewer | stored model evaluation reports        |

---

## Analytics  `/api/analytics`
| Method | Path          | Role   | Notes                                       |
|--------|---------------|--------|---------------------------------------------|
| GET    | `/overview`   | viewer | totals: traffic, attacks, active threats, avg score |
| GET    | `/traffic`    | viewer | volume timeseries, protocol dist, top IPs/ports |
| GET    | `/threats`    | viewer | severity breakdown, attack timeline         |

---

## Internal (service-to-service, not public)
| Method | Path                    | Notes                                  |
|--------|-------------------------|----------------------------------------|
| POST   | `/internal/flows/ingest`| capture-service → backend (shared secret) |

---

## ML Service (FastAPI, separate origin)
| Method | Path        | Notes                                              |
|--------|-------------|----------------------------------------------------|
| GET    | `/health`   | liveness                                           |
| GET    | `/models`   | loaded models, versions, ensemble weights          |
| POST   | `/predict`  | `{ features }` → `{ attackType, confidence, modelProbs, votingMode }` |
| POST   | `/explain`  | `{ features }` → SHAP top features + contributions |

---

## WebSocket (Socket.io)
Auth via `auth.token` (JWT) on handshake. Rooms: `traffic`, `alerts`, `predictions`.

| Event              | Direction | Payload                          |
|--------------------|-----------|----------------------------------|
| `flow:new`         | server→   | new flow summary                 |
| `prediction:new`   | server→   | prediction + score               |
| `alert:new`        | server→   | alert (critical → also push)     |
| `stats:update`     | server→   | live analytics snapshot          |
| `subscribe`        | →server   | `{ rooms: string[] }`            |
