'use strict';

const { Router } = require('express');
const { Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { NotFoundError } = require('../../../shared/errors');

function threatIntelRoutes({ threatIntelRepository, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate, authorize(Role.VIEWER));

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const limit = Math.min(200, Number(req.query.limit) || 50);
      res.json({ items: await threatIntelRepository.topOffenders(limit) });
    }),
  );

  router.get(
    '/offenders',
    asyncHandler(async (_req, res) => {
      res.json({ items: await threatIntelRepository.topOffenders(20) });
    }),
  );

  router.get(
    '/:ip',
    asyncHandler(async (req, res) => {
      const profile = await threatIntelRepository.findByIP(req.params.ip);
      if (!profile) throw new NotFoundError('No intelligence for this IP');
      res.json(profile);
    }),
  );

  return router;
}

module.exports = { threatIntelRoutes };
