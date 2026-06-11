'use strict';

const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { config } = require('../../shared/config');
const { UnauthorizedError } = require('../../shared/errors');

/**
 * Issues and verifies JWT access tokens and opaque rotating refresh tokens.
 * Refresh tokens are random strings; only their SHA-256 hash is stored, so a DB leak
 * does not expose usable tokens. Rotation: each refresh consumes the old token's hash
 * and stores a new one.
 */
class TokenService {
  signAccessToken(user) {
    return jwt.sign({ sub: user.id, role: user.role, email: user.email }, config.jwt.accessSecret, {
      expiresIn: config.jwt.accessTtl,
    });
  }

  verifyAccessToken(token) {
    try {
      return jwt.verify(token, config.jwt.accessSecret);
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }
  }

  /** Returns { token, tokenHash, expiresAt } — `token` is given to the client, hash stored. */
  issueRefreshToken() {
    const token = crypto.randomBytes(48).toString('base64url');
    return {
      token,
      tokenHash: this.hashRefreshToken(token),
      expiresAt: new Date(Date.now() + config.jwt.refreshTtl * 1000),
    };
  }

  hashRefreshToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}

module.exports = { TokenService };
