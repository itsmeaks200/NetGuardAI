'use strict';

const { ValidationError } = require('../../../shared/errors');

/**
 * Boundary validation middleware factory. Validates `body`/`query`/`params` against
 * zod schemas and replaces them with the parsed (coerced) values, so downstream code
 * works with trusted, typed data. Throws ValidationError (422) on failure.
 *
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
function validate(schemas) {
  return (req, _res, next) => {
    try {
      for (const key of ['body', 'query', 'params']) {
        const schema = schemas[key];
        if (!schema) continue;
        const result = schema.safeParse(req[key]);
        if (!result.success) {
          throw new ValidationError(result.error.flatten(), `Invalid request ${key}`);
        }
        // req.query/params are getter-only in some setups; assign defensively.
        if (key === 'body') req.body = result.data;
        else req[`valid${key[0].toUpperCase()}${key.slice(1)}`] = result.data;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { validate };
