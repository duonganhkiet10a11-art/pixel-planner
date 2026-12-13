import { useCallback, useEffect, useRef, useState } from 'react';
import { apiUrl } from '../lib/api';
import { flushOfflineOutbox } from '../utils/offlineOutbox';

export type NetworkConnectionState = 'local_lock' | 'online' | 'waking' | 'offline';

const HEALTH_TIMEOUT_MS = 25_000;
const RETRY_DELAYS_MS = [2000, 4000, 8000, 12000];

/**
 * Separates user-enabled Local Lock, true browser offline (navigator.onLine === false),
 * Render Free Tier cold-start wake-up ('waking'), and confirmed 'online' server state.
 */
export function useNetworkStatus({
  localOnlyLock,
  socketConnected,
}: {
  localOnlyLock: boolean;
  socketConnected: boolean;
}) {
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [healthOk, setHealthOk] = useState<boolean>(socketConnected);
  const [isPinging, setIsPinging] = useState<boolean>(false);
  const retryIdxRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const clearRetry = () => {
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  };

  const pingHealth = useCallback(async () => {
    if (localOnlyLock) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setBrowserOnline(false);
      setHealthOk(false);
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const timeoutId = window.setTimeout(() => ctrl.abort(), HEALTH_TIMEOUT_MS);
    setIsPinging(true);

    try {
      const res = await fetch(apiUrl('/api/health'), {
        method: 'GET',
        cache: 'no-store',
        signal: ctrl.signal,
      });
      if (res.ok) {
        setHealthOk((wasOk) => {
          if (!wasOk && typeof window !== 'undefined') {
            void flushOfflineOutbox();
            window.dispatchEvent(new CustomEvent('pp:network-recovered'));
          }
          return true;
        });
        retryIdxRef.current = 0;
        clearRetry();
        return;
      }
      setHealthOk(false);
    } catch {
      setHealthOk(false);
    } finally {
      window.clearTimeout(timeoutId);
      setIsPinging(false);
    }

    // Schedule gentle auto-retry while Render cold-starts (when browser still has internet)
    if (typeof navigator === 'undefined' || navigator.onLine) {
      const delay = RETRY_DELAYS_MS[Math.min(retryIdxRef.current, RETRY_DELAYS_MS.length - 1)];
      retryIdxRef.current += 1;
      clearRetry();
      retryTimerRef.current = window.setTimeout(() => {
        void pingHealth();
      }, delay);
    }
  }, [localOnlyLock]);

  useEffect(() => {
    if (socketConnected) {
      setHealthOk(true);
      retryIdxRef.current = 0;
      clearRetry();
    }
  }, [socketConnected]);

  useEffect(() => {
    const onOnline = () => {
      setBrowserOnline(true);
      retryIdxRef.current = 0;
      void pingHealth().then(() => {
        void flushOfflineOutbox();
        window.dispatchEvent(new CustomEvent('pp:network-recovered'));
      });
    };
    const onOffline = () => {
      setBrowserOnline(false);
      setHealthOk(false);
      clearRetry();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (!localOnlyLock && !socketConnected) {
      void pingHealth();
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearRetry();
      abortRef.current?.abort();
    };
  }, [localOnlyLock, pingHealth, socketConnected]);

  const status: NetworkConnectionState = localOnlyLock
    ? 'local_lock'
    : !browserOnline
      ? 'offline'
      : socketConnected || healthOk
        ? 'online'
        : 'waking';

  const reconnectNow = useCallback(() => {
    setBrowserOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    retryIdxRef.current = 0;
    void pingHealth();
  }, [pingHealth]);

  return {
    status,
    isConnected: status === 'online',
    isWaking: status === 'waking' || isPinging,
    isOffline: status === 'offline',
    reconnectNow,
  };
}
