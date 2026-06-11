'use strict';

const { Severity, SEVERITY_RANK, AlertStatus, scoreToSeverity } = require('../../domain/enums');

/**
 * Creates and escalates alerts. Escalation rules (per spec):
 *   - Multiple distinct attacks from one source within a window → escalate severity.
 *   - N consecutive malicious flows from a source → escalate severity.
 *   - CRITICAL alerts are flagged for immediate WebSocket push.
 *
 * Short-term per-source counters live in Redis (rolling window); durable alert records
 * live in Mongo via AlertRepository.
 */
class AlertManager {
  /** @param {{ alertRepository, securityEventRepository, redis, events }} deps */
  constructor({ alertRepository, securityEventRepository, redis, events }) {
    this.alerts = alertRepository;
    this.events = events;
    this.securityEvents = securityEventRepository;
    this.redis = redis;
    this.CONSECUTIVE_ESCALATE_AT = 5;
    this.WINDOW_SECONDS = 300;
  }

  /** Track consecutive malicious flows + distinct attack types per source in Redis. */
  async trackSource(sourceIP, attackType) {
    const cKey = `ng:consec:${sourceIP}`;
    const tKey = `ng:types:${sourceIP}`;
    const consecutive = await this.redis.incr(cKey);
    await this.redis.expire(cKey, this.WINDOW_SECONDS);
    await this.redis.sadd(tKey, attackType);
    await this.redis.expire(tKey, this.WINDOW_SECONDS);
    const distinctTypes = await this.redis.scard(tKey);
    return { consecutive, distinctTypes };
  }

  async resetSource(sourceIP) {
    await this.redis.del(`ng:consec:${sourceIP}`, `ng:types:${sourceIP}`);
  }

  /** Bump a computed severity by one band, capped at CRITICAL. */
  static escalateSeverity(severity) {
    const next = Math.min(SEVERITY_RANK[Severity.CRITICAL], SEVERITY_RANK[severity] + 1);
    return Object.keys(SEVERITY_RANK).find((k) => SEVERITY_RANK[k] === next);
  }

  /**
   * Decide on and persist an alert for a scored malicious flow. Returns the created
   * alert (or null if the flow is benign/sub-threshold).
   */
  async handle({ flow, attackType, threatScore, baseSeverity, evidence }) {
    if (threatScore < 21) return null; // below LOW → no alert, just stored prediction

    const { consecutive, distinctTypes } = await this.trackSource(flow.sourceIP, attackType);

    let severity = baseSeverity ?? scoreToSeverity(threatScore);
    const reasons = [];

    if (distinctTypes >= 2) {
      severity = AlertManager.escalateSeverity(severity);
      reasons.push(`${distinctTypes} distinct attack types from source in window`);
    }
    if (consecutive >= this.CONSECUTIVE_ESCALATE_AT) {
      severity = AlertManager.escalateSeverity(severity);
      reasons.push(`${consecutive} consecutive malicious flows from source`);
    }

    const alert = await this.alerts.create({
      severity,
      attackType,
      sourceIP: flow.sourceIP,
      threatScore,
      description: `${attackType} from ${flow.sourceIP} (score ${threatScore})`,
      evidence,
      status: AlertStatus.OPEN,
      escalations: reasons.map((reason) => ({ from: baseSeverity, to: severity, reason, at: new Date() })),
      timestamp: new Date(),
    });

    // Real-time broadcast; CRITICAL also triggers an immediate priority push.
    this.events?.emit('alert:new', alert);
    if (severity === Severity.CRITICAL) this.events?.emit('alert:critical', alert);

    return alert;
  }
}

module.exports = { AlertManager };
