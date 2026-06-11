'use strict';

/**
 * Typed application errors. Anything thrown as an AppError is treated as an expected,
 * client-facing failure and mapped to its HTTP status by the central error handler.
 * Everything else is treated as an unexpected 500 and logged with full stack.
 */
class AppError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Bad request', details) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

class ValidationError extends AppError {
  constructor(details, message = 'Validation failed') {
    super(422, 'VALIDATION_ERROR', message, details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(401, 'UNAUTHORIZED', message);
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(403, 'FORBIDDEN', message);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
  }
}

class ConflictError extends AppError {
  constructor(message = 'Conflict', details) {
    super(409, 'CONFLICT', message, details);
  }
}

class ServiceUnavailableError extends AppError {
  constructor(message = 'Upstream service unavailable', details) {
    super(503, 'SERVICE_UNAVAILABLE', message, details);
  }
}

module.exports = {
  AppError,
  BadRequestError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ServiceUnavailableError,
};
