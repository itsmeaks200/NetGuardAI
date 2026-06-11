'use strict';

/**
 * Composition root (manual dependency injection). Instantiates repositories, engines,
 * and services once and wires them together. This is the single place that knows
 * concrete implementations; everything else receives dependencies via constructor
 * params, keeping the rest of the codebase decoupled and testable.
 */
const { redis } = require('./infrastructure/cache/redis');
const { logger } = require('./shared/logger');

// Repositories
const { UserRepository } = require('./infrastructure/persistence/UserRepository');
const { FlowRepository } = require('./infrastructure/persistence/FlowRepository');
const { PredictionRepository } = require('./infrastructure/persistence/PredictionRepository');
const { AlertRepository } = require('./infrastructure/persistence/AlertRepository');
const { RuleRepository } = require('./infrastructure/persistence/RuleRepository');
const { ThreatIntelRepository } = require('./infrastructure/persistence/ThreatIntelRepository');
const { SecurityEventRepository } = require('./infrastructure/persistence/SecurityEventRepository');
const { FilterPolicyRepository } = require('./infrastructure/persistence/FilterPolicyRepository');

// Infrastructure clients
const { MlClient } = require('./infrastructure/ml/MlClient');

// Application services / engines
const { TokenService } = require('./application/auth/TokenService');
const { AuthService } = require('./application/auth/AuthService');
const { EventBus } = require('./application/events/EventBus');
const { RuleEngine } = require('./application/rules/RuleEngine');
const { FilteringEngine } = require('./application/filtering/FilteringEngine');
const { ThreatScoringEngine } = require('./application/scoring/ThreatScoringEngine');
const { AlertManager } = require('./application/alerts/AlertManager');
const { FlowIngestService } = require('./application/pipeline/FlowIngestService');
const { AnalyticsService } = require('./application/analytics/AnalyticsService');
const { SearchService } = require('./application/search/SearchService');

const { makeAuthenticate, authorize } = require('./interfaces/http/middleware/auth');

function buildContainer() {
  // ── Repositories ──────────────────────────────────────────
  const userRepository = new UserRepository();
  const flowRepository = new FlowRepository();
  const predictionRepository = new PredictionRepository();
  const alertRepository = new AlertRepository();
  const ruleRepository = new RuleRepository();
  const threatIntelRepository = new ThreatIntelRepository();
  const securityEventRepository = new SecurityEventRepository();
  const filterPolicyRepository = new FilterPolicyRepository();

  // ── Infra clients + event bus ─────────────────────────────
  const mlClient = new MlClient();
  const events = new EventBus();

  // ── Engines & services ────────────────────────────────────
  const tokenService = new TokenService();
  const authService = new AuthService({ userRepository, tokenService });

  const ruleEngine = new RuleEngine({ ruleRepository });
  const filteringEngine = new FilteringEngine({ filterPolicyRepository, ruleEngine, redis });
  const scoringEngine = new ThreatScoringEngine();
  const alertManager = new AlertManager({ alertRepository, securityEventRepository, redis, events });

  const flowIngestService = new FlowIngestService({
    flowRepository,
    predictionRepository,
    threatIntelRepository,
    securityEventRepository,
    filteringEngine,
    scoringEngine,
    mlClient,
    alertManager,
    events,
    logger,
  });

  const analyticsService = new AnalyticsService({
    flowRepository,
    predictionRepository,
    alertRepository,
    threatIntelRepository,
    redis,
  });
  const searchService = new SearchService({ predictionRepository, flowRepository });

  // Provider for stored ML evaluation reports (exposed via /reports/models).
  const mlReportsProvider = async () => (await mlClient.health()) ?? { status: 'ml-service unreachable' };

  // ── DI-bound HTTP middleware ──────────────────────────────
  const authenticate = makeAuthenticate(tokenService);

  return {
    redis,
    events,
    repositories: {
      userRepository,
      flowRepository,
      predictionRepository,
      alertRepository,
      ruleRepository,
      threatIntelRepository,
      securityEventRepository,
      filterPolicyRepository,
    },
    services: {
      tokenService,
      authService,
      ruleEngine,
      filteringEngine,
      scoringEngine,
      alertManager,
      flowIngestService,
      analyticsService,
      searchService,
      mlClient,
      mlReportsProvider,
    },
    middleware: { authenticate, authorize },
  };
}

module.exports = { buildContainer };
