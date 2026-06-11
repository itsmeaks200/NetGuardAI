'use strict';

const IORedis = require('ioredis');
const { config } = require('../../shared/config');
const { logger } = require('../../shared/logger');

/**
 * Shared Redis connection. Used for the response cache, rolling rate-limit counters,
 * live analytics, and as the BullMQ backend. `maxRetriesPerRequest: null` is required
 * by BullMQ; reused here for a single connection across the app.
 */
const redis = new IORedis(config.redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on('connect', () => logger.info('Redis connected'));
redis.on('error', (err) => logger.error({ err }, 'Redis error'));

async function disconnectRedis() {
  await redis.quit();
  logger.info('Redis connection closed');
}

module.exports = { redis, disconnectRedis };
