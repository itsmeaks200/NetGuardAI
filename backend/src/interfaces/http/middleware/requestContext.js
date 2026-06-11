'use strict';

const { randomUUID } = require('crypto');
const { logger } = require('../../../shared/logger');

/**
 * Attaches a correlation id to every request and a child logger that carries it.
 * The id is echoed back via `X-Request-Id` and propagated to downstream services.
 */
function requestContext(req, res, next) {
  const requestId = req.headers['x-request-id'] || randomUUID();
  req.requestId = requestId;
  req.log = logger.child({ requestId });
  res.setHeader('X-Request-Id', requestId);
  next();
}

module.exports = { requestContext };
