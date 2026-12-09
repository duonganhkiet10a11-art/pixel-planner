import http from 'node:http';
import https from 'node:https';

export interface BlockedEgressEvent {
  timestamp: string;
  target: string;
  transport: 'fetch' | 'http' | 'https';
  code: 'OFFLINE_LOCK_EGRESS_BLOCKED';
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]', 'host.docker.internal']);

let offlineLockActive = false;
let firewallInstalled = false;
let blockedCount = 0;
const auditLog: BlockedEgressEvent[] = [];

export function isLoopbackTarget(rawUrlOrHost: string): boolean {
  const trimmed = rawUrlOrHost.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const u = new URL(trimmed.includes('://') ? trimmed : `http://${trimmed}`);
    const host = u.hostname.toLowerCase();
    return LOOPBACK_HOSTS.has(host) || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
  } catch {
    return LOOPBACK_HOSTS.has(trimmed.toLowerCase());
  }
}

function createBlockedError(target: string, transport: 'fetch' | 'http' | 'https'): Error {
  blockedCount += 1;
  auditLog.unshift({
    timestamp: new Date().toISOString(),
    target: target.slice(0, 180),
    transport,
    code: 'OFFLINE_LOCK_EGRESS_BLOCKED',
  });
  if (auditLog.length > 50) auditLog.length = 50;
  const err = new Error(`OFFLINE_LOCK_EGRESS_BLOCKED: Blocked outbound ${transport} request to ${target}`) as Error & { code?: string };
  err.code = 'OFFLINE_LOCK_EGRESS_BLOCKED';
  return err;
}

function resolveNodeRequestTarget(input: unknown, defaultProto: 'http' | 'https'): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  if (input && typeof input === 'object') {
    const opts = input as http.RequestOptions;
    if (opts.socketPath) return 'http://localhost/unix-socket';
    const host = opts.hostname || opts.host || 'localhost';
    const port = opts.port ? `:${opts.port}` : '';
    const pathPart = opts.path || '/';
    return `${defaultProto}://${host}${port}${pathPart}`;
  }
  return `${defaultProto}://unknown`;
}

export function setOfflineLockState(active: boolean): void {
  offlineLockActive = active;
}

export function isOfflineLockActive(): boolean {
  return offlineLockActive;
}

export function getFirewallStatus() {
  return {
    active: offlineLockActive,
    installed: firewallInstalled,
    outboundBytes: 0,
    blockedCount,
    auditLog: auditLog.slice(0, 20),
  };
}

export function resetFirewallStats(): void {
  blockedCount = 0;
  auditLog.length = 0;
}

export function installOfflineEgressFirewall(): void {
  if (firewallInstalled) return;
  firewallInstalled = true;

  const origFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const target = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (offlineLockActive && !isLoopbackTarget(target)) {
      throw createBlockedError(target, 'fetch');
    }
    return origFetch(input, init);
  };

  const wrapNodeHttp = (mod: typeof http | typeof https, proto: 'http' | 'https') => {
    const origRequest = mod.request.bind(mod);
    const origGet = mod.get.bind(mod);

    (mod as { request: unknown }).request = (...args: unknown[]) => {
      const target = resolveNodeRequestTarget(args[0], proto);
      if (offlineLockActive && !isLoopbackTarget(target)) {
        throw createBlockedError(target, proto);
      }
      return (origRequest as (...a: unknown[]) => http.ClientRequest)(...args);
    };

    (mod as { get: unknown }).get = (...args: unknown[]) => {
      const target = resolveNodeRequestTarget(args[0], proto);
      if (offlineLockActive && !isLoopbackTarget(target)) {
        throw createBlockedError(target, proto);
      }
      return (origGet as (...a: unknown[]) => http.ClientRequest)(...args);
    };
  };

  wrapNodeHttp(http, 'http');
  wrapNodeHttp(https, 'https');
}
