'use strict';

const { AppError } = require('../../../shared/errors');
const { logger } = require('../../../shared/logger');

/** 404 handler for unmatched routes. */
function notFound(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } });
}

/**
 * Centralized error handler. Expected AppErrors are mapped to their status/code.
 * Anything else is an unexpected failure: logged with stack, returned as a generic 500
 * so internals never leak to clients.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const log = req.log ?? logger;

  if (err instanceof AppError) {
    if (err.statusCode >= 500) log.error({ err }, err.message);
    else log.warn({ code: err.code, details: err.details }, err.message);

    return res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
    });
  }

  log.error({ err }, 'Unhandled error');
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
}

module.exports = { notFound, errorHandler };
