import { useEffect } from 'react';
import { getSocket } from '../api/socket';

/**
 * Subscribe to one or more Socket.io rooms and bind event handlers for the lifetime of
 * the component. `handlers` maps event name → callback.
 */
export function useSocket(rooms, handlers) {
  useEffect(() => {
    const socket = getSocket();
    if (rooms?.length) socket.emit('subscribe', { rooms });

    const entries = Object.entries(handlers || {});
    entries.forEach(([event, fn]) => socket.on(event, fn));

    return () => {
      entries.forEach(([event, fn]) => socket.off(event, fn));
      if (rooms?.length) socket.emit('unsubscribe', { rooms });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
