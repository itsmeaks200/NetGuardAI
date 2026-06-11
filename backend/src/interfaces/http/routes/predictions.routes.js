'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { AttackType, Severity, Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');
const { NotFoundError, ServiceUnavailableError } = require('../../../shared/errors');

const listQuery = z.object({
  attackType: z.nativeEnum(AttackType).optional(),
  severity: z.nativeEnum(Severity).optional(),
  sourceIP: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
});

const predictBody = z.object({ features: z.record(z.number()) });

function predictionsRoutes({ predictionRepository, scoringEngine, mlClient, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/',
    authorize(Role.VIEWER),
    validate({ query: listQuery }),
    asyncHandler(async (req, res) => {
      const q = req.validQuery;
      const filter = {};
      if (q.attackType) filter.attackType = q.attackType;
      if (q.severity) filter.severity = q.severity;
      if (q.sourceIP) filter.sourceIP = q.sourceIP;
      if (q.from || q.to) {
        filter.timestamp = {};
        if (q.from) filter.timestamp.$gte = q.from;
        if (q.to) filter.timestamp.$lte = q.to;
      }
      res.json(await predictionRepository.find(filter, { page: q.page, limit: q.limit, sort: { timestamp: -1 } }));
    }),
  );

  router.get(
    '/:id',
    authorize(Role.VIEWER),
    asyncHandler(async (req, res) => {
      const p = await predictionRepository.findById(req.params.id);
      if (!p) throw new NotFoundError('Prediction not found');
      res.json(p);
    }),
  );

  // Ad-hoc inference: run ML + hybrid scoring on a raw feature vector (no persistence).
  router.post(
    '/predict',
    authorize(Role.ANALYST),
    validate({ body: predictBody }),
    asyncHandler(async (req, res) => {
      const { features } = req.body;
      const ml = await mlClient.predict(features, req.requestId);
      if (!ml) throw new ServiceUnavailableError('ML service unavailable');
      const explanation = await mlClient.explain(features, req.requestId);
      const scored = scoringEngine.compute({ flow: { features }, ml, ruleSeverity: null, reputation: 0 });
      res.json({ ...ml, threatScore: scored.score, severity: scored.severity, shap: explanation });
    }),
  );

  return router;
}

module.exports = { predictionsRoutes };
