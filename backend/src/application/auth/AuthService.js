'use strict';

const argon2 = require('argon2');
const { Role } = require('../../domain/enums');
const {
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
} = require('../../shared/errors');

/**
 * Authentication use cases. Orchestrates the user repository + token service.
 * Dependencies are injected via the constructor (composition root wires them).
 */
class AuthService {
  /**
   * @param {{ userRepository: import('../../infrastructure/persistence/UserRepository').UserRepository,
   *           tokenService: import('./TokenService').TokenService }} deps
   */
  constructor({ userRepository, tokenService }) {
    this.users = userRepository;
    this.tokens = tokenService;
  }

  /**
   * Register a user. The very first user may bootstrap as admin without auth; every
   * subsequent registration requires an admin actor (enforced at the route layer, but
   * re-checked here defensively).
   */
  async register({ name, email, password, role }, actor) {
    const userCount = await this.users.count({});
    const isBootstrap = userCount === 0;

    if (!isBootstrap && (!actor || actor.role !== Role.ADMIN)) {
      throw new ForbiddenError('Only an admin can create users');
    }

    const existing = await this.users.findByEmail(email);
    if (existing) throw new ConflictError('Email already registered');

    const passwordHash = await argon2.hash(password);
    const assignedRole = isBootstrap ? Role.ADMIN : role ?? Role.VIEWER;

    const user = await this.users.create({ name, email, passwordHash, role: assignedRole });
    return this.sanitize(user);
  }

  async login({ email, password }) {
    const user = await this.users.findByEmail(email);
    if (!user) throw new UnauthorizedError('Invalid credentials');

    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) throw new UnauthorizedError('Invalid credentials');

    return this.issueSession(user);
  }

  async refresh({ refreshToken }) {
    if (!refreshToken) throw new UnauthorizedError('Missing refresh token');
    const tokenHash = this.tokens.hashRefreshToken(refreshToken);

    // The token payload is opaque; we locate the owning user by stored hash.
    const user = await this.users.findOne({ 'refreshTokens.tokenHash': tokenHash });
    if (!user) throw new UnauthorizedError('Invalid refresh token');

    const stored = user.refreshTokens.find((t) => t.tokenHash === tokenHash);
    if (!stored || new Date(stored.expiresAt) < new Date()) {
      await this.users.removeRefreshToken(user.id, tokenHash);
      throw new UnauthorizedError('Expired refresh token');
    }

    // Rotation: invalidate the used token, issue a fresh pair.
    const next = this.tokens.issueRefreshToken();
    await this.users.replaceRefreshToken(user.id, tokenHash, {
      tokenHash: next.tokenHash,
      expiresAt: next.expiresAt,
      createdAt: new Date(),
    });

    return {
      accessToken: this.tokens.signAccessToken(user),
      refreshToken: next.token,
      user: this.sanitize(user),
    };
  }

  async logout(userId, refreshToken) {
    if (!refreshToken) return;
    await this.users.removeRefreshToken(userId, this.tokens.hashRefreshToken(refreshToken));
  }

  async me(userId) {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    return this.sanitize(user);
  }

  /** @private issue access + refresh and persist the refresh hash. */
  async issueSession(user) {
    const refresh = this.tokens.issueRefreshToken();
    await this.users.addRefreshToken(user.id, {
      tokenHash: refresh.tokenHash,
      expiresAt: refresh.expiresAt,
      createdAt: new Date(),
    });
    return {
      accessToken: this.tokens.signAccessToken(user),
      refreshToken: refresh.token,
      user: this.sanitize(user),
    };
  }

  /** @private strip secrets from a user domain object. */
  sanitize(user) {
    return { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
  }
}

module.exports = { AuthService };
