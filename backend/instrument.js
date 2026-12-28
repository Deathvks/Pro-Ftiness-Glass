/* backend/instrument.js */
import 'dotenv/config';
import * as Sentry from '@sentry/node';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
let appVersion = 'unknown';
try {
  const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8'));
  if (pkg?.version) appVersion = String(pkg.version);
} catch {}

const dsn = String(process.env.SENTRY_DSN || '').trim();
const environment = String(process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development').trim();
const isProd = environment === 'production';

if (dsn) {
  Sentry.init({
    dsn,
    environment,
    release: `profitnessglass-backend@${appVersion}`,
    sendDefaultPii: false,
    tracesSampleRate: isProd ? 0.15 : 1.0,
    beforeSend(event) {
      if (event?.request?.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.cookie;
        delete event.request.headers['x-sudo-token'];
        delete event.request.headers['x-firebase-appcheck'];
      }
      return event;
    },
  });
}

export const isSentryEnabled = Boolean(dsn);
export default Sentry;
