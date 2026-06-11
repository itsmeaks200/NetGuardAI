'use strict';

const { SEVERITY_RANK } = require('../../domain/enums');

/**
 * Evaluates custom detection rules against a flow (Stage-1 rule-based detection).
 * Rules are loaded from the repository and cached in-memory, refreshed on a TTL or on
 * explicit invalidation (e.g. after a rule CRUD operation). Pure, synchronous matching
 * keeps the ingest path fast.
 */
class RuleEngine {
  /** @param {{ ruleRepository }} deps */
  constructor({ ruleRepository }) {
    this.ruleRepository = ruleRepository;
    this.cache = [];
    this.loadedAt = 0;
    this.ttlMs = 30_000;
  }

  async refresh() {
    this.cache = await this.ruleRepository.enabledByPriority();
    this.loadedAt = Date.now();
  }

  invalidate() {
    this.loadedAt = 0;
  }

  async getRules() {
    if (Date.now() - this.loadedAt > this.ttlMs) await this.refresh();
    return this.cache;
  }

  /** Resolve a dot-path like "features.synCount" against the flow object. */
  static resolve(obj, path) {
    return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
  }

  static compare(actual, operator, expected) {
    switch (operator) {
      case '>': return actual > expected;
      case '>=': return actual >= expected;
      case '<': return actual < expected;
      case '<=': return actual <= expected;
      case '==': return actual === expected;
      case '!=': return actual !== expected;
      case 'in': return Array.isArray(expected) && expected.includes(actual);
      case 'contains': return typeof actual === 'string' && actual.includes(expected);
      default: return false;
    }
  }

  static matchesRule(flow, rule) {
    const results = rule.conditions.map((c) =>
      RuleEngine.compare(RuleEngine.resolve(flow, c.field), c.operator, c.value),
    );
    return rule.matchLogic === 'ANY' ? results.some(Boolean) : results.every(Boolean);
  }

  /**
   * Evaluate all enabled rules against a flow.
   * @returns {Promise<{ matched: Array, highestSeverity: string|null, block: boolean }>}
   */
  async evaluate(flow) {
    const rules = await this.getRules();
    const matched = [];
    let highestSeverity = null;
    let block = false;

    for (const rule of rules) {
      if (RuleEngine.matchesRule(flow, rule)) {
        matched.push({ ruleId: rule.id, ruleName: rule.ruleName, severity: rule.severity, action: rule.action });
        if (rule.action === 'BLOCK') block = true;
        if (highestSeverity == null || SEVERITY_RANK[rule.severity] > SEVERITY_RANK[highestSeverity]) {
          highestSeverity = rule.severity;
        }
      }
    }

    return { matched, highestSeverity, block };
  }
}

module.exports = { RuleEngine };
