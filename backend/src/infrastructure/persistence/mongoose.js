'use strict';

const mongoose = require('mongoose');
const { config } = require('../../shared/config');
const { logger } = require('../../shared/logger');

mongoose.set('strictQuery', true);

async function connectMongo() {
  mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
  mongoose.connection.on('error', (err) => logger.error({ err }, 'MongoDB error'));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10_000 });
}

async function disconnectMongo() {
  await mongoose.connection.close();
  logger.info('MongoDB connection closed');
}

module.exports = { connectMongo, disconnectMongo };
