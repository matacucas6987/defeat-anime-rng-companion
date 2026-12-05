import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { I18nProvider } from './i18n/I18nContext';
import { GraphicsProvider } from './context/GraphicsContext';
import type { BeforeInstallPromptEvent } from './hooks/usePwaInstall';

// Capture beforeinstallprompt as early as possible so React never misses it
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    window.__darDeferredInstallPrompt = event as BeforeInstallPromptEvent;
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <GraphicsProvider>
        <App />
      </GraphicsProvider>
    </I18nProvider>
  </StrictMode>,
);

const canRegisterSw =
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  import.meta.env.PROD &&
  (window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1');

if (canRegisterSw) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Service worker registration is best-effort for offline caching
    });
  });
}
