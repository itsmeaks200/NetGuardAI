'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const { z } = require('zod');

/**
 * Centralized, validated configuration. Fails fast at boot on invalid env so the
 * service never runs in a half-configured state.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BACKEND_PORT: z.coerce.number().default(4000),

  MONGO_URI: z.string().default('mongodb://localhost:27017/netguard'),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  JWT_ACCESS_SECRET: z.string().min(8),
  JWT_REFRESH_SECRET: z.string().min(8),
  JWT_ACCESS_TTL: z.coerce.number().default(900),
  JWT_REFRESH_TTL: z.coerce.number().default(1209600),

  INTERNAL_API_SECRET: z.string().min(8),

  ML_SERVICE_URL: z.string().default('http://localhost:8000'),
  ML_REQUEST_TIMEOUT_MS: z.coerce.number().default(2000),

  SCORE_W_ML: z.coerce.number().default(0.3),
  SCORE_W_RULE: z.coerce.number().default(0.25),
  SCORE_W_REPUTATION: z.coerce.number().default(0.2),
  SCORE_W_ABNORMALITY: z.coerce.number().default(0.15),
  SCORE_W_HISTORY: z.coerce.number().default(0.1),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('❌ Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

const config = {
  env: env.NODE_ENV,
  isProd: env.NODE_ENV === 'production',
  port: env.BACKEND_PORT,
  mongoUri: env.MONGO_URI,
  redisUrl: env.REDIS_URL,
  jwt: {
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTtl: env.JWT_ACCESS_TTL,
    refreshTtl: env.JWT_REFRESH_TTL,
  },
  internalSecret: env.INTERNAL_API_SECRET,
  ml: {
    url: env.ML_SERVICE_URL,
    timeoutMs: env.ML_REQUEST_TIMEOUT_MS,
  },
  scoreWeights: {
    ml: env.SCORE_W_ML,
    rule: env.SCORE_W_RULE,
    reputation: env.SCORE_W_REPUTATION,
    abnormality: env.SCORE_W_ABNORMALITY,
    history: env.SCORE_W_HISTORY,
  },
  logLevel: env.LOG_LEVEL,
};

module.exports = { config };
