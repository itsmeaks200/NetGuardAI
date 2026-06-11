# Database Schema (MongoDB / Mongoose)

Conventions: `_id` is ObjectId; timestamps as `createdAt`/`updatedAt` unless noted.
IPs stored as strings; `protocol` is an enum. Money/score fields are numbers in `[0,100]`.

---

## users
| Field          | Type     | Notes                                   |
|----------------|----------|-----------------------------------------|
| name           | string   |                                         |
| email          | string   | unique, lowercased                      |
| passwordHash   | string   | argon2/bcrypt                           |
| role           | enum     | `admin` \| `analyst` \| `viewer`        |
| refreshTokens  | [object] | `{ tokenHash, expiresAt, createdAt }`   |
| createdAt      | Date     |                                         |

Indexes: `{ email: 1 }` unique.

---

## networkflows
| Field            | Type   | Notes                                   |
|------------------|--------|-----------------------------------------|
| flowId           | string | uuid, unique                            |
| sourceIP         | string |                                         |
| destinationIP    | string |                                         |
| sourcePort       | number |                                         |
| destinationPort  | number |                                         |
| protocol         | enum   | `TCP`\|`UDP`\|`ICMP`\|`HTTP`\|`HTTPS`\|`DNS` |
| features         | object | extracted feature vector (see below)    |
| startTime        | Date   |                                         |
| endTime          | Date   |                                         |
| timestamp        | Date   | ingest time                             |

`features`: `flowDuration, packetCount, byteCount, packetRate, byteRate, synCount,
ackCount, finCount, rstCount, avgPacketSize, fwdPackets, bwdPackets, ...`

Indexes:
- `{ sourceIP: 1, timestamp: -1 }`
- `{ protocol: 1, timestamp: -1 }`
- `{ destinationPort: 1, timestamp: -1 }`
- `{ timestamp: -1 }` (TTL optional for raw flow retention)

---

## predictions
| Field        | Type   | Notes                                                  |
|--------------|--------|--------------------------------------------------------|
| flowId       | string | ref networkflows.flowId                                |
| attackType   | enum   | `BENIGN`\|`DDOS`\|`BRUTE_FORCE`\|`BOTNET`\|`PORT_SCAN`\|`INFILTRATION`\|`WEB_ATTACK` |
| confidence   | number | ensemble confidence 0–1                                |
| modelProbs   | object | `{ xgboost, lightgbm, catboost }` per-class probs      |
| votingMode   | enum   | `soft` \| `weighted`                                   |
| threatScore  | number | 0–100 (hybrid)                                         |
| severity     | enum   | `INFO`\|`LOW`\|`MEDIUM`\|`HIGH`\|`CRITICAL`            |
| shap         | object | `{ topFeatures: [{ feature, contribution }] }`         |
| sourceIP     | string | denormalized for queries                               |
| timestamp    | Date   |                                                        |

Indexes: `{ attackType: 1, timestamp: -1 }`, `{ severity: 1, timestamp: -1 }`,
`{ sourceIP: 1, timestamp: -1 }`.

---

## alerts
| Field        | Type   | Notes                                          |
|--------------|--------|------------------------------------------------|
| severity     | enum   | INFO/LOW/MEDIUM/HIGH/CRITICAL                  |
| attackType   | enum   | as above                                       |
| sourceIP     | string |                                                |
| threatScore  | number | 0–100                                          |
| description  | string |                                                |
| evidence     | object | rule hits, flow refs, ml output snapshot       |
| status       | enum   | `open` \| `acknowledged` \| `resolved`         |
| escalations  | [object] | history of severity changes + reason         |
| timestamp    | Date   |                                                |

Indexes: `{ status: 1, severity: 1, timestamp: -1 }`, `{ sourceIP: 1, timestamp: -1 }`.

---

## rules  (custom detection rules)
| Field      | Type     | Notes                                            |
|------------|----------|--------------------------------------------------|
| ruleName   | string   |                                                  |
| description| string   |                                                  |
| severity   | enum      | INFO..CRITICAL                                  |
| conditions | [object] | `{ field, operator, value }` (AND-combined)      |
| matchLogic | enum     | `ALL` \| `ANY`                                   |
| priority   | number   | lower = evaluated first                          |
| action     | enum     | `ALERT` \| `BLOCK` \| `TAG`                      |
| enabled    | boolean  |                                                  |
| createdBy  | ObjectId | ref users                                        |
| createdAt  | Date     |                                                  |

Operators: `>`, `>=`, `<`, `<=`, `==`, `!=`, `in`, `contains`.

---

## threatintelligence
| Field        | Type   | Notes                                  |
|--------------|--------|----------------------------------------|
| sourceIP     | string | unique                                 |
| country      | string | geo-ip (optional)                      |
| region       | string |                                        |
| asn          | string |                                        |
| attackCount  | number |                                        |
| attackTypes  | object | `{ DDOS: 12, PORT_SCAN: 3, ... }`      |
| reputation   | number | 0–100 (higher = worse)                 |
| firstSeen    | Date   |                                        |
| lastSeen     | Date   |                                        |

Indexes: `{ sourceIP: 1 }` unique, `{ reputation: -1 }`, `{ lastSeen: -1 }`.

---

## securityevents  (audit / evidence log)
| Field       | Type   | Notes                                              |
|-------------|--------|----------------------------------------------------|
| eventType   | enum   | `BLOCKLIST_HIT`\|`RULE_MATCH`\|`RATE_LIMIT`\|`AUTH`\|`POLICY_CHANGE` |
| severity    | enum   | INFO..CRITICAL                                     |
| sourceIP    | string |                                                    |
| actor       | ObjectId | ref users (for admin actions), nullable          |
| description | string |                                                    |
| metadata    | object |                                                    |
| timestamp   | Date   |                                                    |

Indexes: `{ eventType: 1, timestamp: -1 }`, `{ sourceIP: 1, timestamp: -1 }`.

---

## filterpolicies  (allow/block lists & global filter config)
| Field        | Type     | Notes                                  |
|--------------|----------|----------------------------------------|
| type         | enum     | `ALLOWLIST` \| `BLOCKLIST`             |
| ip           | string   |                                        |
| cidr         | string   | optional range                         |
| reason       | string   |                                        |
| skipMl       | boolean  | for blocklist entries                  |
| createdBy    | ObjectId | ref users                              |
| createdAt    | Date     |                                        |

Indexes: `{ type: 1, ip: 1 }`.
