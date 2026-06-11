import { io } from 'socket.io-client';
import { tokenStore } from './client';

/**
 * Lazily-created singleton Socket.io connection, authenticated with the JWT access
 * token. Components subscribe to rooms and events via the useSocket hook.
 */
let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(import.meta.env.VITE_WS_URL || '/', {
      path: '/socket.io',
      auth: { token: tokenStore.access },
      transports: ['websocket'],
      autoConnect: true,
    });
  }
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
