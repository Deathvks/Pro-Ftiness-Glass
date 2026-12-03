/* frontend/src/utils/reportTelemetry.js */
import { Capacitor } from '@capacitor/core';
import { APP_VERSION } from '../config/version';
import useAppStore from '../store/useAppStore';
import { readStoredAppMode } from './appMode';

const MAX_ERROR_LEN = 220;
let lastRuntimeError = null;
let trackerInitialized = false;

const truncateText = (value, maxLen = MAX_ERROR_LEN) => {
  const str = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!str) return '';
  return str.length > maxLen ? `${str.slice(0, maxLen - 3)}...` : str;
};

/**
 * Registra de forma pasiva el último error JS no controlado para adjuntarlo en reportes técnicos.
 */
export function initReportErrorTracker() {
  if (trackerInitialized || typeof window === 'undefined') return;
  trackerInitialized = true;

  window.addEventListener('error', (event) => {
    const message = truncateText(event?.message || event?.error?.message || 'Error inesperado');
    if (!message) return;
    const file = event?.filename ? String(event.filename).split('/').pop() : '';
    const line = event?.lineno ? `:${event.lineno}` : '';
    lastRuntimeError = {
      message,
      source: file ? `${file}${line}` : 'window',
      at: new Date().toISOString(),
    };
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const message = truncateText(reason?.message || (typeof reason === 'string' ? reason : 'Promesa rechazada'));
    if (!message) return;
    lastRuntimeError = {
      message,
      source: 'promise',
      at: new Date().toISOString(),
    };
  });
}

initReportErrorTracker();

const MODE_LABELS = {
  normal: 'Normal',
  cardio: 'Cardio',
  trainer: 'Entrenador',
  admin: 'Admin',
};

const RUNTIME_LABELS = {
  'capacitor-android': 'App Android',
  'capacitor-ios': 'App iOS',
  'expo-android': 'Nativa Android',
  'expo-ios': 'Nativa iOS',
  'expo-web': 'Expo Web',
  pwa: 'PWA instalada',
  web: 'Web',
};

const detectBrowser = (ua = '') => {
  if (!ua) return '';
  if (/EdgA?\/([\d.]+)/i.test(ua)) return `Edge ${RegExp.$1.split('.')[0]}`;
  if (/OPR\/([\d.]+)/i.test(ua)) return `Opera ${RegExp.$1.split('.')[0]}`;
  if (/SamsungBrowser\/([\d.]+)/i.test(ua)) return `Samsung ${RegExp.$1.split('.')[0]}`;
  if (/wv\)/i.test(ua) && /Android/i.test(ua)) return 'Android WebView';
  if (/CriOS\/([\d.]+)/i.test(ua)) return `Chrome iOS ${RegExp.$1.split('.')[0]}`;
  if (/Chrome\/([\d.]+)/i.test(ua)) return `Chrome ${RegExp.$1.split('.')[0]}`;
  if (/Firefox\/([\d.]+)/i.test(ua)) return `Firefox ${RegExp.$1.split('.')[0]}`;
  if (/Version\/([\d.]+).*Safari/i.test(ua)) return `Safari ${RegExp.$1.split('.')[0]}`;
  if (/Safari/i.test(ua)) return 'Safari';
  if (/ProFitnessGlass/i.test(ua)) return 'React Native';
  return '';
};

const detectOs = (ua = '', platform = '', osVersion = '') => {
  const versionSuffix = osVersion ? ` ${osVersion}` : '';
  if (/Android\s*([\d.]+)?/i.test(ua) || /^android$/i.test(platform)) {
    const ver = RegExp.$1 || osVersion;
    return ver ? `Android ${ver}` : 'Android';
  }
  if (/iPhone|iPad|iPod/i.test(ua) || /^ios$/i.test(platform)) {
    const match = ua.match(/OS\s([\d_]+)/i);
    const ver = match ? match[1].replace(/_/g, '.') : osVersion;
    return ver ? `iOS ${ver}` : 'iOS';
  }
  if (/Windows NT 10/i.test(ua)) return 'Windows 10/11';
  if (/Windows/i.test(ua) || /^win/i.test(platform)) return `Windows${versionSuffix}`;
  if (/Mac OS X|Macintosh/i.test(ua) || /^mac/i.test(platform)) return 'macOS';
  if (/Linux/i.test(ua) || /^linux/i.test(platform)) return 'Linux';
  return platform && platform !== 'unknown' ? platform : '';
};

