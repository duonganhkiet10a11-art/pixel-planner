import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import type { ChatMessage, UserSetting } from '@prisma/client';
import { isAllowedOrigin } from './security';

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

  io.on('connection', (socket) => {
    console.log(`[socket.io] Client connected: ${socket.id}`);
    io?.emit('sync:online_count', { count: io.engine.clientsCount });

    socket.on('disconnect', (reason) => {
      console.log(`[socket.io] Client disconnected: ${socket.id} (${reason})`);
      io?.emit('sync:online_count', { count: io.engine.clientsCount });
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitTasksSync(
  action: TasksSyncPayload['action'],
  taskId?: string
): void {
  if (!io) return;
  const payload: TasksSyncPayload = {
    action,
    taskId,
    timestamp: new Date().toISOString(),
  };
  io.emit('sync:tasks', payload);
}

export function emitSettingsSync(settings: UserSetting): void {
  if (!io) return;
  io.emit('sync:settings', settings);
}

export function emitNewAiMessage(message: ChatMessage): void {
  if (!io) return;
  io.emit('ai:new_message', message);
}

export function emitAiMessagesCleared(): void {
  if (!io) return;
  io.emit('ai:messages_cleared', { timestamp: new Date().toISOString() });
}

export interface TasksMutatedPayload {
  action: string;
  executedActions: Array<{ tool: string; summary: string; affectedTaskIds: string[] }>;
  agentTrace: Array<{ step: number; phase: string; detail: string; durationMs?: number }>;
  undoAvailable: boolean;
  timestamp: string;
}

export function emitTasksMutated(
  payload: Omit<TasksMutatedPayload, 'timestamp'>
): void {
  if (!io) return;
  const full: TasksMutatedPayload = {
    ...payload,
    timestamp: new Date().toISOString(),
  };
  io.emit('tasks:mutated', full);
  emitTasksSync('updated');
}
