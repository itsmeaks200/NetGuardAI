'use strict';

const { ROLE_RANK } = require('../../../domain/enums');
const { config } = require('../../../shared/config');
const { UnauthorizedError, ForbiddenError } = require('../../../shared/errors');

/**
 * Builds the authentication middleware. Verifies the Bearer access token and attaches
 * `req.user = { id, role, email }`. Depends on the injected TokenService.
 */
function makeAuthenticate(tokenService) {
  return (req, _res, next) => {
    try {
      const header = req.headers.authorization || '';
      const [scheme, token] = header.split(' ');
      if (scheme !== 'Bearer' || !token) throw new UnauthorizedError('Missing bearer token');

      const payload = tokenService.verifyAccessToken(token);
      req.user = { id: payload.sub, role: payload.role, email: payload.email };
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Hierarchical RBAC guard. Grants access when the user's role rank meets or exceeds
 * the minimum required role. Use after `authenticate`.
 *
 * @param {string} minRole one of Role.*
 */
function authorize(minRole) {
  return (req, _res, next) => {
    if (!req.user) return next(new UnauthorizedError());
    if (ROLE_RANK[req.user.role] < ROLE_RANK[minRole]) {
      return next(new ForbiddenError(`Requires ${minRole} role or higher`));
    }
    next();
  };
}

/**
 * Guards internal service-to-service endpoints with a shared secret header.
 * Used by the capture-service → backend flow ingest path.
 */
function internalOnly(req, _res, next) {
  if (req.headers['x-internal-secret'] !== config.internalSecret) {
    return next(new ForbiddenError('Internal endpoint'));
  }
  next();
}

module.exports = { makeAuthenticate, authorize, internalOnly };
