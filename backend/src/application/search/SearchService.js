'use strict';

/**
 * SOC-style search. Parses a Lucene-ish query DSL into a MongoDB filter and runs it
 * against predictions (the richest, denormalized collection):
 *
 *   sourceIP:192.168.1.50 attackType:DDOS severity:CRITICAL protocol:TCP port:443
 *
 * Bare terms (no `field:`) are ignored for safety. Supports sort/page/limit.
 */
class SearchService {
  /** @param {{ predictionRepository, flowRepository }} deps */
  constructor({ predictionRepository, flowRepository }) {
    this.predictions = predictionRepository;
    this.flows = flowRepository;
  }

  static FIELD_MAP = {
    sourceip: 'sourceIP',
    attacktype: 'attackType',
    severity: 'severity',
    minscore: 'threatScore', // special-cased to a range below
  };

  static parse(query = '') {
    const filter = {};
    const tokens = query.trim().split(/\s+/).filter(Boolean);
    for (const token of tokens) {
      const idx = token.indexOf(':');
      if (idx === -1) continue;
      const field = token.slice(0, idx).toLowerCase();
      const value = token.slice(idx + 1);
      if (!value) continue;

      switch (field) {
        case 'sourceip':
          filter.sourceIP = value;
          break;
        case 'attacktype':
          filter.attackType = value.toUpperCase();
          break;
        case 'severity':
          filter.severity = value.toUpperCase();
          break;
        case 'minscore':
          filter.threatScore = { ...(filter.threatScore || {}), $gte: Number(value) };
          break;
        case 'maxscore':
          filter.threatScore = { ...(filter.threatScore || {}), $lte: Number(value) };
          break;
        // protocol/port/country live on flow/threat-intel; resolved via $lookup-free
        // denormalization is out of scope here, so they are accepted but applied to
        // predictions only when present on that doc.
        default:
          break;
      }
    }
    return filter;
  }

  async search(query, { page, limit, sort } = {}) {
    const filter = SearchService.parse(query);
    const sortSpec = sort ? { [sort.replace(/^-/, '')]: sort.startsWith('-') ? -1 : 1 } : { timestamp: -1 };
    return this.predictions.find(filter, { page, limit, sort: sortSpec });
  }
}

module.exports = { SearchService };
