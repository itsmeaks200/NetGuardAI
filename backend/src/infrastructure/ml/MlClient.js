'use strict';

const axios = require('axios');
const { config } = require('../../shared/config');
const { logger } = require('../../shared/logger');

/**
 * HTTP client for the Python FastAPI ensemble service. Fails soft: on timeout/error it
 * returns null so the caller can fall back to rule-only scoring rather than dropping the
 * flow. Keeps a short timeout to protect the ingest path.
 */
class MlClient {
  constructor() {
    this.http = axios.create({
      baseURL: config.ml.url,
      timeout: config.ml.timeoutMs,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  /** @returns {Promise<{attackType,confidence,modelProbs,votingMode}|null>} */
  async predict(features, requestId) {
    try {
      const { data } = await this.http.post(
        '/predict',
        { features },
        { headers: requestId ? { 'X-Request-Id': requestId } : {} },
      );
      return data;
    } catch (err) {
      logger.warn({ err: err.message }, 'ML predict failed — falling back to rule-only');
      return null;
    }
  }

  /** @returns {Promise<{topFeatures:Array<{feature,contribution}>}|null>} */
  async explain(features, requestId) {
    try {
      const { data } = await this.http.post(
        '/explain',
        { features },
        { headers: requestId ? { 'X-Request-Id': requestId } : {} },
      );
      return data;
    } catch (err) {
      logger.warn({ err: err.message }, 'ML explain failed');
      return null;
    }
  }

  async health() {
    try {
      const { data } = await this.http.get('/health');
      return data;
    } catch {
      return null;
    }
  }
}

module.exports = { MlClient };
