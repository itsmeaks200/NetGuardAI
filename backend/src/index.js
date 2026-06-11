'use strict';

const http = require('http');
const { config } = require('./shared/config');
const { logger } = require('./shared/logger');
const { connectMongo, disconnectMongo } = require('./infrastructure/persistence/mongoose');
const { disconnectRedis } = require('./infrastructure/cache/redis');
const { buildContainer } = require('./container');
const { buildApp } = require('./app');
const { attachSocketHub } = require('./interfaces/ws/socketHub');

async function main() {
  await connectMongo();

  const container = buildContainer();
  const app = buildApp(container);
  const server = http.createServer(app);

  // Real-time hub: bridges the application EventBus to authenticated Socket.io clients.
  attachSocketHub(server, {
    tokenService: container.services.tokenService,
    events: container.events,
  });

  server.listen(config.port, () => {
    logger.info(`NetGuard backend listening on :${config.port} (${config.env})`);
  });

  const shutdown = async (signal) => {
    logger.info(`${signal} received, shutting down…`);
    server.close();
    await Promise.allSettled([disconnectMongo(), disconnectRedis()]);
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => logger.error({ reason }, 'Unhandled rejection'));
  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught exception');
    process.exit(1);
  });
}

main().catch((err) => {
  logger.fatal({ err }, 'Fatal startup error');
  process.exit(1);
});
