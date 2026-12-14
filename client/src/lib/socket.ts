import { io, type Socket } from 'socket.io-client';
import { auth } from '../config/firebase';
import { API_BASE_URL, canAccessProtectedApi } from './api';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    const targetUrl =
      API_BASE_URL ||
      (typeof window !== 'undefined' ? window.location.origin : '/');
    socketInstance = io(targetUrl, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
      auth: (cb) => {
        if (!auth?.currentUser) {
          cb({});
          return;
        }
        void auth.currentUser
          .getIdToken()
          .then((token) => cb(token ? { token } : {}))
          .catch(() => cb({}));
      },
    });
  }
  return socketInstance;
}

export function reconnectAuthenticatedSocket(): void {
  if (!socketInstance) return;
  socketInstance.disconnect();
  if (canAccessProtectedApi()) {
    socketInstance.connect();
  }
}
