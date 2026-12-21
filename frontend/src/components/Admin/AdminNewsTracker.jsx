/* frontend/src/components/Admin/AdminNewsTracker.jsx */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Activity,
  Radio,
  RefreshCw,
  Search,
  ExternalLink,
  Smartphone,
  Monitor,
  Tablet,
  Globe,
  Compass,
  Clock,
  Users,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Info,
  Zap,
  Terminal,
  FlaskConical,
  X
} from 'lucide-react';
import { Button, SearchField } from 'glisse';
import { LiquidGlassCloseButton } from '../LiquidGlassBackButton';
import {
  FaGoogle,
  FaInstagram,
  FaWhatsapp,
  FaXTwitter,
  FaFacebook,
  FaTiktok,
  FaTelegram,
  FaReddit
} from 'react-icons/fa6';
import { format, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

import Spinner from '../Spinner';
import ModalPortal from '../ModalPortal';
import ConfirmationModal from '../ConfirmationModal';
import useModalLock from '../../hooks/useModalLock';
import CustomSelect from '../CustomSelect';
import GlassSegmentedTabs from '../GlassSegmentedTabs';
import UserAvatar from '../UserAvatar';
import * as newsService from '../../services/newsService';
import { useToast } from '../../hooks/useToast';

const CANONICAL_SITE_URL = 'https://profitnessglass.es';

const PERIOD_TABS = [
  { value: '24h', label: '24h' },
  { value: '3d', label: '3 días' },
  { value: '7d', label: '7 días' },
  { value: '14d', label: '14 días' },
  { value: '30d', label: '30 días' },
  { value: 'all', label: 'Todo' },
];

const toCanonicalUrl = (path = '/noticias') => {
  if (!path) return `${CANONICAL_SITE_URL}/noticias`;
  if (/^https?:\/\//i.test(path)) {
    return path
      .replace(/^https?:\/\/(www\.)?pro-fitness-glass\.zeabur\.app/i, CANONICAL_SITE_URL)
      .replace(/^https?:\/\/(www\.)?pro-fitness-glass\.app/i, CANONICAL_SITE_URL)
      .replace(/^https?:\/\/(www\.)?profitnessglass\.com/i, CANONICAL_SITE_URL);
  }
  return `${CANONICAL_SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

const formatReferrerHost = (host = '') => {
  const h = String(host || '').trim();
  const lower = h.toLowerCase();
  if (lower.includes('pro-fitness-glass.zeabur.app') || lower.includes('pro-fitness-glass.app') || lower.includes('profitnessglass.com')) {
    return 'Dominio anterior (migrado)';
  }
  return h || 'Directa';
};

// Icono correspondiente según la procedencia
const getReferrerIcon = (type, host = '') => {
  const h = (host || '').toLowerCase();
  if (h.includes('google')) return <FaGoogle className="text-text-secondary shrink-0" size={13} />;
  if (h.includes('instagram')) return <FaInstagram className="text-text-secondary shrink-0" size={13} />;
  if (h.includes('whatsapp')) return <FaWhatsapp className="text-text-secondary shrink-0" size={13} />;
  if (h.includes('twitter') || h.includes('x.com') || h.includes('t.co')) return <FaXTwitter className="text-text-primary shrink-0" size={13} />;
  if (h.includes('facebook') || h.includes('fb.com')) return <FaFacebook className="text-text-secondary shrink-0" size={13} />;
  if (h.includes('tiktok')) return <FaTiktok className="text-text-secondary shrink-0" size={13} />;
  if (h.includes('telegram') || h.includes('t.me')) return <FaTelegram className="text-text-secondary shrink-0" size={13} />;
  if (h.includes('reddit')) return <FaReddit className="text-text-secondary shrink-0" size={13} />;
  if (type === 'search') return <Compass className="text-accent shrink-0" size={13} />;
  if (type === 'social') return <Globe className="text-accent shrink-0" size={13} />;
  if (type === 'internal') return <Activity className="text-accent shrink-0" size={13} />;
  return <Compass className="text-text-secondary shrink-0" size={13} />;
};

// Icono correspondiente según el tipo de dispositivo
const getDeviceIcon = (deviceType) => {
  switch (deviceType) {
    case 'mobile':
      return <Smartphone size={13} className="text-accent shrink-0" />;
    case 'tablet':
      return <Tablet size={13} className="text-accent shrink-0" />;
    default:
      return <Monitor size={13} className="text-text-secondary shrink-0" />;
  }
};

// Obtiene información visual y ruta de la página visitada (calculadoras, ejercicios o noticias)
const getPageDetails = (v) => {
  const path = v?.page_path || v?.path || '';
  const slug = v?.article_slug || v?.slug || '';
  if (path.includes('calculadora-1rm') || slug === 'calculadora-1rm') {
    return {
      url: '/calculadora-1rm',
      title: v?.article_title || v?.title || 'Calculadora de 1RM y Porcentajes',
      badgeText: '1RM',
      badgeClass: 'bg-accent/15 text-accent border border-accent/25'
    };
  }
  if (path.includes('calculadora-calorias-macros') || path.includes('/macros') || slug === 'calculadora-calorias-macros' || slug === 'macros') {
    return {
      url: '/calculadora-calorias-macros',
      title: v?.article_title || v?.title || 'Calculadora de Calorías y Macronutrientes',
      badgeText: 'Macros',
      badgeClass: 'bg-accent/15 text-accent border border-accent/25'
    };
  }
  if (path.includes('ejercicios') || slug === 'ejercicios') {
    return {
      url: '/ejercicios',
      title: v?.article_title || v?.title || 'Enciclopedia de Ejercicios y Rutinas',
      badgeText: 'Ejercicios',
      badgeClass: 'bg-accent/15 text-accent border border-accent/25'
    };
  }
  if (slug) {
    return {
      url: `/noticias/${slug}`,
      title: v?.article_title || v?.title || slug,
      badgeText: 'Noticia',
      badgeClass: 'bg-accent/15 text-accent border border-accent/25'
    };
  }
  return {
    url: '/noticias',
    title: 'Catálogo General /noticias',
    badgeText: 'Catálogo',
    badgeClass: 'bg-black/5 dark:bg-white/10 text-text-secondary border border-black/10 dark:border-white/15'
  };
};

// Conversión de código de país a emoji de bandera
const getCountryFlagEmoji = (countryCode) => {
  if (!countryCode || countryCode === 'XX' || countryCode === 'DEV') return '🌐';
  try {
    const codePoints = countryCode
      .toUpperCase()
      .split('')
      .map(char => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  } catch {
    return '🌐';
  }
};

export default function AdminNewsTracker() {
  const { addToast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [isTestPinging, setIsTestPinging] = useState(false);
  const [isClearingTests, setIsClearingTests] = useState(false);
  const [showClearTestsConfirm, setShowClearTestsConfirm] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [stats, setStats] = useState({
    totalVisits: 0,
    uniqueVisitors: 0,
    todayVisits: 0,
    realVisits: 0,
    testVisits: 0,
    pageStats: { calculadora1rm: 0, calculadoraMacros: 0, ejercicios: 0 },
    devices: { mobile: 0, desktop: 0, tablet: 0 },
    topReferrers: [],
    topArticles: []
  });

  const readPref = (key, fallback, allowed = null) => {
    try {
      const val = localStorage.getItem(key);
      if (val === null) return fallback;
      return allowed && !allowed.includes(val) ? fallback : val;
    } catch {
      return fallback;
    }
  };

  const [visits, setVisits] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState(() =>
    readPref('admin_news_tracker_period', 'all', ['24h', '3d', '7d', '14d', '30d', 'all'])
  );
  const [modeFilter, setModeFilter] = useState(() =>
    readPref('admin_news_tracker_mode', 'all', ['all', 'real', 'articles', 'catalog', 'test'])
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => {
    try {
      const n = parseInt(localStorage.getItem('admin_news_tracker_page_size') || '10', 10);
      return [10, 20, 50, 100].includes(n) ? n : 10;
    } catch {
      return 10;
    }
  });
  const [sort, setSort] = useState(() => readPref('admin_news_tracker_sort', 'newest'));
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 0 });

  useEffect(() => {
    try {
      localStorage.setItem('admin_news_tracker_period', periodFilter);
      localStorage.setItem('admin_news_tracker_mode', modeFilter);
      localStorage.setItem('admin_news_tracker_page_size', String(pageSize));
      localStorage.setItem('admin_news_tracker_sort', sort);
    } catch {}
  }, [periodFilter, modeFilter, pageSize, sort]);

  // Modal de inspección técnica profunda
  const [inspectedVisit, setInspectedVisit] = useState(null);

  // Bloquear el scroll de fondo en móvil mientras el modal de inspección esté abierto
  useModalLock(Boolean(inspectedVisit));

  const autoRefreshTimerRef = useRef(null);
  const requestSequenceRef = useRef(0);

  const loadAnalytics = useCallback(async (showLoader = false) => {
    const requestId = ++requestSequenceRef.current;
    if (showLoader) setIsLoading(true);
    try {
      const data = await newsService.fetchNewsAnalytics({
        period: periodFilter,
        mode: modeFilter,
        page,
        pageSize,
        sort,
        search: searchQuery,
      });
      if (requestId !== requestSequenceRef.current) return;
      if (data?.stats) {
        setStats(data.stats);
      }
      if (Array.isArray(data?.visits)) {
        setVisits(data.visits);
      }
      if (data?.pagination) {
        setPagination(data.pagination);
        const lastPage = Math.max(1, data.pagination.totalPages || 1);
        if (page > lastPage) setPage(lastPage);
      }
    } catch (err) {
      console.warn('Error al cargar analítica de noticias:', err);
    } finally {
      if (requestId === requestSequenceRef.current) setIsLoading(false);
    }
  }, [periodFilter, modeFilter, page, pageSize, sort, searchQuery]);

  // Carga inicial y ante cambio de filtros
  useEffect(() => {
    const timeoutId = setTimeout(() => loadAnalytics(true), 250);
    return () => clearTimeout(timeoutId);
  }, [loadAnalytics]);

  // Temporizador de refresco en vivo (Radar)
  useEffect(() => {
    if (autoRefresh) {
      autoRefreshTimerRef.current = setInterval(() => {
        loadAnalytics(false);
      }, 5000);
    } else {
      clearInterval(autoRefreshTimerRef.current);
    }
    return () => clearInterval(autoRefreshTimerRef.current);
  }, [autoRefresh, loadAnalytics]);

  // Acción: Enviar ping de prueba para comprobar que el tracker responde
  const handleTestPing = async (specificTarget = null) => {
    setIsTestPinging(true);
    try {
      let target = specificTarget;
      if (!target && modeFilter) {
        if (modeFilter === 'calculadora-1rm') target = '/calculadora-1rm';
        else if (modeFilter === 'calculadora-macros') target = '/calculadora-calorias-macros';
        else if (modeFilter === 'exercises') target = '/ejercicios';
      }
      const res = await newsService.sendTestVisitPing(target);
      if (res?.success) {
        addToast('¡Ping de prueba registrado! Tu visita aparece arriba en la lista.', 'success');
        await loadAnalytics(false);
      } else {
        addToast('No se pudo registrar el ping de prueba.', 'error');
      }
    } catch (err) {
      addToast(err.message || 'Error en ping de prueba', 'error');
    } finally {
      setIsTestPinging(false);
    }
  };

  // Acción: Limpiar visitas de prueba
  const handleClearTests = async () => {
    setShowClearTestsConfirm(false);
    setIsClearingTests(true);
    try {
      const res = await newsService.clearTestVisits();
      addToast(res.message || 'Visitas de prueba eliminadas.', 'info');
      await loadAnalytics(false);
    } catch (err) {
      addToast(err.message || 'Error al limpiar visitas de prueba', 'error');
    } finally {
      setIsClearingTests(false);
    }
  };

  const filteredVisits = visits;
  const totalPages = Math.max(1, pagination.totalPages || 1);
  const resultStart = pagination.total > 0 ? (page - 1) * pageSize + 1 : 0;
  const resultEnd = Math.min(page * pageSize, pagination.total);

  // Cálculos de porcentajes para métricas
  const deviceTotal = (stats.devices.mobile || 0) + (stats.devices.desktop || 0) + (stats.devices.tablet || 0);
  const mobilePercent = deviceTotal > 0 ? Math.round(((stats.devices.mobile || 0) / deviceTotal) * 100) : 0;
  const desktopPercent = deviceTotal > 0 ? Math.round(((stats.devices.desktop || 0) / deviceTotal) * 100) : 0;

  const topReferrerItem = stats.topReferrers && stats.topReferrers.length > 0 ? stats.topReferrers[0] : null;

  return (
    <div className="space-y-6 animate-[fade-in_0.3s_ease-out]">
      {/* CABECERA CON ESTADO EN TIEMPO REAL Y ACCIONES */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-[24px] bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 backdrop-blur-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-black text-text-primary tracking-tight flex items-center gap-2">
              <Activity className="text-accent shrink-0" size={22} />
              <span>Visitas y analítica</span>
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent/15 text-accent border border-accent/30">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-accent"></span>
              </span>
              <span>Rastreo activo</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-black/5 dark:bg-white/10 text-text-secondary border border-black/10 dark:border-white/10 font-mono">
              profitnessglass.es
            </span>
          </div>
          <p className="text-xs text-text-tertiary">
            Consulta las visitas, su procedencia, el dispositivo y la página que se abrió.
          </p>
        </div>

        {/* Botones de acción */}
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          {/* Probar Tracker Ahora */}
          <Button
            type="button"
            variant="filled"
            size="sm"
            onClick={() => handleTestPing()}
            disabled={isTestPinging}
            className="app-lg-accent-cta w-full sm:w-auto justify-center gap-1.5 px-3.5 !py-2 !h-auto rounded-full text-xs font-bold whitespace-nowrap"
            title="Envía una visita de diagnóstico para comprobar que el rastreo funciona inmediatamente"
          >
            {isTestPinging ? <Spinner size="small" /> : <Zap size={14} className="shrink-0" />}
            <span>Registrar visita de prueba</span>
          </Button>

          {/* Toggle Radar Automático */}
          <Button
            type="button"
            variant="glass"
            size="sm"
            onClick={() => setAutoRefresh(prev => !prev)}
            className={`gap-1.5 px-3 py-2 rounded-full text-xs font-bold ${
              autoRefresh
                ? '!border-accent/40 !text-accent'
                : 'text-text-secondary'
            }`}
            title="Activa el radar de actualización cada 5 segundos"
          >
            <Radio size={13} className={autoRefresh ? 'animate-pulse text-accent' : ''} />
            <span className="hidden xs:inline">Radar en vivo</span>
            <span className="text-[10px] opacity-75">({autoRefresh ? '5s' : 'Off'})</span>
          </Button>

          {/* Botón Refrescar Manual */}
          <Button
            type="button"
            variant="glass"
            size="sm"
            onClick={() => loadAnalytics(true)}
            disabled={isLoading}
            className="p-2 rounded-full text-text-secondary"
            title="Recargar datos ahora"
            aria-label="Recargar datos ahora"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin text-accent' : ''} />
          </Button>

          {/* Limpiar visitas de prueba si existen */}
          {stats.testVisits > 0 && (
            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={() => setShowClearTestsConfirm(true)}
              disabled={isClearingTests}
              className="p-2 rounded-full !text-red-500"
              title={`Limpiar ${stats.testVisits} visitas de prueba`}
              aria-label={`Limpiar ${stats.testVisits} visitas de prueba`}
            >
              <Trash2 size={14} />
            </Button>
          )}
        </div>
      </div>

      {/* DESLIZANTE GLISSE DE FRANJA TEMPORAL */}
      <div className="min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-text-secondary shrink-0">
          <Clock size={14} className="text-accent shrink-0" />
          <span>Franja temporal</span>
        </div>
        <div className="min-w-0 max-w-full">
          <GlassSegmentedTabs
            id="admin-news-period-tabs"
            scrollable
            size="sm"
            preset="admin"
            ariaLabel="Filtrar visitas por franja temporal"
            value={periodFilter}
            onChange={(nextPeriod) => {
              setPeriodFilter(nextPeriod);
              setPage(1);
            }}
            items={PERIOD_TABS}
          />
        </div>
      </div>

      {/* TARJETAS KPI (RESPONSIVE GRID) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Visitas */}
        <div className="p-4 rounded-[20px] bg-black/[0.03] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-text-secondary text-xs font-semibold mb-2">
            <span>Visitas Totales</span>
            <Eye size={15} className="text-accent" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight">
              {stats.totalVisits.toLocaleString()}
            </span>
            {stats.todayVisits > 0 && (
              <span className="text-[11px] font-bold text-accent bg-accent/15 px-1.5 py-0.5 rounded">
                +{stats.todayVisits} hoy
              </span>
            )}
          </div>
          <p className="text-[11px] text-text-tertiary mt-1">
            {stats.realVisits} reales • {stats.testVisits} pruebas
          </p>
        </div>

        {/* Visitantes Únicos */}
        <div className="p-4 rounded-[20px] bg-black/[0.03] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-text-secondary text-xs font-semibold mb-2">
            <span>Visitantes Únicos</span>
            <Users size={15} className="text-accent" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight">
              {stats.uniqueVisitors.toLocaleString()}
            </span>
          </div>
          <p className="text-[11px] text-text-tertiary mt-1">
            Navegadores distintos con ID anónimo
          </p>
        </div>

        {/* Dispositivos (Móvil vs PC) */}
        <div className="p-4 rounded-[20px] bg-black/[0.03] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-text-secondary text-xs font-semibold mb-2">
            <span>Dispositivos</span>
            <Smartphone size={15} className="text-accent" />
          </div>
          <div className="flex items-baseline gap-1 text-sm font-black text-text-primary">
            <span>{mobilePercent}% Móvil</span>
            <span className="text-text-tertiary font-normal">/</span>
            <span className="text-xs text-text-secondary font-bold">{desktopPercent}% PC</span>
          </div>
          {/* Barra de progreso visual */}
          <div className="w-full h-1.5 bg-black/10 dark:bg-white/10 rounded-full overflow-hidden mt-2 flex">
            <div style={{ width: `${mobilePercent}%` }} className="bg-accent h-full transition-all"></div>
            <div style={{ width: `${desktopPercent}%` }} className="bg-black/20 dark:bg-white/25 h-full transition-all"></div>
          </div>
        </div>

        {/* Canal Principal */}
        <div className="p-4 rounded-[20px] bg-black/[0.03] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-text-secondary text-xs font-semibold mb-2">
            <span>Canal Principal</span>
            <Compass size={15} className="text-accent shrink-0" />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            {topReferrerItem ? (
              <>
                {getReferrerIcon(topReferrerItem.type, topReferrerItem.host)}
                <span
                  className="text-sm sm:text-base font-black text-text-primary break-words leading-tight line-clamp-2"
                  title={topReferrerItem.host}
                >
                  {formatReferrerHost(topReferrerItem.host)}
                </span>
              </>
            ) : (
              <span className="text-xs sm:text-sm font-bold text-text-tertiary">Sin datos aún</span>
            )}
          </div>
          <p className="text-[11px] text-text-tertiary mt-1">
            {topReferrerItem ? `${topReferrerItem.count} accesos registrados` : 'Esperando primeras visitas'}
          </p>
        </div>
      </div>

      {/* MÉTRICAS ESPECÍFICAS DE HERRAMIENTAS Y PÁGINAS PÚBLICAS */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => { setModeFilter(modeFilter === 'calculadora-1rm' ? 'all' : 'calculadora-1rm'); setPage(1); }}
          className={`min-w-0 overflow-hidden p-3.5 sm:p-4 rounded-[20px] border transition-all text-left active:scale-[0.98] cursor-pointer flex flex-col justify-between ${
            modeFilter === 'calculadora-1rm'
              ? 'bg-accent/15 border-accent shadow-sm'
              : 'bg-black/[0.03] dark:bg-white/[0.03] border-black/10 dark:border-white/10 hover:border-accent/40'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs mb-1.5">
            <span className="font-bold text-text-secondary">Calculadora 1RM</span>
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-accent/20 text-accent whitespace-nowrap max-w-full truncate">
              /calculadora-1rm
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-black text-text-primary tracking-tight">
              {(stats.pageStats?.calculadora1rm || 0).toLocaleString()}
            </span>
            <span className="text-[10px] text-text-tertiary">visitas</span>
          </div>
          <p className="text-[10px] text-text-tertiary mt-1">
            Fuerza máxima y tabla de porcentajes
          </p>
        </button>

        <button
          type="button"
          onClick={() => { setModeFilter(modeFilter === 'calculadora-macros' ? 'all' : 'calculadora-macros'); setPage(1); }}
          className={`min-w-0 overflow-hidden p-3.5 sm:p-4 rounded-[20px] border transition-all text-left active:scale-[0.98] cursor-pointer flex flex-col justify-between ${
            modeFilter === 'calculadora-macros'
              ? 'bg-accent/15 border-accent shadow-sm'
              : 'bg-black/[0.03] dark:bg-white/[0.03] border-black/10 dark:border-white/10 hover:border-accent/40'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs mb-1.5">
            <span className="font-bold text-text-secondary">Calculadora Macros</span>
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-accent/15 text-accent whitespace-nowrap max-w-full truncate">
              /calculadora-calorias-macros
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-black text-text-primary tracking-tight">
              {(stats.pageStats?.calculadoraMacros || 0).toLocaleString()}
            </span>
            <span className="text-[10px] text-text-tertiary">visitas</span>
          </div>
          <p className="text-[10px] text-text-tertiary mt-1">
            TDEE, calorías, proteínas, grasas y carbohidratos
          </p>
        </button>

        <button
          type="button"
          onClick={() => { setModeFilter(modeFilter === 'exercises' ? 'all' : 'exercises'); setPage(1); }}
          className={`min-w-0 overflow-hidden p-3.5 sm:p-4 rounded-[20px] border transition-all text-left active:scale-[0.98] cursor-pointer flex flex-col justify-between ${
            modeFilter === 'exercises'
              ? 'bg-accent/15 border-accent shadow-sm'
              : 'bg-black/[0.03] dark:bg-white/[0.03] border-black/10 dark:border-white/10 hover:border-accent/40'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs mb-1.5">
            <span className="font-bold text-text-secondary">Biblioteca Ejercicios</span>
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-accent/15 text-accent whitespace-nowrap max-w-full truncate">
              /ejercicios
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-black text-text-primary tracking-tight">
              {(stats.pageStats?.ejercicios || 0).toLocaleString()}
            </span>
            <span className="text-[10px] text-text-tertiary">visitas</span>
          </div>
          <p className="text-[10px] text-text-tertiary mt-1">
            Enciclopedia biomecánica con técnica y errores
          </p>
        </button>
      </div>

      {/* TOP FUENTES Y TOP ARTÍCULOS (GRID DOS COLUMNAS) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top Fuentes / Procedencia */}
        <div className="p-4 sm:p-5 rounded-[22px] bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/10 space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-text-secondary flex items-center gap-2">
            <Globe size={14} className="text-accent" />
            <span>Principales Fuentes de Tráfico (Referrers)</span>
          </h3>
          {stats.topReferrers.length === 0 ? (
            <div className="py-6 text-center text-xs text-text-tertiary">
              No hay suficientes datos de procedencia aún.
            </div>
          ) : (
            <div className="space-y-2">
              {stats.topReferrers.slice(0, 5).map((r, idx) => {
                const percent = stats.totalVisits > 0 ? Math.round((r.count / stats.totalVisits) * 100) : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-bold text-text-primary truncate" title={r.host}>
                        {getReferrerIcon(r.type, r.host)}
                        <span className="truncate">{formatReferrerHost(r.host)}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-text-secondary shrink-0">
                        {r.count} ({percent}%)
                      </span>
                    </div>
                    <div className="w-full h-1 bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
                      <div style={{ width: `${percent}%` }} className="bg-accent h-full rounded-full"></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Artículos Más Leídos */}
        <div className="p-4 sm:p-5 rounded-[22px] bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/10 space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-text-secondary flex items-center gap-2">
            <Eye size={14} className="text-accent" />
            <span>Páginas y artículos más visitados</span>
          </h3>
          {stats.topArticles.length === 0 ? (
            <div className="py-6 text-center text-xs text-text-tertiary">
              No hay lecturas de artículos registradas todavía.
            </div>
          ) : (
            <div className="space-y-2">
              {stats.topArticles.slice(0, 5).map((a, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors group cursor-pointer"
                  onClick={() => {
                    const pageInfo = getPageDetails({ article_slug: a.slug, page_path: a.path, article_title: a.title });
                    window.open(toCanonicalUrl(pageInfo.url), '_blank', 'noopener,noreferrer');
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-black/10 dark:bg-white/10 flex items-center justify-center text-[10px] font-black text-text-secondary shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-bold text-text-primary truncate group-hover:text-accent transition-colors">
                      {a.title}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent/15 text-accent shrink-0">
                    {a.count} visitas
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* FILTROS, ORDEN Y PAGINACIÓN */}
      <div className="space-y-3 pt-2 p-3 sm:p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="col-span-2 lg:col-span-1 space-y-1 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wide text-text-tertiary">Buscar</span>
            <SearchField
              size="lg"
              value={searchQuery}
              onValueChange={(nextVal) => { setSearchQuery(nextVal); setPage(1); }}
              placeholder="Buscar artículo, visitante, IP..."
              aria-label="Buscar visitas"
              icon={<Search size={14} />}
              style={{ '--lg-control-size': '40px', '--lg-control-font': '12px' }}
              className="app-lg-news-search w-full"
            />
          </div>

          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wide text-text-tertiary">Tipo de visita</span>
            <CustomSelect
              value={modeFilter}
              onChange={(value) => { setModeFilter(value); setPage(1); }}
              options={[
                { value: 'all', label: 'Todas las páginas' },
                { value: 'real', label: 'Reales (sin pruebas)' },
                { value: 'calculators', label: 'Calculadoras (1RM y Macros)' },
                { value: 'calculadora-1rm', label: 'Calculadora 1RM' },
                { value: 'calculadora-macros', label: 'Calculadora Macros' },
                { value: 'exercises', label: 'Enciclopedia Ejercicios' },

                { value: 'articles', label: 'Artículos Noticias' },
                { value: 'catalog', label: 'Catálogo /noticias' },
                { value: 'test', label: 'Visitas de Prueba (Tests)' },
              ]}
              className="w-full z-20"
              triggerClassName="w-full h-10 rounded-xl px-3 text-xs text-text-primary border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wide text-text-tertiary">Ordenar por</span>
            <CustomSelect
              value={sort}
              onChange={(value) => { setSort(value); setPage(1); }}
              options={[
                { value: 'newest', label: 'Más recientes' },
                { value: 'oldest', label: 'Más antiguas' },
                { value: 'article', label: 'Artículo A–Z' },
                { value: 'source', label: 'Procedencia A–Z' },
                { value: 'visitor', label: 'ID de visitante A–Z' },
              ]}
              className="w-full z-10"
              triggerClassName="w-full h-10 rounded-xl px-3 text-xs text-text-primary border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wide text-text-tertiary">Por página</span>
            <CustomSelect
              value={String(pageSize)}
              onChange={(value) => { setPageSize(Number(value)); setPage(1); }}
              options={[
                { value: '10', label: '10 visitas' },
                { value: '20', label: '20 visitas' },
                { value: '50', label: '50 visitas' },
              ]}
              className="w-full z-[5]"
              triggerClassName="w-full h-10 rounded-xl px-3 text-xs text-text-primary border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5"
            />
          </label>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-text-tertiary">
          <span>
            {pagination.total === 0
              ? 'No hay visitas para estos filtros'
              : `Mostrando ${resultStart}–${resultEnd} de ${pagination.total} visitas`}
          </span>
          {searchQuery && (
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setPage(1); }}
              className="text-accent hover:underline font-semibold self-start sm:self-auto"
            >
              Limpiar búsqueda
            </button>
          )}
        </div>
        <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-text-tertiary">
          <Info size={12} className="mt-0.5 shrink-0" />
          <span>El prefijo <code className="font-mono">vis_</code> identifica un navegador de forma aleatoria para contar visitas repetidas; no es el nombre ni la cuenta del visitante.</span>
        </p>
      </div>

      {/* FEED EN VIVO DE VISITAS (RESPONSIVE: CARDS EN MÓVIL, TABLA EN DESKTOP) */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <Spinner size={36} />
            <p className="text-xs text-text-tertiary">Cargando visitas...</p>
          </div>
        ) : filteredVisits.length === 0 ? (
          <div className="py-12 px-4 rounded-[24px] bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/10 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mx-auto">
              <Zap size={22} />
            </div>
            <h4 className="text-base font-bold text-text-primary">El rastreador está activo y esperando visitas</h4>
            <p className="text-xs text-text-secondary max-w-md mx-auto">
              Actualmente no hay visitas que coincidan con los filtros. Puedes pulsar en el botón de abajo para lanzar un <strong>ping de prueba</strong> y comprobar que la telemetría, detección de dispositivo y geolocalización funcionan de inmediato.
            </p>
            <Button
              type="button"
              variant="filled"
              size="sm"
              onClick={() => handleTestPing()}
              disabled={isTestPinging}
              className="app-lg-accent-cta inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold"
            >
              {isTestPinging ? <Spinner size="small" /> : <Zap size={14} />}
              <span>Lanzar Ping de Diagnóstico Ahora</span>
            </Button>
          </div>
        ) : (
          <>
            {/* VISTA MÓVIL (< 768px): TARJETAS TÁCTILES RICAS */}
            <div className="block md:hidden space-y-3">
              {filteredVisits.map((v) => {
                const isRecent = v.created_at && (Date.now() - new Date(v.created_at).getTime() < 5 * 60 * 1000);

                return (
                  <div
                    key={v.id}
                    className={`p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.03] border transition-all ${
                      v.is_test
                        ? 'border-black/15 dark:border-white/20 bg-black/[0.02] dark:bg-white/[0.04]'
                        : isRecent
                          ? 'border-accent/35 bg-accent/[0.03]'
                          : 'border-black/10 dark:border-white/10'
                    }`}
                  >
                    {/* Fila superior: Momento & Badges */}
                    <div className="flex items-center justify-between gap-2 text-[11px] mb-2.5">
                      <div className="flex items-center gap-1.5 text-text-tertiary">
                        <Clock size={12} />
                        <span>
                          {v.created_at
                            ? formatDistanceToNow(new Date(v.created_at), { addSuffix: true, locale: es })
                            : 'Reciente'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {isRecent && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-accent/15 text-accent uppercase tracking-wider animate-pulse">
                            En vivo
                          </span>
                        )}
                        {v.is_test && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-black/10 dark:bg-white/10 text-text-secondary uppercase tracking-wider inline-flex items-center gap-1">
                            <FlaskConical size={10} />
                            <span>Prueba</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Noticia / Página */}
                    <div className="mb-3">
                      {(() => {
                        const pageInfo = getPageDetails(v);
                        return (
                          <>
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shrink-0 ${pageInfo.badgeClass}`}>
                                {pageInfo.badgeText}
                              </span>
                              <span className="text-[10px] font-mono text-text-tertiary truncate">
                                {pageInfo.url}
                              </span>
                            </div>
                            <a
                              href={toCanonicalUrl(pageInfo.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="font-bold text-sm text-text-primary hover:text-accent flex items-center gap-1.5 transition-colors group"
                            >
                              <span className="line-clamp-2">{pageInfo.title}</span>
                              <ExternalLink size={12} className="shrink-0 text-text-tertiary group-hover:text-accent" />
                            </a>
                          </>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-black/5 dark:border-white/5 pt-2.5 text-[11px]">
                      <div className="min-w-0">
                        <span className="block text-[10px] text-text-tertiary">Visitante</span>
                        {v.user ? (
                          <span className="font-semibold text-accent truncate block">{v.user.name || v.user.username || 'Usuario'}</span>
                        ) : (
                          <span className="flex items-center gap-1 min-w-0" title="ID aleatorio guardado en este navegador para contar visitas repetidas; no es una cuenta ni identifica por sí solo a la persona.">
                            <Info size={12} className="text-text-tertiary shrink-0" />
                            <span className="text-text-secondary shrink-0">Anónimo</span>
                            <code className="font-mono text-[10px] text-text-tertiary truncate">{v.visitor_id || 'sin ID'}</code>
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[10px] text-text-tertiary">Procedencia</span>
                        <span className="font-semibold text-text-primary flex items-center gap-1 truncate" title={v.referrer_host || 'Directa'}>
                          {getReferrerIcon(v.referrer_type, v.referrer_host)}
                          <span className="truncate">{formatReferrerHost(v.referrer_host)}</span>
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[10px] text-text-tertiary">Dispositivo</span>
                        <span className="font-semibold text-text-secondary flex items-center gap-1 truncate">
                          {getDeviceIcon(v.device_type)}
                          <span className="truncate">{v.os || v.device_type || 'Desconocido'} · {v.browser || 'Navegador'}</span>
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[10px] text-text-tertiary">Ubicación</span>
                        <span className="font-semibold text-text-secondary truncate block">
                          {getCountryFlagEmoji(v.country)} {v.city ? `${v.city}, ` : ''}{v.country || 'Desconocida'}
                        </span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="glass"
                      size="sm"
                      onClick={() => setInspectedVisit(v)}
                      className="mt-3 w-full justify-center py-2 rounded-xl text-[11px] font-bold text-text-secondary gap-1.5"
                    >
                      <Eye size={13} />
                      <span>Ver detalles</span>
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* VISTA DESKTOP / TABLET (>= 768px): TABLA GLASS COMPACTA Y MODERNA */}
            <div className="hidden md:block overflow-x-auto rounded-[24px] border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-text-tertiary uppercase font-black tracking-wider text-[10px]">
                    <th className="py-3.5 px-4">Momento</th>
                    <th className="py-3.5 px-4">Visitante / ID</th>
                    <th className="py-3.5 px-4">Noticia / Página</th>
                    <th className="py-3.5 px-4">Procedencia</th>
                    <th className="py-3.5 px-4">Dispositivo</th>
                    <th className="py-3.5 px-4">Ubicación</th>
                    <th className="py-3.5 px-4 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {filteredVisits.map((v) => {
                    const isRecent = v.created_at && (Date.now() - new Date(v.created_at).getTime() < 5 * 60 * 1000);

                    return (
                      <tr
                        key={v.id}
                        className={`hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors ${
                          v.is_test ? 'bg-black/[0.02] dark:bg-white/[0.02]' : ''
                        }`}
                      >
                        {/* Momento */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {isRecent && (
                              <span className="w-2 h-2 rounded-full bg-accent animate-pulse"></span>
                            )}
                            {v.is_test && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-black/10 dark:bg-white/10 text-text-secondary">
                                TEST
                              </span>
                            )}
                            <div className="flex flex-col">
                              <span className="font-bold text-text-primary text-[11px]">
                                {v.created_at
                                  ? formatDistanceToNow(new Date(v.created_at), { addSuffix: true, locale: es })
                                  : 'Reciente'}
                              </span>
                              <span className="text-[10px] text-text-tertiary">
                                {v.created_at ? format(new Date(v.created_at), 'HH:mm:ss • dd/MM') : ''}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Lector / Usuario / IP */}
                        <td className="py-3 px-4">
                          {v.user ? (
                            <div className="flex items-center gap-2">
                              <UserAvatar
                                user={v.user}
                                size={6}
                                showRoleRing={false}
                                showNetworkStatus={false}
                                className="border-0"
                              />
                              <div className="flex flex-col min-w-0">
                                <span className="font-bold text-accent truncate text-xs">
                                  {v.user.name || v.user.username}
                                </span>
                                <span className="font-mono text-[10px] text-text-tertiary">
                                  {v.ip_address || 'IP'}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col">
                              <span className="font-semibold text-text-secondary text-xs">
                                Visitante anónimo
                              </span>
                              <span className="font-mono text-[10px] text-text-tertiary truncate max-w-[120px]">
                                ID: {v.visitor_id ? v.visitor_id.substring(0, 12) : 'no disponible'}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Noticia / Página */}
                        <td className="py-3 px-4 max-w-[260px]">
                          {(() => {
                            const pageInfo = getPageDetails(v);
                            return (
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shrink-0 ${pageInfo.badgeClass}`}>
                                    {pageInfo.badgeText}
                                  </span>
                                  <span className="text-[10px] font-mono text-text-tertiary truncate">
                                    {pageInfo.url}
                                  </span>
                                </div>
                                <a
                                  href={toCanonicalUrl(pageInfo.url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-bold text-text-primary hover:text-accent transition-colors block truncate"
                                  title={pageInfo.title}
                                >
                                  {pageInfo.title}
                                </a>
                              </div>
                            );
                          })()}
                        </td>

                        {/* Procedencia (Referrer) */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-bold text-text-primary text-xs" title={v.referrer_host || 'Directo'}>
                            {getReferrerIcon(v.referrer_type, v.referrer_host)}
                            <span className="truncate max-w-[140px]">{formatReferrerHost(v.referrer_host || 'Directo')}</span>
                          </div>
                        </td>

                        {/* Dispositivo & Navegador */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-text-secondary text-xs">
                            {getDeviceIcon(v.device_type)}
                            <span>{v.os || 'SO'}</span>
                            <span className="text-text-tertiary">•</span>
                            <span className="text-[11px]">{v.browser || 'Navegador'}</span>
                          </div>
                        </td>

                        {/* Ubicación */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1 text-text-secondary text-xs">
                            <span className="text-sm">{getCountryFlagEmoji(v.country)}</span>
                            <span>{v.city ? `${v.city}, ` : ''}{v.country || 'ES'}</span>
                          </div>
                        </td>

                        {/* Acción / Ver detalle */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <Button
                            type="button"
                            variant="glass"
                            size="sm"
                            onClick={() => setInspectedVisit(v)}
                            className="px-2.5 py-1.5 rounded-lg text-text-secondary hover:text-accent gap-1 text-[11px] font-bold"
                            title="Ver detalles de esta visita"
                          >
                            <Eye size={13} />
                            <span>Ver detalle</span>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() => setPage(current => Math.max(1, current - 1))}
                disabled={page <= 1 || isLoading}
                className="gap-1 px-3 py-2 rounded-xl text-xs font-bold text-text-secondary"
              >
                <ChevronLeft size={14} />
                <span>Anterior</span>
              </Button>
              <span className="text-xs font-semibold text-text-secondary">Página {page} de {totalPages}</span>
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() => setPage(current => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages || isLoading}
                className="gap-1 px-3 py-2 rounded-xl text-xs font-bold text-text-secondary"
              >
                <span>Siguiente</span>
                <ChevronRight size={14} />
              </Button>
            </div>
          </>
        )}
      </div>

      {/* Detalle técnico de la visita */}
      {inspectedVisit && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
            onClick={() => setInspectedVisit(null)}
          >
            <div
              className="relative w-full max-w-xl bg-bg-primary rounded-t-[32px] rounded-b-none sm:rounded-3xl border border-glass-border shadow-2xl p-5 sm:p-6 pb-[calc(1.5rem+var(--safe-bottom,16px))] sm:pb-6 space-y-4 max-h-[90vh] sm:max-h-[85vh] overflow-y-auto animate-[slide-up_0.25s_ease-out] sm:animate-[scale-in_0.2s_ease-out]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drag handle para móvil */}
              <div className="w-12 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mb-2 sm:hidden shrink-0" />

              {/* Header del Modal */}
              <div className="flex items-center justify-between pb-3 border-b border-glass-border">
                <div className="flex items-center gap-2">
                  <Terminal className="text-accent" size={20} />
                  <h3 className="text-base sm:text-lg font-bold text-text-primary tracking-tight">
                    Detalle de visita #{inspectedVisit.id}
                  </h3>
                </div>
                <LiquidGlassCloseButton onClick={() => setInspectedVisit(null)} />
              </div>

              {/* Grid de campos técnicos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">Dirección IP</span>
                  <span className="text-text-primary font-bold">{inspectedVisit.ip_address || 'Desconocida'}</span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">Ubicación GeoIP</span>
                  <span className="text-text-primary font-bold">
                    {getCountryFlagEmoji(inspectedVisit.country)} {inspectedVisit.city ? `${inspectedVisit.city}, ` : ''}{inspectedVisit.country || 'N/A'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">Dispositivo & SO</span>
                  <span className="text-text-primary font-bold capitalize">
                    {inspectedVisit.device_type} • {inspectedVisit.os || 'N/A'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">Navegador</span>
                  <span className="text-text-primary font-bold">{inspectedVisit.browser || 'N/A'}</span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">Resolución de Pantalla</span>
                  <span className="text-text-primary font-bold">{inspectedVisit.screen_resolution || 'N/A'}</span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">Idioma del Navegador</span>
                  <span className="text-text-primary font-bold">{inspectedVisit.language || 'N/A'}</span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 sm:col-span-2">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">Procedencia / Referrer</span>
                  <span className="text-text-primary font-bold break-all">
                    {inspectedVisit.referrer || 'Acceso Directo (sin página anterior / marcador)'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 sm:col-span-2">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">Página Solicitada</span>
                  <span className="text-text-primary font-bold break-all">
                    {inspectedVisit.page_path}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 sm:col-span-2">
                  <span className="text-[10px] text-text-tertiary uppercase block font-bold mb-1">User-Agent Completo</span>
                  <span className="text-[11px] text-text-secondary break-all">
                    {inspectedVisit.user_agent || 'N/A'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 sm:col-span-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-text-tertiary uppercase block font-bold">ID aleatorio del navegador</span>
                    <span className="text-text-secondary text-[11px] break-all">{inspectedVisit.visitor_id || 'No disponible'}</span>
                    <span className="text-[10px] text-text-tertiary block mt-1">Se guarda en este navegador para contar visitas repetidas; no es una cuenta ni un nombre.</span>
                  </div>
                  {inspectedVisit.is_test && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-black/10 dark:bg-white/10 text-text-secondary inline-flex items-center gap-1">
                      <FlaskConical size={10} />
                      VISITA DE PRUEBA
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="button"
                  variant="filled"
                  size="md"
                  onClick={() => setInspectedVisit(null)}
                  className="app-lg-accent-cta w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold"
                >
                  Cerrar Inspector
                </Button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {showClearTestsConfirm && (
        <ConfirmationModal
          message="¿Deseas eliminar todas las visitas de prueba de diagnóstico?"
          onConfirm={handleClearTests}
          onCancel={() => setShowClearTestsConfirm(false)}
          confirmText="Eliminar pruebas"
          isLoading={isClearingTests}
        />
      )}
    </div>
  );
}
