'use strict';

const { Router } = require('express');
const { authRoutes } = require('./auth.routes');
const { trafficRoutes } = require('./traffic.routes');
const { predictionsRoutes } = require('./predictions.routes');
const { alertsRoutes } = require('./alerts.routes');
const { rulesRoutes } = require('./rules.routes');
const { filtersRoutes } = require('./filters.routes');
const { threatIntelRoutes } = require('./threatintel.routes');
const { searchRoutes } = require('./search.routes');
const { analyticsRoutes } = require('./analytics.routes');
const { reportsRoutes } = require('./reports.routes');

/**
 * Mounts all public API routers under /api. Each feature router is handed only the
 * dependencies it needs from the container (interface-segregated wiring).
 */
function buildApiRouter(container) {
  const router = Router();
  const r = container.repositories;
  const s = container.services;
  const { authenticate, authorize } = container.middleware;

  router.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

  router.use('/auth', authRoutes({ authService: s.authService, authenticate }));

  router.use('/traffic', trafficRoutes({ flowRepository: r.flowRepository, authenticate, authorize }));

  router.use(
    '/predictions',
    predictionsRoutes({
      predictionRepository: r.predictionRepository,
      scoringEngine: s.scoringEngine,
      mlClient: s.mlClient,
      authenticate,
      authorize,
    }),
  );

  router.use(
    '/alerts',
    alertsRoutes({ alertRepository: r.alertRepository, events: container.events, authenticate, authorize }),
  );

  router.use(
    '/rules',
    rulesRoutes({ ruleRepository: r.ruleRepository, ruleEngine: s.ruleEngine, authenticate, authorize }),
  );

  router.use(
    '/filters',
    filtersRoutes({
      filterPolicyRepository: r.filterPolicyRepository,
      filteringEngine: s.filteringEngine,
      securityEventRepository: r.securityEventRepository,
      authenticate,
      authorize,
    }),
  );

  router.use(
    '/threat-intel',
    threatIntelRoutes({ threatIntelRepository: r.threatIntelRepository, authenticate, authorize }),
  );

  router.use('/search', searchRoutes({ searchService: s.searchService, authenticate, authorize }));

  router.use('/analytics', analyticsRoutes({ analyticsService: s.analyticsService, authenticate, authorize }));

  router.use(
    '/reports',
    reportsRoutes({
      predictionRepository: r.predictionRepository,
      mlReportsProvider: s.mlReportsProvider,
      authenticate,
      authorize,
    }),
  );

  return router;
}

module.exports = { buildApiRouter };