const extractRoute = (routeValue, urlValue) => {
  if (typeof routeValue === 'string' && routeValue.trim()) {
    return routeValue.trim();
  }
  if (typeof urlValue === 'string' && urlValue.trim()) {
    try {
      const parsed = new URL(urlValue);
      return `${parsed.pathname}${parsed.search}` || '/';
    } catch {
      return urlValue.trim();
    }
  }
  return '';
};

/**
 * Recopila telemetría técnica legible desde Web, PWA o Capacitor.
 */
export function collectWebReportTelemetry() {
  const isCapacitorNative = typeof Capacitor?.isNativePlatform === 'function' && Capacitor.isNativePlatform();
  const capPlatform = isCapacitorNative && typeof Capacitor?.getPlatform === 'function' ? Capacitor.getPlatform() : '';
  const isStandalone = typeof window !== 'undefined' && (
    window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true
  );

  let runtime = 'web';
  if (isCapacitorNative && capPlatform) runtime = `capacitor-${capPlatform}`;
  else if (isStandalone) runtime = 'pwa';

  let userProfile = null;
  try {
    userProfile = useAppStore.getState()?.userProfile || null;
  } catch {
    userProfile = null;
  }

  let theme = 'system';
  let accent = '';
  try {
    theme = localStorage.getItem('theme') || 'system';
    accent = localStorage.getItem('accent') || '';
  } catch {
    // Ignorar errores de acceso a almacenamiento
  }

  const route = typeof window !== 'undefined'
    ? `${window.location.pathname || '/'}${window.location.search || ''}`
    : '';

  return {
    appVersion: APP_VERSION,
    runtime,
    platform: typeof navigator !== 'undefined' ? (navigator.platform || 'unknown') : 'unknown',
    userAgent: typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '',
    language: typeof navigator !== 'undefined' ? (navigator.language || 'es') : 'es',
    screenSize: typeof window !== 'undefined' && window.screen ? `${window.screen.width}x${window.screen.height}` : '',
    viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '',
    pixelRatio: typeof window !== 'undefined' && window.devicePixelRatio ? Number(Number(window.devicePixelRatio).toFixed(2)) : undefined,
    route,
    url: typeof window !== 'undefined' ? window.location.href : '',
    theme,
    accent: accent || undefined,
    appMode: readStoredAppMode(userProfile),
    online: typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true,
    capturedAt: new Date().toISOString(),
    ...(lastRuntimeError ? { lastError: lastRuntimeError } : {}),
  };
}

/**
 * Normaliza y resume la telemetría técnica de un reporte (nuevo o heredado).
 */
