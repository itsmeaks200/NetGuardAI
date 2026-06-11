'use strict';

/** Shared domain enums used across persistence, services, and the API boundary. */

const Role = Object.freeze({
  ADMIN: 'admin',
  ANALYST: 'analyst',
  VIEWER: 'viewer',
});

/** Role ordering for hierarchical RBAC checks (higher = more privilege). */
const ROLE_RANK = Object.freeze({
  [Role.VIEWER]: 0,
  [Role.ANALYST]: 1,
  [Role.ADMIN]: 2,
});

const Protocol = Object.freeze({
  TCP: 'TCP',
  UDP: 'UDP',
  ICMP: 'ICMP',
  HTTP: 'HTTP',
  HTTPS: 'HTTPS',
  DNS: 'DNS',
});

const AttackType = Object.freeze({
  BENIGN: 'BENIGN',
  DDOS: 'DDOS',
  BRUTE_FORCE: 'BRUTE_FORCE',
  BOTNET: 'BOTNET',
  PORT_SCAN: 'PORT_SCAN',
  INFILTRATION: 'INFILTRATION',
  WEB_ATTACK: 'WEB_ATTACK',
});

const Severity = Object.freeze({
  INFO: 'INFO',
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
});

const SEVERITY_RANK = Object.freeze({
  [Severity.INFO]: 0,
  [Severity.LOW]: 1,
  [Severity.MEDIUM]: 2,
  [Severity.HIGH]: 3,
  [Severity.CRITICAL]: 4,
});

/** Maps a 0–100 threat score to a severity band. */
function scoreToSeverity(score) {
  if (score <= 20) return Severity.INFO;
  if (score <= 40) return Severity.LOW;
  if (score <= 60) return Severity.MEDIUM;
  if (score <= 80) return Severity.HIGH;
  return Severity.CRITICAL;
}

/** Baseline category severity weight (0–100) used by the threat-scoring engine. */
const ATTACK_BASE_SEVERITY = Object.freeze({
  [AttackType.BENIGN]: 0,
  [AttackType.PORT_SCAN]: 35,
  [AttackType.WEB_ATTACK]: 55,
  [AttackType.BRUTE_FORCE]: 60,
  [AttackType.BOTNET]: 75,
  [AttackType.INFILTRATION]: 85,
  [AttackType.DDOS]: 95,
});

const AlertStatus = Object.freeze({
  OPEN: 'open',
  ACKNOWLEDGED: 'acknowledged',
  RESOLVED: 'resolved',
});

const VotingMode = Object.freeze({
  SOFT: 'soft',
  WEIGHTED: 'weighted',
});

module.exports = {
  Role,
  ROLE_RANK,
  Protocol,
  AttackType,
  Severity,
  SEVERITY_RANK,
  scoreToSeverity,
  ATTACK_BASE_SEVERITY,
  AlertStatus,
  VotingMode,
};
