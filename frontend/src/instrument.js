/* frontend/src/instrument.js */
import * as Sentry from '@sentry/react';
import { Capacitor } from '@capacitor/core';
import { APP_VERSION } from './config/version';

const dsn = String(import.meta.env.VITE_SENTRY_DSN || '').trim();
const isProd = Boolean(import.meta.env.PROD);
const environment = String(
  import.meta.env.VITE_SENTRY_ENVIRONMENT || (isProd ? 'production' : 'development')
).trim();

const platform = Capacitor.isNativePlatform()
  ? `capacitor-${Capacitor.getPlatform()}`
  : typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)')?.matches ||
        window.navigator?.standalone === true)
    ? 'pwa'
    : 'web';

if (dsn) {
  Sentry.init({
    dsn,
    environment,
    release: `profitnessglass-frontend@${APP_VERSION || 'unknown'}`,
    sendDefaultPii: false,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: isProd ? 0.15 : 1.0,
    tracePropagationTargets: [/^\/api/, /^https:\/\/profitnessglass\.es\/api/],
    initialScope: {
      tags: {
        app_platform: platform,
      },
    },
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications.',
    ],
  });
}

export const isSentryEnabled = Boolean(dsn);
export default Sentry;
