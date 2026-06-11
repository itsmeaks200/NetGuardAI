'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { AttackType, Severity, AlertStatus, Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');
const { NotFoundError } = require('../../../shared/errors');

const listQuery = z.object({
  severity: z.nativeEnum(Severity).optional(),
  status: z.nativeEnum(AlertStatus).optional(),
  sourceIP: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
});

const createBody = z.object({
  severity: z.nativeEnum(Severity),
  attackType: z.nativeEnum(AttackType).optional(),
  sourceIP: z.string().optional(),
  description: z.string().min(1),
  threatScore: z.number().min(0).max(100).optional(),
});

const statusBody = z.object({ status: z.nativeEnum(AlertStatus) });

function alertsRoutes({ alertRepository, events, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/',
    authorize(Role.VIEWER),
    validate({ query: listQuery }),
    asyncHandler(async (req, res) => {
      const q = req.validQuery;
      const filter = {};
      if (q.severity) filter.severity = q.severity;
      if (q.status) filter.status = q.status;
      if (q.sourceIP) filter.sourceIP = q.sourceIP;
      if (q.from || q.to) {
        filter.timestamp = {};
        if (q.from) filter.timestamp.$gte = q.from;
        if (q.to) filter.timestamp.$lte = q.to;
      }
      res.json(await alertRepository.find(filter, { page: q.page, limit: q.limit, sort: { timestamp: -1 } }));
    }),
  );

  router.post(
    '/',
    authorize(Role.ANALYST),
    validate({ body: createBody }),
    asyncHandler(async (req, res) => {
      const alert = await alertRepository.create({ ...req.body, status: AlertStatus.OPEN, timestamp: new Date() });
      events?.emit('alert:new', alert);
      res.status(201).json(alert);
    }),
  );

  router.patch(
    '/:id/status',
    authorize(Role.ANALYST),
    validate({ body: statusBody }),
    asyncHandler(async (req, res) => {
      const updated = await alertRepository.setStatus(req.params.id, req.body.status);
      if (!updated) throw new NotFoundError('Alert not found');
      res.json(updated);
    }),
  );

  return router;
}

module.exports = { alertsRoutes };
