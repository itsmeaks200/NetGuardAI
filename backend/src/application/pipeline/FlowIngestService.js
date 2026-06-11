'use strict';

const { randomUUID } = require('crypto');
const { AttackType, Severity, scoreToSeverity } = require('../../domain/enums');

/**
 * Orchestrates the end-to-end detection pipeline for a single flow:
 *
 *   persist flow → Stage-1 filtering → (optional) Stage-2 ML → hybrid scoring →
 *   update threat intel → persist prediction → raise alert → broadcast events
 *
 * This is the system's spine and the place the "hybrid IDS" design is realized. Each
 * collaborator is injected, so the pipeline is unit-testable with fakes.
 */
class FlowIngestService {
  /**
   * @param {{ flowRepository, predictionRepository, threatIntelRepository,
   *           securityEventRepository, filteringEngine, scoringEngine, mlClient,
   *           alertManager, events, logger }} deps
   */
  constructor(deps) {
    this.flows = deps.flowRepository;
    this.predictions = deps.predictionRepository;
    this.threatIntel = deps.threatIntelRepository;
    this.securityEvents = deps.securityEventRepository;
    this.filtering = deps.filteringEngine;
    this.scoring = deps.scoringEngine;
    this.ml = deps.mlClient;
    this.alertManager = deps.alertManager;
    this.events = deps.events;
    this.logger = deps.logger;
  }

  /** Ingest one flow (already feature-extracted). Returns the persisted prediction. */
  async ingest(rawFlow, requestId) {
    const flow = await this.persistFlow(rawFlow);
    this.events?.emit('flow:new', this.flowSummary(flow));

    // ── Stage 1: rule-based filtering & policy ──────────────
    const filterResult = await this.filtering.evaluate(flow);
    await this.recordSignals(flow, filterResult);

    const hardBlocked = filterResult.decision === 'BLOCK' && filterResult.skipMl;

    // ── Stage 2: ML inference (skipped if hard-blocked / allowlisted bypass) ──
    let ml = null;
    if (!hardBlocked && !filterResult.allowlisted) {
      ml = await this.ml.predict(flow.features, requestId);
    }

    // Source reputation feeds the hybrid score.
    const intel = await this.threatIntel.findByIP(flow.sourceIP);
    const reputation = intel?.reputation ?? 0;

    // ── Threat scoring (hybrid) ─────────────────────────────
    const scored = this.scoring.compute({
      flow,
      ml,
      ruleSeverity: filterResult.ruleSeverity,
      reputation,
    });

    // Blocklist forces CRITICAL regardless of ML.
    if (filterResult.decision === 'BLOCK') {
      scored.score = Math.max(scored.score, 90);
      scored.severity = scoreToSeverity(scored.score);
    }

    const attackType = ml?.attackType ?? (filterResult.signals.length ? this.inferAttackType(filterResult) : AttackType.BENIGN);
    const isMalicious = attackType !== AttackType.BENIGN || scored.severity !== Severity.INFO;

    // ── Explainability (only fetch SHAP for malicious, ML-backed predictions) ──
    let shap = { topFeatures: [] };
    if (ml && attackType !== AttackType.BENIGN) {
      const explanation = await this.ml.explain(flow.features, requestId);
      if (explanation?.topFeatures) shap = { topFeatures: explanation.topFeatures };
    }

    // ── Persist prediction ──────────────────────────────────
    const prediction = await this.predictions.create({
      flowId: flow.flowId,
      attackType,
      confidence: ml?.confidence ?? 0,
      modelProbs: ml?.modelProbs ?? null,
      votingMode: ml?.votingMode,
      threatScore: scored.score,
      severity: scored.severity,
      shap,
      mlUnavailable: !ml && !hardBlocked && !filterResult.allowlisted,
      sourceIP: flow.sourceIP,
      timestamp: new Date(),
    });
    this.events?.emit('prediction:new', prediction);

    // ── Threat intelligence + alerting (malicious only) ─────
    if (isMalicious) {
      await this.threatIntel.recordAttack(flow.sourceIP, attackType, this.reputationDelta(scored.severity));
      await this.alertManager.handle({
        flow,
        attackType,
        threatScore: scored.score,
        baseSeverity: scored.severity,
        evidence: {
          decision: filterResult.decision,
          signals: filterResult.signals,
          ruleHits: filterResult.ruleHits,
          components: scored.components,
          ml: ml ? { attackType: ml.attackType, confidence: ml.confidence } : null,
        },
      });
    } else {
      await this.alertManager.resetSource(flow.sourceIP);
    }

    return prediction;
  }

  /** @private */
  async persistFlow(rawFlow) {
    const flow = { flowId: rawFlow.flowId || randomUUID(), ...rawFlow };
    return this.flows.create(flow);
  }

  /** @private write a SecurityEvent for each notable filter signal (audit trail). */
  async recordSignals(flow, filterResult) {
    const events = [];
    for (const s of filterResult.signals) {
      events.push({
        eventType: s.type === 'BLOCKLIST_HIT' ? 'BLOCKLIST_HIT' : s.type,
        severity: s.severity,
        sourceIP: flow.sourceIP,
        description: `${s.type}: ${s.detail}`,
        metadata: { flowId: flow.flowId, destinationPort: flow.destinationPort },
        timestamp: new Date(),
      });
    }
    for (const r of filterResult.ruleHits) {
      events.push({
        eventType: 'RULE_MATCH',
        severity: r.severity,
        sourceIP: flow.sourceIP,
        description: `Rule "${r.ruleName}" matched`,
        metadata: { flowId: flow.flowId, ruleId: r.ruleId, action: r.action },
        timestamp: new Date(),
      });
    }
    if (events.length) {
      await Promise.allSettled(events.map((e) => this.securityEvents.create(e)));
    }
  }

  /** @private map a filter-only detection (no ML) to a coarse attack type. */
  inferAttackType(filterResult) {
    const types = filterResult.signals.map((s) => s.type);
    if (types.includes('SYN_FLOOD') || types.includes('RATE_LIMIT')) return AttackType.DDOS;
    if (types.includes('PORT_SCAN')) return AttackType.PORT_SCAN;
    if (types.includes('BLOCKLIST_HIT')) return AttackType.BOTNET;
    return AttackType.BENIGN;
  }

  /** @private reputation increment by severity of the event. */
  reputationDelta(severity) {
    return { INFO: 1, LOW: 3, MEDIUM: 7, HIGH: 12, CRITICAL: 20 }[severity] ?? 1;
  }

  /** @private compact flow representation for the live feed. */
  flowSummary(flow) {
    return {
      flowId: flow.flowId,
      sourceIP: flow.sourceIP,
      destinationIP: flow.destinationIP,
      destinationPort: flow.destinationPort,
      protocol: flow.protocol,
      packetCount: flow.features?.packetCount,
      byteCount: flow.features?.byteCount,
      timestamp: flow.timestamp,
    };
  }
}

module.exports = { FlowIngestService };
