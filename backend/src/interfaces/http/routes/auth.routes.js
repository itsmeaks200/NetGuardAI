'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { Role } = require('../../../domain/enums');
const { asyncHandler } = require('../asyncHandler');
const { validate } = require('../middleware/validate');

const registerSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(200),
  role: z.enum([Role.ADMIN, Role.ANALYST, Role.VIEWER]).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({ refreshToken: z.string().min(1) });

/**
 * Auth routes. Register allows first-user bootstrap (no token); afterwards an admin
 * token is required (re-checked in the service). Login/refresh are public.
 *
 * @param {{ authService, authenticate }} deps
 */
function authRoutes({ authService, authenticate }) {
  const router = Router();

  // Optional auth: attach req.user if a valid token is present, but don't require it,
  // so the bootstrap-admin case works while admins are still authenticated.
  const optionalAuth = (req, res, next) => {
    if (req.headers.authorization) return authenticate(req, res, next);
    next();
  };

  router.post(
    '/register',
    optionalAuth,
    validate({ body: registerSchema }),
    asyncHandler(async (req, res) => {
      const user = await authService.register(req.body, req.user);
      res.status(201).json({ user });
    }),
  );

  router.post(
    '/login',
    validate({ body: loginSchema }),
    asyncHandler(async (req, res) => {
      const session = await authService.login(req.body);
      res.json(session);
    }),
  );

  router.post(
    '/refresh',
    validate({ body: refreshSchema }),
    asyncHandler(async (req, res) => {
      const session = await authService.refresh(req.body);
      res.json(session);
    }),
  );

  router.post(
    '/logout',
    authenticate,
    validate({ body: refreshSchema.partial() }),
    asyncHandler(async (req, res) => {
      await authService.logout(req.user.id, req.body.refreshToken);
      res.status(204).end();
    }),
  );

  router.get(
    '/me',
    authenticate,
    asyncHandler(async (req, res) => {
      res.json({ user: await authService.me(req.user.id) });
    }),
  );

  return router;
}

module.exports = { authRoutes };
