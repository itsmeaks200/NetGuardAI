'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { requestContext } = require('./interfaces/http/middleware/requestContext');
const { notFound, errorHandler } = require('./interfaces/http/middleware/errorHandler');
const { buildApiRouter } = require('./interfaces/http/routes');
const { internalRoutes } = require('./interfaces/http/routes/internal.routes');
const { logger } = require('./shared/logger');

/**
 * Builds the Express application. Security headers, CORS, JSON parsing, per-request
 * correlation context, the API router, and finally 404 + centralized error handling
 * (these must be registered last).
 */
function buildApp(container) {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(requestContext);

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  // Service-to-service ingest (shared-secret guarded), mounted outside /api.
  app.use('/internal', internalRoutes({ flowIngestService: container.services.flowIngestService, logger }));

  app.use('/api', buildApiRouter(container));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { buildApp };