export function parseReportTelemetry(rawDeviceInfo) {
  let info = rawDeviceInfo;
  if (typeof rawDeviceInfo === 'string') {
    const trimmed = rawDeviceInfo.trim();
    if (!trimmed) return null;
    try {
      info = JSON.parse(trimmed);
    } catch {
      return {
        raw: { text: trimmed },
        isMobile: /mobile|android|iphone|ipad/i.test(trimmed),
        runtimeLabel: '',
        osLabel: '',
        browserLabel: '',
        appVersion: '',
        routeLabel: '',
        screenLabel: '',
        themeLabel: '',
        modeLabel: '',
        language: '',
        online: null,
        lastError: null,
        userAgent: trimmed,
        capturedAt: '',
        deviceModel: '',
        chips: [{ key: 'legacy', kind: 'device', label: truncateText(trimmed, 80) }],
      };
    }
  }

  if (!info || typeof info !== 'object') return null;

  const ua = typeof info.userAgent === 'string' ? info.userAgent : '';
  const platform = typeof info.platform === 'string' ? info.platform : '';
  const osVersion = typeof info.osVersion === 'string' ? info.osVersion : '';
  const osLabel = detectOs(ua, platform, osVersion);
  const browserLabel = detectBrowser(ua);

  const runtimeKey = typeof info.runtime === 'string' ? info.runtime.toLowerCase() : '';
  const runtimeLabel = RUNTIME_LABELS[runtimeKey]
    || (runtimeKey ? runtimeKey : (/wv\)|ProFitnessGlass/i.test(ua) ? 'App' : ''));

  const isMobile = Boolean(
    /android|ios|mobile|capacitor|expo/i.test(`${runtimeKey} ${platform} ${ua}`)
  );

  const appVersion = info.appVersion ? `v${String(info.appVersion).replace(/^v/i, '')}` : '';
  const routeLabel = extractRoute(info.route, info.url);

  const screen = typeof info.screenSize === 'string' && info.screenSize !== 'unknown' ? info.screenSize : '';
  const viewport = typeof info.viewport === 'string' ? info.viewport : '';
  const dpr = info.pixelRatio && Number(info.pixelRatio) > 1 ? `@${info.pixelRatio}x` : '';
  let screenLabel = '';
  if (screen && viewport && screen !== viewport) {
    screenLabel = `${viewport} (pant. ${screen}${dpr ? ` ${dpr}` : ''})`;
  } else if (viewport || screen) {
    screenLabel = `${viewport || screen}${dpr ? ` ${dpr}` : ''}`;
  }

  const themeParts = [];
  if (info.theme) themeParts.push(String(info.theme));
  if (info.accent) themeParts.push(String(info.accent));
  const themeLabel = themeParts.length ? `Tema ${themeParts.join(' · ')}` : '';

  const modeKey = typeof info.appMode === 'string' ? info.appMode.toLowerCase() : '';
  const modeLabel = modeKey ? `Modo ${MODE_LABELS[modeKey] || modeKey}` : '';

  const language = typeof info.language === 'string' ? info.language : '';
  const online = typeof info.online === 'boolean' ? info.online : null;
  const deviceModel = typeof info.deviceModel === 'string' ? info.deviceModel : '';
  const capturedAt = typeof info.capturedAt === 'string' ? info.capturedAt : '';
  const lastError = info.lastError && typeof info.lastError === 'object' && info.lastError.message
    ? {
        message: String(info.lastError.message),
        source: info.lastError.source ? String(info.lastError.source) : '',
        at: info.lastError.at ? String(info.lastError.at) : '',
      }
    : null;

  const chips = [];
  if (appVersion) chips.push({ key: 'version', kind: 'version', label: appVersion, tone: 'accent' });
  const envJoined = [runtimeLabel, osLabel, browserLabel].filter(Boolean).join(' · ');
  if (envJoined) chips.push({ key: 'env', kind: isMobile ? 'mobile' : 'desktop', label: envJoined });
  if (deviceModel) chips.push({ key: 'model', kind: 'device', label: deviceModel });
  if (routeLabel) chips.push({ key: 'route', kind: 'route', label: routeLabel });
  if (screenLabel) chips.push({ key: 'screen', kind: 'screen', label: screenLabel });
  if (modeLabel) chips.push({ key: 'mode', kind: 'mode', label: modeLabel });
  if (themeLabel) chips.push({ key: 'theme', kind: 'theme', label: themeLabel });
  if (online === false) chips.push({ key: 'offline', kind: 'offline', label: 'Sin conexión', tone: 'warning' });
  if (language) chips.push({ key: 'lang', kind: 'lang', label: language });

  return {
    raw: info,
    isMobile,
    runtimeLabel,
    osLabel,
    browserLabel,
    appVersion,
    routeLabel,
    screenLabel,
    themeLabel,
    modeLabel,
    language,
    online,
    lastError,
    userAgent: ua,
    capturedAt,
    deviceModel,
    chips,
  };
}

