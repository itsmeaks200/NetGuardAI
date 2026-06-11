'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');

const searchQuery = z.object({
  q: z.string().default(''),
  sort: z.string().optional(),
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
});

function searchRoutes({ searchService, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate, authorize(Role.VIEWER));

  router.get(
    '/',
    validate({ query: searchQuery }),
    asyncHandler(async (req, res) => {
      const { q, sort, page, limit } = req.validQuery;
      res.json(await searchService.search(q, { sort, page, limit }));
    }),
  );

  return router;
}

module.exports = { searchRoutes };
