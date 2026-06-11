'use strict';

const {
  Severity,
  SEVERITY_RANK,
  AttackType,
  ATTACK_BASE_SEVERITY,
  scoreToSeverity,
} = require('../../domain/enums');
const { config } = require('../../shared/config');

/**
 * Hybrid threat-scoring engine. The final 0–100 score is a weighted blend of five
 * normalized signals — never raw ML confidence alone — mirroring how SOC/SIEM tools
 * fuse detector + reputation + behavioral context:
 *
 *   score = w_ml * mlConfidence
 *         + w_rule * ruleSeverity
 *         + w_reputation * reputation
 *         + w_abnormality * trafficAbnormality
 *         + w_history * historicalActivity
 *
 * Weights come from config (must sum to ~1.0). Output is clamped to [0,100] and mapped
 * to a severity band.
 */
class ThreatScoringEngine {
  constructor() {
    this.w = config.scoreWeights;
  }

  static severityToScore(severity) {
    if (!severity) return 0;
    return (SEVERITY_RANK[severity] / SEVERITY_RANK[Severity.CRITICAL]) * 100;
  }

  /** Normalize selected flow features into a 0–100 "abnormality" proxy. */
  static abnormality(flow) {
    const f = flow.features || {};
    const signals = [
      Math.min(1, (f.packetRate ?? 0) / 5000),
      Math.min(1, (f.synCount ?? 0) / 1000),
      Math.min(1, (f.byteRate ?? 0) / 1_000_000),
      f.flowDuration != null && f.flowDuration < 0.05 ? 1 : 0, // very short flows
    ];
    return (signals.reduce((a, b) => a + b, 0) / signals.length) * 100;
  }

  /**
   * Compute the hybrid score.
   * @param {object} args
   * @param {object} args.flow
   * @param {{attackType,confidence}|null} args.ml  ML output (null if unavailable)
   * @param {string|null} args.ruleSeverity  highest matched rule severity
   * @param {number} args.reputation  source reputation 0..100
   * @returns {{ score:number, severity:string, attackType:string, components:object }}
   */
  compute({ flow, ml, ruleSeverity, reputation = 0 }) {
    const mlConfidence = ml ? ml.confidence * 100 : 0;
    const attackType = ml?.attackType ?? AttackType.BENIGN;

    // Category base severity nudges ML contribution toward the attack's inherent danger.
    const categoryWeight = ATTACK_BASE_SEVERITY[attackType] ?? 0;
    const mlComponent = ml ? (mlConfidence * 0.7 + categoryWeight * 0.3) : 0;

    const ruleComponent = ThreatScoringEngine.severityToScore(ruleSeverity);
    const abnormalityComponent = ThreatScoringEngine.abnormality(flow);
    const historyComponent = Math.min(100, reputation); // reuse reputation as recent-history proxy

    const raw =
      this.w.ml * mlComponent +
      this.w.rule * ruleComponent +
      this.w.reputation * reputation +
      this.w.abnormality * abnormalityComponent +
      this.w.history * historyComponent;

    const score = Math.round(Math.min(100, Math.max(0, raw)));

    return {
      score,
      severity: scoreToSeverity(score),
      attackType,
      components: {
        ml: Math.round(mlComponent),
        rule: Math.round(ruleComponent),
        reputation: Math.round(reputation),
        abnormality: Math.round(abnormalityComponent),
        history: Math.round(historyComponent),
      },
    };
  }
}

module.exports = { ThreatScoringEngine };
