'use strict';

const { Router } = require('express');
const { Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');

function analyticsRoutes({ analyticsService, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate, authorize(Role.VIEWER));

  const window = (req) => (typeof req.query.window === 'string' ? req.query.window : '24h');

  router.get('/overview', asyncHandler(async (req, res) => res.json(await analyticsService.overview(window(req)))));
  router.get('/traffic', asyncHandler(async (req, res) => res.json(await analyticsService.traffic(window(req)))));
  router.get('/threats', asyncHandler(async (req, res) => res.json(await analyticsService.threats(window(req)))));

  return router;
}

module.exports = { analyticsRoutes };
