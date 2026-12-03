import { Dimensions, PixelRatio, Platform } from 'react-native';
import Constants from 'expo-constants';
import { APP_VERSION } from '@/config/version';
import useAppStore from '@/store/useAppStore';
import { readStoredAppMode } from '@/utils/appMode';

export type TelemetryChip = {
  key: string;
  kind: 'version' | 'mobile' | 'desktop' | 'device' | 'route' | 'screen' | 'mode' | 'theme' | 'offline' | 'lang';
  label: string;
  tone?: 'accent' | 'warning' | 'neutral';
};

export type ParsedReportTelemetry = {
  raw: Record<string, unknown>;
  isMobile: boolean;
  runtimeLabel: string;
  osLabel: string;
  browserLabel: string;
  appVersion: string;
  routeLabel: string;
  screenLabel: string;
  themeLabel: string;
  modeLabel: string;
  language: string;
  online: boolean | null;
  lastError: { message: string; source?: string; at?: string } | null;
  userAgent: string;
  capturedAt: string;
  deviceModel: string;
  chips: TelemetryChip[];
};

const MODE_LABELS: Record<string, string> = {
  normal: 'Normal',
  cardio: 'Cardio',
  trainer: 'Entrenador',
  admin: 'Admin',
};

const RUNTIME_LABELS: Record<string, string> = {
  'capacitor-android': 'App Android',
  'capacitor-ios': 'App iOS',
  'expo-android': 'Nativa Android',
  'expo-ios': 'Nativa iOS',
  'expo-web': 'Expo Web',
  pwa: 'PWA instalada',
  web: 'Web',
};

const truncateText = (value: unknown, maxLen = 120) => {
  const str = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!str) return '';
  return str.length > maxLen ? `${str.slice(0, maxLen - 3)}...` : str;
};

const detectBrowser = (ua = '') => {
  if (!ua) return '';
  const edg = ua.match(/EdgA?\/([\d.]+)/i);
  if (edg) return `Edge ${edg[1].split('.')[0]}`;
  const opr = ua.match(/OPR\/([\d.]+)/i);
  if (opr) return `Opera ${opr[1].split('.')[0]}`;
  const sam = ua.match(/SamsungBrowser\/([\d.]+)/i);
  if (sam) return `Samsung ${sam[1].split('.')[0]}`;
  if (/wv\)/i.test(ua) && /Android/i.test(ua)) return 'Android WebView';
  const cri = ua.match(/CriOS\/([\d.]+)/i);
  if (cri) return `Chrome iOS ${cri[1].split('.')[0]}`;
  const chr = ua.match(/Chrome\/([\d.]+)/i);
  if (chr) return `Chrome ${chr[1].split('.')[0]}`;
  const ffx = ua.match(/Firefox\/([\d.]+)/i);
  if (ffx) return `Firefox ${ffx[1].split('.')[0]}`;
  const saf = ua.match(/Version\/([\d.]+).*Safari/i);
  if (saf) return `Safari ${saf[1].split('.')[0]}`;
  if (/Safari/i.test(ua)) return 'Safari';
  if (/ProFitnessGlass/i.test(ua)) return 'React Native';
  return '';
};

const detectOs = (ua = '', platform = '', osVersion = '') => {
  const androidMatch = ua.match(/Android\s*([\d.]+)?/i);
  if (androidMatch || /^android$/i.test(platform)) {
    const ver = androidMatch?.[1] || osVersion;
    return ver ? `Android ${ver}` : 'Android';
  }
  const iosMatch = ua.match(/OS\s([\d_]+)/i);
  if (/iPhone|iPad|iPod/i.test(ua) || /^ios$/i.test(platform)) {
    const ver = iosMatch?.[1]?.replace(/_/g, '.') || osVersion;
    return ver ? `iOS ${ver}` : 'iOS';
  }
  if (/Windows NT 10/i.test(ua)) return 'Windows 10/11';
  if (/Windows/i.test(ua) || /^win/i.test(platform)) return osVersion ? `Windows ${osVersion}` : 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua) || /^mac/i.test(platform)) return 'macOS';
  if (/Linux/i.test(ua) || /^linux/i.test(platform)) return 'Linux';
  return platform && platform !== 'unknown' ? platform : '';
};

