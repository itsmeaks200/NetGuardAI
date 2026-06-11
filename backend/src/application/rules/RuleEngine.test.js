'use strict';

const { describe, it, expect } = require('vitest');
const { RuleEngine } = require('./RuleEngine');
const { Severity } = require('../../domain/enums');

const synFloodRule = {
  id: 'r1',
  ruleName: 'SYN Flood',
  severity: Severity.HIGH,
  matchLogic: 'ALL',
  action: 'ALERT',
  conditions: [
    { field: 'features.synCount', operator: '>', value: 1000 },
    { field: 'features.packetRate', operator: '>', value: 5000 },
  ],
};

describe('RuleEngine matching', () => {
  it('resolves dot-paths and matches ALL conditions', () => {
    const flow = { features: { synCount: 1500, packetRate: 8000 } };
    expect(RuleEngine.matchesRule(flow, synFloodRule)).toBe(true);
  });

  it('does not match when one ALL condition fails', () => {
    const flow = { features: { synCount: 1500, packetRate: 100 } };
    expect(RuleEngine.matchesRule(flow, synFloodRule)).toBe(false);
  });

  it('matches ANY logic when at least one condition holds', () => {
    const rule = { ...synFloodRule, matchLogic: 'ANY' };
    const flow = { features: { synCount: 1500, packetRate: 100 } };
    expect(RuleEngine.matchesRule(flow, rule)).toBe(true);
  });

  it('evaluate() reports highest severity and block flag', async () => {
    const fakeRepo = {
      enabledByPriority: async () => [
        { ...synFloodRule, action: 'BLOCK' },
        { id: 'r2', ruleName: 'Low', severity: Severity.LOW, matchLogic: 'ALL', action: 'ALERT', conditions: [{ field: 'features.synCount', operator: '>', value: 0 }] },
      ],
    };
    const engine = new RuleEngine({ ruleRepository: fakeRepo });
    const res = await engine.evaluate({ features: { synCount: 1500, packetRate: 8000 } });
    expect(res.block).toBe(true);
    expect(res.highestSeverity).toBe(Severity.HIGH);
    expect(res.matched).toHaveLength(2);
  });
});

describe('RuleEngine.compare', () => {
  it('handles all operators', () => {
    expect(RuleEngine.compare(5, '>', 3)).toBe(true);
    expect(RuleEngine.compare(5, '<=', 5)).toBe(true);
    expect(RuleEngine.compare('abc', 'contains', 'b')).toBe(true);
    expect(RuleEngine.compare('x', 'in', ['x', 'y'])).toBe(true);
    expect(RuleEngine.compare(2, '!=', 3)).toBe(true);
  });
});
