'use strict';

const pino = require('pino');
const { config } = require('./config');

/**
 * Structured logger. Pretty-prints in development, JSON in production for log
 * aggregation. Child loggers carry a request/correlation id through the request.
 */
const logger = pino({
  level: config.logLevel,
  base: { service: 'netguard-backend' },
  ...(config.isProd
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' },
        },
      }),
});

module.exports = { logger };