const extractRoute = (routeValue: unknown, urlValue: unknown) => {
  if (typeof routeValue === 'string' && routeValue.trim()) return routeValue.trim();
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
 * Recopila telemetría técnica legible desde React Native / Expo.
 */
export function collectMobileReportTelemetry(currentRoute?: string) {
  let screenStr = 'unknown';
  try {
    const { width, height } = Dimensions.get('window');
    screenStr = `${Math.round(width)}x${Math.round(height)}`;
  } catch {}

  let storeState: any = null;
  try {
    storeState = useAppStore.getState();
  } catch {}

  const osVer = Platform.Version != null ? String(Platform.Version) : '';
  const defaultUa = `ProFitnessGlass/${APP_VERSION} (${Platform.OS}${osVer ? ` ${osVer}` : ''})`;
  const ua = typeof navigator !== 'undefined' && navigator.userAgent ? navigator.userAgent : defaultUa;
  const language = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().locale || 'es';
    } catch {
      return 'es';
    }
  })();

  const resolvedRoute =
    (typeof currentRoute === 'string' && currentRoute.trim()) ||
    (typeof window !== 'undefined' && window.location ? `${window.location.pathname || '/'}${window.location.search || ''}` : 'mobile://app/support');

  return {
    appVersion: APP_VERSION,
    runtime: Platform.OS === 'web' ? 'expo-web' : `expo-${Platform.OS}`,
    platform: Platform.OS || 'mobile',
    osVersion: osVer || undefined,
    deviceModel: Constants.deviceName || undefined,
    userAgent: ua,
    language,
    screenSize: screenStr,
    viewport: screenStr,
    pixelRatio: Number(PixelRatio.get().toFixed(2)),
    route: resolvedRoute,
    url: typeof window !== 'undefined' && window.location ? window.location.href : resolvedRoute,
    theme: storeState?.theme || 'oled',
    accent: storeState?.accent || undefined,
    appMode: readStoredAppMode(storeState?.userProfile),
    online: typeof storeState?.isOnline === 'boolean' ? storeState.isOnline : true,
    capturedAt: new Date().toISOString(),
  };
}

/**
 * Normaliza y resume la telemetría técnica de un reporte (nuevo o heredado).
 */
export function parseReportTelemetry(rawDeviceInfo: unknown): ParsedReportTelemetry | null {
  let info: any = rawDeviceInfo;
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

  const isMobile = /android|ios|mobile|capacitor|expo/i.test(`${runtimeKey} ${platform} ${ua}`);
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

  const themeParts = [info.theme, info.accent].filter(Boolean).map(String);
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
        source: info.lastError.source ? String(info.lastError.source) : undefined,
        at: info.lastError.at ? String(info.lastError.at) : undefined,
      }
    : null;

  const chips: TelemetryChip[] = [];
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

export type ReportPlatformBucket = 'web' | 'android' | 'ios' | 'unknown';

/**
 * Clasifica la plataforma origen del reporte en un bucket unificado para filtrado ('web' | 'android' | 'ios' | 'unknown').
 */
export function detectReportPlatformBucket(rawDeviceInfo: unknown): ReportPlatformBucket {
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
export function buildReportDebugDump(
  report: {
    id?: number;
    category?: string;
    status?: string;
    priority?: string;
    subject?: string;
    username?: string;
    email?: string;
    created_at?: string;
    description?: string;
    deviceInfo?: unknown;
    images?: string[];
  },
  categoryLabels: Record<string, string> = {}
) {
  const telemetry = parseReportTelemetry(report?.deviceInfo);
  const category = (report?.category && categoryLabels[report.category]) || report?.category || 'Reporte';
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

    if (telemetry.routeLabel || raw.url) lines.push(`Vista / URL: ${telemetry.routeLabel || String(raw.url)}`);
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
