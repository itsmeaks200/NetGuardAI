'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { AttackType, Severity, Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');

const reportQuery = z.object({
  attackType: z.nativeEnum(AttackType).optional(),
  severity: z.nativeEnum(Severity).optional(),
  sourceIP: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  format: z.enum(['json', 'csv']).default('json'),
  limit: z.coerce.number().optional(),
});

const CSV_COLUMNS = ['timestamp', 'sourceIP', 'attackType', 'severity', 'threatScore', 'confidence'];

function toCsv(rows) {
  const header = CSV_COLUMNS.join(',');
  const body = rows
    .map((r) => CSV_COLUMNS.map((c) => JSON.stringify(r[c] ?? '')).join(','))
    .join('\n');
  return `${header}\n${body}`;
}

function reportsRoutes({ predictionRepository, mlReportsProvider, authenticate, authorize }) {
  const router = Router();
  router.use(authenticate, authorize(Role.VIEWER));

  router.get(
    '/',
    validate({ query: reportQuery }),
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

      const { items } = await predictionRepository.find(filter, { limit: q.limit ?? 1000, sort: { timestamp: -1 } });

      if (q.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="netguard-report.csv"');
        return res.send(toCsv(items));
      }
      res.json({ items, count: items.length });
    }),
  );

  // Stored model evaluation reports (metrics, confusion matrix, ROC) from ML service.
  router.get(
    '/models',
    asyncHandler(async (_req, res) => {
      res.json(await mlReportsProvider());
    }),
  );

  return router;
}

module.exports = { reportsRoutes };
