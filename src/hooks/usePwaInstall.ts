import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __darDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export const OFFLINE_ZIP_URL = './downloads/Defeat-Anime-RNG-Companion-Offline.zip';
export const OFFLINE_ZIP_FILENAME = 'Defeat-Anime-RNG-Companion-Offline.zip';

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const matchStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches;
  const iosStandalone = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(matchStandalone || iosStandalone);
}

function detectIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function detectAndroid(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent);
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__darDeferredInstallPrompt ?? null : null,
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [offlineZipAvailable, setOfflineZipAvailable] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.protocol !== 'file:';
  });

  const isOfflineFile = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const isIos = detectIos();
  const isAndroid = detectAndroid();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (window.__darDeferredInstallPrompt) {
      setDeferredPrompt(window.__darDeferredInstallPrompt);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEvent;
      window.__darDeferredInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const onAppInstalled = () => {
      window.__darDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayModeChange = () => setIsInstalled(detectStandalone());

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    mq?.addEventListener?.('change', onDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      mq?.removeEventListener?.('change', onDisplayModeChange);
    };
  }, []);

  useEffect(() => {
    if (isOfflineFile || typeof fetch === 'undefined') {
      setOfflineZipAvailable(false);
      return;
    }
    let cancelled = false;
    fetch(OFFLINE_ZIP_URL, { method: 'HEAD' })
      .then((res) => {
        if (!cancelled) setOfflineZipAvailable(res.ok);
      })
      .catch(() => {
        // Keep available state if temporarily offline after load
      });
    return () => {
      cancelled = true;
    };
  }, [isOfflineFile]);

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt ?? window.__darDeferredInstallPrompt ?? null;
    if (!promptEvent) return 'unavailable';
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      window.__darDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  return {
    canPromptNative: Boolean(deferredPrompt),
    isInstalled,
    isOfflineFile,
    isIos,
    isAndroid,
    offlineZipAvailable,
    offlineZipUrl: OFFLINE_ZIP_URL,
    offlineZipFilename: OFFLINE_ZIP_FILENAME,
    triggerInstall,
  };
}
