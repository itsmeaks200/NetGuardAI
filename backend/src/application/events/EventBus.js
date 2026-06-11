'use strict';

const { EventEmitter } = require('events');

/**
 * Thin in-process event bus (Node EventEmitter). The application layer emits domain
 * events (`flow:new`, `prediction:new`, `alert:new`, `alert:critical`, `stats:update`)
 * without knowing about Socket.io; the real-time layer subscribes and relays to clients.
 * This keeps the application framework-agnostic and makes the transport swappable.
 */
class EventBus extends EventEmitter {}

module.exports = { EventBus };
