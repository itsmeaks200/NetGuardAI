'use strict';

/**
 * Wraps an async route handler so rejected promises are forwarded to Express's error
 * handler instead of crashing the process. Keeps controllers free of try/catch noise.
 */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { asyncHandler };
