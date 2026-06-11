'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { Severity, Role } = require('../../../domain/enums');
const { OPERATORS } = require('../../../infrastructure/persistence/models/RuleModel');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');
const { NotFoundError } = require('../../../shared/errors');

const conditionSchema = z.object({
  field: z.string().min(1),
  operator: z.enum(OPERATORS),
  value: z.any(),
});

const ruleBody = z.object({
  ruleName: z.string().min(1),
  description: z.string().optional(),
  severity: z.nativeEnum(Severity),
  conditions: z.array(conditionSchema).min(1),
  matchLogic: z.enum(['ALL', 'ANY']).optional(),
  priority: z.number().optional(),
  action: z.enum(['ALERT', 'BLOCK', 'TAG']).optional(),
  enabled: z.boolean().optional(),
});

const toggleBody = z.object({ enabled: z.boolean() });

/** Rule CRUD. Mutations invalidate the RuleEngine cache so changes take effect at once. */
function rulesRoutes({ ruleRepository, ruleEngine, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/',
    authorize(Role.ANALYST),
    asyncHandler(async (_req, res) => {
      res.json(await ruleRepository.find({}, { limit: 200, sort: { priority: 1 } }));
    }),
  );

  router.post(
    '/',
    authorize(Role.ADMIN),
    validate({ body: ruleBody }),
    asyncHandler(async (req, res) => {
      const rule = await ruleRepository.create({ ...req.body, createdBy: req.user.id });
      ruleEngine.invalidate();
      res.status(201).json(rule);
    }),
  );

  router.put(
    '/:id',
    authorize(Role.ADMIN),
    validate({ body: ruleBody.partial() }),
    asyncHandler(async (req, res) => {
      const rule = await ruleRepository.updateById(req.params.id, req.body);
      if (!rule) throw new NotFoundError('Rule not found');
      ruleEngine.invalidate();
      res.json(rule);
    }),
  );

  router.patch(
    '/:id/toggle',
    authorize(Role.ADMIN),
    validate({ body: toggleBody }),
    asyncHandler(async (req, res) => {
      const rule = await ruleRepository.toggle(req.params.id, req.body.enabled);
      if (!rule) throw new NotFoundError('Rule not found');
      ruleEngine.invalidate();
      res.json(rule);
    }),
  );

  router.delete(
    '/:id',
    authorize(Role.ADMIN),
    asyncHandler(async (req, res) => {
      const ok = await ruleRepository.deleteById(req.params.id);
      if (!ok) throw new NotFoundError('Rule not found');
      ruleEngine.invalidate();
      res.status(204).end();
    }),
  );

  return router;
}

module.exports = { rulesRoutes };
