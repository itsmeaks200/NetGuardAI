'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');
const { NotFoundError } = require('../../../shared/errors');

const entryBody = z.object({
  ip: z.string().min(1),
  cidr: z.string().optional(),
  reason: z.string().optional(),
  skipMl: z.boolean().optional(),
});

/** Allow/block list management. Mutations invalidate the FilteringEngine policy cache. */
function filtersRoutes({ filterPolicyRepository, filteringEngine, securityEventRepository, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/',
    authorize(Role.ANALYST),
    asyncHandler(async (_req, res) => {
      const [allowlist, blocklist] = await Promise.all([
        filterPolicyRepository.listByType('ALLOWLIST'),
        filterPolicyRepository.listByType('BLOCKLIST'),
      ]);
      res.json({ allowlist, blocklist });
    }),
  );

  const addEntry = (type) =>
    asyncHandler(async (req, res) => {
      const entry = await filterPolicyRepository.create({ ...req.body, type, createdBy: req.user.id });
      filteringEngine.invalidate();
      await securityEventRepository.create({
        eventType: 'POLICY_CHANGE',
        sourceIP: req.body.ip,
        actor: req.user.id,
        description: `${type} entry added: ${req.body.ip}`,
        timestamp: new Date(),
      });
      res.status(201).json(entry);
    });

  router.post('/allowlist', authorize(Role.ADMIN), validate({ body: entryBody }), addEntry('ALLOWLIST'));
  router.post('/blocklist', authorize(Role.ADMIN), validate({ body: entryBody }), addEntry('BLOCKLIST'));

  router.delete(
    '/:id',
    authorize(Role.ADMIN),
    asyncHandler(async (req, res) => {
      const ok = await filterPolicyRepository.deleteById(req.params.id);
      if (!ok) throw new NotFoundError('Filter entry not found');
      filteringEngine.invalidate();
      res.status(204).end();
    }),
  );

  return router;
}

module.exports = { filtersRoutes };
