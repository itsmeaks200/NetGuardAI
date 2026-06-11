'use strict';

const { Severity } = require('../../domain/enums');

/**
 * Stage-1 Traffic Filtering & Policy Engine. Runs before ML inference and produces a
 * deterministic decision plus evidence. Combines:
 *   - allow/block lists (in-memory cache refreshed from FilterPolicyRepository)
 *   - built-in signature detectors (SYN flood, port scan heuristics)
 *   - Redis rolling-window rate-limit detection (packets/sec per source)
 *   - the custom RuleEngine
 *
 * Output shape:
 *   { decision: 'ALLOW'|'BLOCK'|'INSPECT', skipMl, signals: [...], ruleHits: [...],
 *     ruleSeverity, allowlisted }
 */
class FilteringEngine {
  /** @param {{ filterPolicyRepository, ruleEngine, redis }} deps */
  constructor({ filterPolicyRepository, ruleEngine, redis }) {
    this.policies = filterPolicyRepository;
    this.ruleEngine = ruleEngine;
    this.redis = redis;

    this.allow = new Set();
    this.block = new Map(); // ip -> { skipMl }
    this.loadedAt = 0;
    this.ttlMs = 30_000;

    // Heuristic thresholds (tunable).
    this.SYN_FLOOD_PACKET_RATE = 5000;
    this.SYN_FLOOD_SYN_COUNT = 1000;
    this.PORT_SCAN_DISTINCT_PORTS = 20;
    this.RATE_LIMIT_FLOWS_PER_MIN = 600;
  }

  async refresh() {
    const all = await this.policies.all();
    this.allow = new Set(all.filter((p) => p.type === 'ALLOWLIST').map((p) => p.ip).filter(Boolean));
    this.block = new Map(
      all.filter((p) => p.type === 'BLOCKLIST' && p.ip).map((p) => [p.ip, { skipMl: !!p.skipMl }]),
    );
    this.loadedAt = Date.now();
  }

  invalidate() {
    this.loadedAt = 0;
  }

  async ensureFresh() {
    if (Date.now() - this.loadedAt > this.ttlMs) await this.refresh();
  }

  /** Built-in SYN-flood signature based on flow features. */
  static synFloodSignal(flow) {
    const f = flow.features || {};
    if ((f.synCount ?? 0) >= 1000 && (f.packetRate ?? 0) >= 5000) {
      return { type: 'SYN_FLOOD', severity: Severity.HIGH, detail: `syn=${f.synCount} rate=${f.packetRate}` };
    }
    return null;
  }

  /**
   * Port-scan heuristic using a Redis set of distinct destination ports contacted by a
   * source within a rolling 60s window.
   */
  async portScanSignal(flow) {
    const key = `ng:portscan:${flow.sourceIP}`;
    const count = await this.redis.sadd(key, String(flow.destinationPort));
    await this.redis.expire(key, 60);
    const distinct = await this.redis.scard(key);
    if (distinct >= this.PORT_SCAN_DISTINCT_PORTS) {
      return { type: 'PORT_SCAN', severity: Severity.MEDIUM, detail: `${distinct} distinct ports/60s` };
    }
    return null;
  }

  /** Rate-limit detection: flows per source per rolling minute via Redis counter. */
  async rateLimitSignal(flow) {
    const bucket = Math.floor(Date.now() / 60_000);
    const key = `ng:rate:${flow.sourceIP}:${bucket}`;
    const n = await this.redis.incr(key);
    if (n === 1) await this.redis.expire(key, 70);
    if (n > this.RATE_LIMIT_FLOWS_PER_MIN) {
      return { type: 'RATE_LIMIT', severity: Severity.HIGH, detail: `${n} flows/min` };
    }
    return null;
  }

  /**
   * Evaluate a flow. Returns the filtering decision + evidence used downstream by the
   * scoring engine and alert manager.
   */
  async evaluate(flow) {
    await this.ensureFresh();
    const signals = [];

    if (this.allow.has(flow.sourceIP)) {
      return { decision: 'ALLOW', skipMl: false, signals, ruleHits: [], ruleSeverity: null, allowlisted: true };
    }

    if (this.block.has(flow.sourceIP)) {
      const { skipMl } = this.block.get(flow.sourceIP);
      signals.push({ type: 'BLOCKLIST_HIT', severity: Severity.CRITICAL, detail: flow.sourceIP });
      return { decision: 'BLOCK', skipMl, signals, ruleHits: [], ruleSeverity: Severity.CRITICAL, allowlisted: false };
    }

    const syn = FilteringEngine.synFloodSignal(flow);
    if (syn) signals.push(syn);

    const [scan, rate] = await Promise.all([this.portScanSignal(flow), this.rateLimitSignal(flow)]);
    if (scan) signals.push(scan);
    if (rate) signals.push(rate);

    const { matched, highestSeverity, block } = await this.ruleEngine.evaluate(flow);

    return {
      decision: block ? 'BLOCK' : 'INSPECT',
      skipMl: false,
      signals,
      ruleHits: matched,
      ruleSeverity: highestSeverity,
      allowlisted: false,
    };
  }
}

module.exports = { FilteringEngine };
