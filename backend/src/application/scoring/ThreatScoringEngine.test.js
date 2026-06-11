'use strict';

const { describe, it, expect } = require('vitest');
const { ThreatScoringEngine } = require('./ThreatScoringEngine');
const { AttackType, Severity } = require('../../domain/enums');

describe('ThreatScoringEngine', () => {
  const engine = new ThreatScoringEngine();

  it('scores benign low-activity flows near zero', () => {
    const flow = { features: { packetRate: 50, synCount: 1, byteRate: 5000, flowDuration: 2 } };
    const result = engine.compute({ flow, ml: { attackType: AttackType.BENIGN, confidence: 0.95 }, ruleSeverity: null, reputation: 0 });
    expect(result.score).toBeLessThan(30);
    expect(result.severity).toBe(Severity.INFO);
  });

  it('escalates a high-confidence DDoS with abnormal features and bad reputation', () => {
    const flow = { features: { packetRate: 9000, synCount: 1500, byteRate: 2_000_000, flowDuration: 0.02 } };
    const result = engine.compute({
      flow,
      ml: { attackType: AttackType.DDOS, confidence: 0.98 },
      ruleSeverity: Severity.HIGH,
      reputation: 80,
    });
    expect(result.score).toBeGreaterThan(60);
    expect([Severity.HIGH, Severity.CRITICAL]).toContain(result.severity);
  });

  it('still scores via rules + reputation when ML is unavailable', () => {
    const flow = { features: { packetRate: 6000, synCount: 1200, byteRate: 1_500_000, flowDuration: 0.03 } };
    const result = engine.compute({ flow, ml: null, ruleSeverity: Severity.CRITICAL, reputation: 70 });
    expect(result.score).toBeGreaterThan(20);
    expect(result.attackType).toBe(AttackType.BENIGN); // no ML => type unknown, score still rises
  });
});
