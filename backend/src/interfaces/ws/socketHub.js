'use strict';

const { Server } = require('socket.io');
const { logger } = require('../../shared/logger');

/**
 * Socket.io real-time hub. Authenticates the handshake with the same JWT access token
 * as the REST API, places clients into rooms, and relays EventBus domain events to
 * subscribers. The application layer never imports Socket.io — it only emits events on
 * the bus, which this hub forwards. CRITICAL alerts are pushed to everyone immediately.
 *
 * Rooms: `traffic`, `alerts`, `predictions`. Clients subscribe via the `subscribe` event.
 */
function attachSocketHub(server, { tokenService, events }) {
  const io = new Server(server, {
    cors: { origin: true, credentials: true },
    path: '/socket.io',
  });

  // Handshake auth middleware.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(new Error('Missing token'));
      const payload = tokenService.verifyAccessToken(token);
      socket.data.user = { id: payload.sub, role: payload.role, email: payload.email };
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    logger.debug({ user: socket.data.user?.email }, 'WS client connected');
    socket.join('alerts'); // everyone gets alerts by default

    socket.on('subscribe', ({ rooms } = {}) => {
      if (!Array.isArray(rooms)) return;
      for (const room of rooms) {
        if (['traffic', 'alerts', 'predictions'].includes(room)) socket.join(room);
      }
    });

    socket.on('unsubscribe', ({ rooms } = {}) => {
      if (!Array.isArray(rooms)) return;
      for (const room of rooms) socket.leave(room);
    });

    socket.on('disconnect', () => logger.debug('WS client disconnected'));
  });

  // ── Bridge EventBus → Socket.io rooms ─────────────────────
  events.on('flow:new', (payload) => io.to('traffic').emit('flow:new', payload));
  events.on('prediction:new', (payload) => io.to('predictions').emit('prediction:new', payload));
  events.on('alert:new', (payload) => io.to('alerts').emit('alert:new', payload));
  events.on('alert:critical', (payload) => io.emit('alert:critical', payload)); // priority broadcast
  events.on('stats:update', (payload) => io.emit('stats:update', payload));

  return io;
}

module.exports = { attachSocketHub };
