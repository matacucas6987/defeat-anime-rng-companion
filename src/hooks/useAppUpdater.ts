import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppVersionManifest } from '../types/database';
import { soundEngine } from '../audio/soundEngine';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'updating'
  | 'offline'
  | 'portable';

const CURRENT_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.3.0-dev';
const CURRENT_BUILT_AT = typeof __APP_BUILT_AT__ !== 'undefined' ? __APP_BUILT_AT__ : new Date().toISOString();

export function useAppUpdater() {
  const isPortable = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const [status, setStatus] = useState<UpdateStatus>(() =>
    isPortable ? 'portable' : typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle',
  );
  const [remoteManifest, setRemoteManifest] = useState<AppVersionManifest | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const alertedRef = useRef(false);

  const markUpdateFound = useCallback((manifest?: AppVersionManifest | null, worker?: ServiceWorker | null) => {
    if (manifest) setRemoteManifest(manifest);
    if (worker) setWaitingWorker(worker);
    setStatus('update-available');
    setDismissed(false);
    if (!alertedRef.current) {
      alertedRef.current = true;
      soundEngine.playWarning();
    }
  }, []);

  const checkForUpdates = useCallback(
    async (manual = false): Promise<UpdateStatus> => {
      if (isPortable) {
        setStatus('portable');
        return 'portable';
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('offline');
        return 'offline';
      }

      setStatus('checking');
      try {
        let foundWorker: ServiceWorker | null = null;

        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            if (reg.waiting) {
              foundWorker = reg.waiting;
            } else {
              await reg.update().catch(() => undefined);
              if (reg.waiting) foundWorker = reg.waiting;
            }
          }
        }

        let manifest: AppVersionManifest | null = null;
        try {
          const res = await fetch(`./version.json?t=${Date.now()}`, {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache' },
          });
          if (res.ok) {
            const json = (await res.json()) as AppVersionManifest;
            if (json && typeof json.version === 'string') {
              manifest = json;
            }
          }
        } catch {
          // Completely silent when offline or blocked; never disturb offline UX
        }

        setLastCheckedAt(new Date().toISOString());

        const versionChanged = Boolean(manifest && manifest.version && manifest.version !== CURRENT_VERSION);
        if (foundWorker || versionChanged) {
          markUpdateFound(manifest, foundWorker);
          return 'update-available';
        }

        setStatus('up-to-date');
        if (manual) soundEngine.playChime();
        return 'up-to-date';
      } catch {
        setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle');
        return 'offline';
      }
    },
    [isPortable, markUpdateFound],
  );

  // Silent startup check + Service Worker updatefound listener + automatic check upon reconnecting
  useEffect(() => {
    if (isPortable || typeof window === 'undefined') return;

    let mounted = true;
    let regRef: ServiceWorkerRegistration | null = null;

    const onUpdateFound = () => {
      const installing = regRef?.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (!mounted) return;
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          markUpdateFound(null, installing);
        }
      });
    };

    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (!mounted || !reg) return;
          regRef = reg;
          if (reg.waiting) {
            markUpdateFound(null, reg.waiting);
          }
          reg.addEventListener('updatefound', onUpdateFound);
        })
        .catch(() => undefined);
    }

    if (navigator.onLine) {
      const timer = window.setTimeout(() => {
        if (mounted) void checkForUpdates(false);
      }, 1800);
      return () => {
        mounted = false;
        window.clearTimeout(timer);
        regRef?.removeEventListener('updatefound', onUpdateFound);
      };
    }

    return () => {
      mounted = false;
      regRef?.removeEventListener('updatefound', onUpdateFound);
    };
  }, [isPortable, checkForUpdates, markUpdateFound]);

  useEffect(() => {
    if (isPortable || typeof window === 'undefined') return;
    const onOnline = () => {
      void checkForUpdates(false);
    };
    const onOffline = () => {
      setStatus((prev) => (prev === 'update-available' ? prev : 'offline'));
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [isPortable, checkForUpdates]);

  const applyUpdate = useCallback(async () => {
    if (isPortable) return;
    soundEngine.playRngBurst('high');
    setStatus('updating');

    try {
      // 1. If a waiting Service Worker exists, ask it to take over cleanly (never wipes localStorage or IndexedDB)
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        const targetWorker = waitingWorker || reg?.waiting;
        if (targetWorker) {
          await new Promise<void>((resolve) => {
            const onCtrl = () => {
              navigator.serviceWorker.removeEventListener('controllerchange', onCtrl);
              resolve();
            };
            navigator.serviceWorker.addEventListener('controllerchange', onCtrl);
            targetWorker.postMessage({ type: 'SKIP_WAITING' });
            window.setTimeout(resolve, 1800);
          });
        } else if (reg) {
          await reg.update().catch(() => undefined);
        }
      }

      // 2. Clear only HTTP static shell caches so fresh index/assets download cleanly (user data in localStorage & IDB is untouched!)
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // proceed to reload cleanly
    }

    window.location.reload();
  }, [isPortable, waitingWorker]);

  return {
    status,
    currentVersion: CURRENT_VERSION,
    currentBuiltAt: CURRENT_BUILT_AT,
    remoteManifest,
    updateAvailable: status === 'update-available',
    dismissed,
    lastCheckedAt,
    isPortable,
    dismiss: () => setDismissed(true),
    checkForUpdates,
    applyUpdate,
  };
}