/**
 * Clasifica la plataforma origen del reporte en un bucket unificado para filtrado ('web' | 'android' | 'ios' | 'unknown').
 */
export function detectReportPlatformBucket(rawDeviceInfo) {
  const telemetry = parseReportTelemetry(rawDeviceInfo);
  if (!telemetry) return 'unknown';
  const rawRuntime = String(telemetry.raw?.runtime || '').toLowerCase();
  const rawPlatform = String(telemetry.raw?.platform || '').toLowerCase();
  const ua = String(telemetry.userAgent || '').toLowerCase();
  const combined = `${rawRuntime} ${rawPlatform} ${ua}`;
  if (/android|capacitor-android|expo-android/.test(combined)) return 'android';
  if (/ios|iphone|ipad|ipod|capacitor-ios|expo-ios/.test(combined)) return 'ios';
  return 'web';
}

/**
 * Construye una ficha de texto lista para copiar al portapapeles al depurar un reporte.
 */
export function buildReportDebugDump(report, categoryLabels = {}) {
  const telemetry = parseReportTelemetry(report?.deviceInfo);
  const category = categoryLabels[report?.category] || report?.category || 'Reporte';
  const lines = [
    `[Reporte #${report?.id ?? '?'}] ${category} (${report?.status || 'open'}${report?.priority ? ` · ${report.priority}` : ''})`,
    `Asunto: ${report?.subject || 'Sin asunto'}`,
    `Autor: @${report?.username || 'Anónimo'}${report?.email ? ` (${report.email})` : ''}`,
    `Fecha: ${report?.created_at || 'Desconocida'}`,
    '',
    '--- Telemetría ---',
  ];

  if (telemetry) {
    const raw = telemetry.raw || {};
    const topLine = [
      telemetry.appVersion ? `App: ${telemetry.appVersion}` : '',
      telemetry.runtimeLabel ? `Entorno: ${telemetry.runtimeLabel}` : '',
      telemetry.modeLabel || '',
    ].filter(Boolean).join(' | ');
    if (topLine) lines.push(topLine);

    const sysLine = [
      telemetry.osLabel ? `SO: ${telemetry.osLabel}` : '',
      telemetry.deviceModel ? `Dispositivo: ${telemetry.deviceModel}` : '',
      telemetry.browserLabel ? `Motor: ${telemetry.browserLabel}` : '',
    ].filter(Boolean).join(' | ');
    if (sysLine) lines.push(sysLine);

    if (telemetry.routeLabel || raw.url) {
      lines.push(`Vista / URL: ${telemetry.routeLabel || raw.url}`);
    }
    if (telemetry.screenLabel) lines.push(`Pantalla: ${telemetry.screenLabel}`);
    if (telemetry.themeLabel) lines.push(telemetry.themeLabel);

    const netLine = [
      telemetry.language ? `Idioma: ${telemetry.language}` : '',
      telemetry.online === null ? '' : `Red: ${telemetry.online ? 'Online' : 'Offline'}`,
    ].filter(Boolean).join(' | ');
    if (netLine) lines.push(netLine);

    if (telemetry.lastError) {
      lines.push(
        `Último error cliente: ${telemetry.lastError.message}${telemetry.lastError.source ? ` (${telemetry.lastError.source})` : ''}`
      );
    }
    if (telemetry.userAgent) lines.push(`User-Agent: ${telemetry.userAgent}`);
  } else {
    lines.push('Sin datos de telemetría adjuntos.');
  }

  if (Array.isArray(report?.images) && report.images.length > 0) {
    lines.push(`Capturas adjuntas: ${report.images.length}`);
  }

  lines.push('', '--- Descripción ---', report?.description || '');
  return lines.join('\n');
}

/**
 * Copia texto al portapapeles con fallback seguro para WebView y navegadores sin permiso async.
 */
export async function copyTextToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Continuar al fallback clásico
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
