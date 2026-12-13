import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import type { ChatMessage, UserSetting } from '@prisma/client';
import { isAllowedOrigin, isLocalhostOriginOrHost, timingSafeStringEqual } from './security';
import { LOCAL_GUEST_UID, verifyFirebaseIdToken } from './requestAuth';

let io: SocketIOServer | null = null;

export interface TasksSyncPayload {
  action: 'created' | 'updated' | 'toggled' | 'reordered' | 'deleted';
  taskId?: string;
  timestamp: string;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Socket CORS blocked: ${origin}`));
        }
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
    pingInterval: 20000,
    pingTimeout: 15000,
  });

  io.use(async (socket, next) => {
    try {
      const authPayload = (socket.handshake.auth ?? {}) as { token?: string; pin?: string };
      const rawToken = typeof authPayload.token === 'string' ? authPayload.token.trim() : '';
      if (rawToken) {
        const uid = await verifyFirebaseIdToken(rawToken);
        if (!uid) {
          next(new Error('Unauthorized socket Firebase token'));
          return;
        }
        socket.data.ownerUid = uid;
        next();
        return;
      }

      const configuredPin = process.env.APP_ACCESS_PIN?.trim();
      if (configuredPin) {
        if (typeof authPayload.pin === 'string' && timingSafeStringEqual(authPayload.pin, configuredPin)) {
          socket.data.ownerUid = LOCAL_GUEST_UID;
          next();
          return;
        }
        next(new Error('Unauthorized socket: valid token or access PIN required'));
        return;
      }

      const host = String(socket.handshake.headers.host || '').split(':')[0].toLowerCase();
      if (process.env.RENDER !== 'true' && isLocalhostOriginOrHost(host)) {
        socket.data.ownerUid = LOCAL_GUEST_UID;
        next();
        return;
      }

      next(new Error('Unauthorized socket connection'));
    } catch {
      next(new Error('Socket authentication error'));
    }
  });

  io.on('connection', (socket) => {
    const ownerUid = String(socket.data.ownerUid || LOCAL_GUEST_UID);
    const room = `user:${ownerUid}`;
    void socket.join(room);
    console.log(`[socket.io] Client connected: ${socket.id} (${room})`);

    const emitRoomCount = async () => {
      if (!io) return;
      const sockets = await io.in(room).fetchSockets();
      io.to(room).emit('sync:online_count', { count: sockets.length });
    };
    void emitRoomCount();

    socket.on('disconnect', (reason) => {
      console.log(`[socket.io] Client disconnected: ${socket.id} (${reason})`);
      void emitRoomCount();
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitTasksSync(
  action: TasksSyncPayload['action'],
  taskId?: string,
  ownerUid = LOCAL_GUEST_UID
): void {
  if (!io) return;
  const payload: TasksSyncPayload = {
    action,
    taskId,
    timestamp: new Date().toISOString(),
  };
  io.to(`user:${ownerUid}`).emit('sync:tasks', payload);
}

export function emitSettingsSync(settings: UserSetting, ownerUid = LOCAL_GUEST_UID): void {
  if (!io) return;
  io.to(`user:${ownerUid}`).emit('sync:settings', settings);
}

export function emitNewAiMessage(message: ChatMessage, ownerUid = LOCAL_GUEST_UID): void {
  if (!io) return;
  io.to(`user:${ownerUid}`).emit('ai:new_message', message);
}

export function emitAiMessagesCleared(ownerUid = LOCAL_GUEST_UID): void {
  if (!io) return;
  io.to(`user:${ownerUid}`).emit('ai:messages_cleared', { timestamp: new Date().toISOString() });
}

export interface TasksMutatedPayload {
  action: string;
  executedActions: Array<{ tool: string; summary: string; affectedTaskIds: string[] }>;
  agentTrace: Array<{ step: number; phase: string; detail: string; durationMs?: number }>;
  undoAvailable: boolean;
  timestamp: string;
}

export function emitTasksMutated(
  payload: Omit<TasksMutatedPayload, 'timestamp'>,
  ownerUid = LOCAL_GUEST_UID
): void {
  if (!io) return;
  const full: TasksMutatedPayload = {
    ...payload,
    timestamp: new Date().toISOString(),
  };
  io.to(`user:${ownerUid}`).emit('tasks:mutated', full);
  emitTasksSync('updated', undefined, ownerUid);
}
