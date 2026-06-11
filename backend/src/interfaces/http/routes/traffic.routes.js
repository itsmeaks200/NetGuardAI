'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { Protocol, Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');
const { NotFoundError } = require('../../../shared/errors');

const listQuery = z.object({
  sourceIP: z.string().optional(),
  protocol: z.nativeEnum(Protocol).optional(),
  port: z.coerce.number().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
});

function buildFilter(q) {
  const filter = {};
  if (q.sourceIP) filter.sourceIP = q.sourceIP;
  if (q.protocol) filter.protocol = q.protocol;
  if (q.port) filter.destinationPort = q.port;
  if (q.from || q.to) {
    filter.timestamp = {};
    if (q.from) filter.timestamp.$gte = q.from;
    if (q.to) filter.timestamp.$lte = q.to;
  }
  return filter;
}

function trafficRoutes({ flowRepository, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate, authorize(Role.VIEWER));

  router.get(
    '/',
    validate({ query: listQuery }),
    asyncHandler(async (req, res) => {
      const q = req.validQuery;
      const result = await flowRepository.find(buildFilter(q), {
        page: q.page,
        limit: q.limit,
        sort: { timestamp: -1 },
      });
      res.json(result);
    }),
  );

  router.get(
    '/live',
    asyncHandler(async (_req, res) => {
      res.json({ items: await flowRepository.recent(50) });
    }),
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const flow = await flowRepository.findById(req.params.id);
      if (!flow) throw new NotFoundError('Flow not found');
      res.json(flow);
    }),
  );

  return router;
}

module.exports = { trafficRoutes };
