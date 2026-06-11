'use strict';

/**
 * Read-side analytics built on MongoDB aggregation pipelines, with a short Redis cache
 * in front of each rollup to absorb dashboard polling. Cache is intentionally brief
 * (a few seconds) so the SOC view stays near-real-time while shedding repeated load.
 */
class AnalyticsService {
  /** @param {{ flowRepository, predictionRepository, alertRepository, threatIntelRepository, redis }} deps */
  constructor(deps) {
    this.flows = deps.flowRepository;
    this.predictions = deps.predictionRepository;
    this.alerts = deps.alertRepository;
    this.threatIntel = deps.threatIntelRepository;
    this.redis = deps.redis;
    this.cacheTtl = 5; // seconds
  }

  /** @private cache-aside helper. */
  async cached(key, producer) {
    const hit = await this.redis.get(key);
    if (hit) return JSON.parse(hit);
    const value = await producer();
    await this.redis.set(key, JSON.stringify(value), 'EX', this.cacheTtl);
    return value;
  }

  static since(window = '24h') {
    const units = { m: 60_000, h: 3_600_000, d: 86_400_000 };
    const match = /^(\d+)([mhd])$/.exec(window) || [null, '24', 'h'];
    return new Date(Date.now() - Number(match[1]) * units[match[2]]);
  }

  async overview(window = '24h') {
    const since = AnalyticsService.since(window);
    return this.cached(`ng:an:overview:${window}`, async () => {
      const [totalTraffic, breakdown, activeThreats, avgScore] = await Promise.all([
        this.flows.count({ timestamp: { $gte: since } }),
        this.predictions.attackBreakdown(since),
        this.alerts.countActive(),
        this.predictions.avgThreatScore(since),
      ]);
      const totalAttacks = breakdown
        .filter((b) => b.attackType !== 'BENIGN')
        .reduce((sum, b) => sum + b.count, 0);
      return {
        window,
        totalTraffic,
        totalAttacks,
        activeThreats,
        avgThreatScore: Math.round(avgScore),
        attackBreakdown: breakdown,
      };
    });
  }

  async traffic(window = '24h') {
    const since = AnalyticsService.since(window);
    return this.cached(`ng:an:traffic:${window}`, async () => {
      const [protocols, topSources, topPorts] = await Promise.all([
        this.flows.protocolDistribution(since),
        this.flows.topSources(since),
        this.flows.topDestinationPorts(since),
      ]);
      return { window, protocols, topSources, topPorts };
    });
  }

  async threats(window = '24h') {
    const since = AnalyticsService.since(window);
    return this.cached(`ng:an:threats:${window}`, async () => {
      const [severity, timeline, offenders] = await Promise.all([
        this.predictions.severityBreakdown(since),
        this.predictions.attackTimeline(since),
        this.threatIntel.topOffenders(10),
      ]);
      return { window, severity, timeline, offenders };
    });
  }
}

module.exports = { AnalyticsService };
