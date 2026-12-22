/* frontend/src/pages/AdminPanel.jsx */
import React, { useState, useEffect, useCallback, useMemo, useRef, useDeferredValue } from 'react';
import {
  ChevronLeft, Edit, Trash2, Plus, CheckCircle, XCircle, Check, Camera, Eye, Dumbbell,
  Users, CheckSquare, Smartphone, Monitor, Globe, ZoomIn, X, ChevronRight, Calendar, Search, Sparkles, Sun, Droplets, Snowflake, RefreshCw,
  BellRing, Mail, Lock, Tag, Copy, AlertTriangle, ChevronDown, ChevronUp, WifiOff, Layers, Palette, MessageSquare, Clock, Ban, Send, Info
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import { Button, Switch } from 'glisse';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import LiquidGlassBackButton, { LiquidGlassCloseButton } from '../components/LiquidGlassBackButton';
import ModalPortal from '../components/ModalPortal';
import useModalLock from '../hooks/useModalLock';
import MobileSectionList from '../components/MobileSectionList';
import { ADMIN_SECTIONS } from '../config/adminSections';
import { useAppMode } from '../utils/appMode';
import { useSectionNavigation } from '../hooks/useSectionNavigation';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import Spinner from '../components/Spinner';
import ConfirmationModal from '../components/ConfirmationModal';
import UserEditModal from './UserEditModal';
import UserCreateModal from './UserCreateModal';
import AdminUserDetailModal from '../components/Admin/AdminUserDetailModal';
import AdminUsersAnalytics from '../components/Admin/AdminUsersAnalytics';
import UserAvatar from '../components/UserAvatar';
import CustomSelect from '../components/CustomSelect';
import ImageCropModal, { getCroppedImg } from '../components/ImageCropModal';

import { getAllUsers, getUserAnalytics, updateUser, deleteUser, createUser, freeServerMemory, getSystemStats, updateTrainerProfileImage, deleteTrainerProfileImage } from '../services/adminService';
import { getBugReports, updateBugReportStatus, deleteBugReport } from '../services/reportService';
import {
  parseReportTelemetry,
  buildReportDebugDump,
  copyTextToClipboard,
  detectReportPlatformBucket
} from '../utils/reportTelemetry';
import { useToast } from '../hooks/useToast';
import useAppStore from '../store/useAppStore';
import apiClient, { API_BASE_URL } from '../services/apiClient';
import { useShallow } from 'zustand/react/shallow';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

// Umbral para considerar a un usuario "online" (5 minutos)
const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;
const REPORTS_PER_PAGE = 5;
const ADMIN_NAVBAR_SECTION_IDS = new Set(['exercises', 'notifications', 'security']);

const AdminRatings = lazyWithRetry(() => import('../components/AdminRatings'), 'adminRatings');
const AdminUploads = lazyWithRetry(() => import('../components/AdminUploads'), 'adminUploads');
const AdminExercises = lazyWithRetry(() => import('./AdminExercises'), 'adminExercises');
const AdminNotifications = lazyWithRetry(() => import('./AdminNotifications'), 'adminNotifications');
const AdminEmails = lazyWithRetry(() => import('./AdminEmails'), 'adminEmails');
const AdminInbox = lazyWithRetry(() => import('./AdminInbox'), 'adminInbox');
const AdminNotificationTests = lazyWithRetry(() => import('./AdminNotificationTests'), 'adminNotificationTests');
const SecurityDashboard = lazyWithRetry(() => import('./SecurityDashboard'), 'adminSecurity');
const AdminNewsManager = lazyWithRetry(() => import('../components/Admin/AdminNewsManager'), 'adminNews');
const AdminRetentionRescue = lazyWithRetry(() => import('../components/Admin/AdminRetentionRescue'), 'adminRetention');
const AdminServerResources = lazyWithRetry(() => import('./AdminServerResources'), 'adminServerResources');
const AdminTrainersPanel = lazyWithRetry(() => import('../components/Admin/AdminTrainersPanel'), 'adminTrainers');

const getProtectedReportImageUrl = (rawPath) => {
  const filename = String(rawPath || '').split('/').pop().split('?')[0];
  if (!filename) return '';
  const base = (API_BASE_URL || '/api').replace(/\/+$/, '');
  return `${base}/admin/reports/image/${encodeURIComponent(filename)}`;
};

const ProtectedReportThumbnail = ({ imagePath, token, onOpen }) => {
  const [blobUrl, setBlobUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = null;
    const url = getProtectedReportImageUrl(imagePath);
    if (!url) {
      setFailed(true);
      return undefined;
    }

    const loadImage = async () => {
      setFailed(false);
      try {
        const res = await fetch(url, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (active) setBlobUrl(objectUrl);
      } catch {
        if (active) setFailed(true);
      }
    };

    loadImage();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imagePath, token]);

  return (
    <div
      className={`relative group w-20 h-20 rounded-[16px] overflow-hidden ring-1 ring-black/5 dark:ring-white/10 bg-bg-primary shadow-sm flex items-center justify-center ${blobUrl ? 'cursor-zoom-in' : 'cursor-default'}`}
      onClick={() => {
        if (blobUrl) onOpen(blobUrl);
      }}
    >
      {blobUrl ? (
        <>
          <img
            src={blobUrl}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
            alt="bug-snap"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
            <ZoomIn size={20} className="text-white" strokeWidth={2.5} />
          </div>
        </>
      ) : failed ? (
        <span className="text-[10px] font-bold text-text-muted text-center px-1">No disponible</span>
      ) : (
        <Spinner size={18} />
      )}
    </div>
  );
};

const REPORT_CATEGORY_LABELS = {
  bug: 'Bug',
  ui: 'Interfaz',
  account: 'Cuenta',
  content: 'Datos',
  feature: 'Mejora',
  suggestion: 'Sugerencia',
  performance: 'Rendimiento',
  other: 'Otro'
};

const REPORT_PRIORITY_META = {
  critical: {
    label: 'Crítica',
    rank: 4,
    badgeClass: 'bg-red-500 text-white ring-red-500/40 shadow-sm',
  },
  high: {
    label: 'Alta',
    rank: 3,
    badgeClass: 'bg-amber-500/20 text-amber-600 dark:text-amber-400 ring-amber-500/35',
  },
  medium: {
    label: 'Media',
    rank: 2,
    badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 ring-sky-500/30',
  },
  low: {
    label: 'Baja',
    rank: 1,
    badgeClass: 'bg-black/5 dark:bg-white/5 text-text-muted ring-black/10 dark:ring-white/10',
  },
};

const getReportPriority = (report) => {
  if (report?.priority && REPORT_PRIORITY_META[report.priority]) return report.priority;
  const cat = String(report?.category || '').toLowerCase().trim();
  if (['bug', 'account', 'performance'].includes(cat)) return 'high';
  if (['feature', 'suggestion', 'other'].includes(cat)) return 'low';
  return 'medium';
};

const normalizeReportSearch = (value) =>
  String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const REPORT_STATUS_META = {
  open: {
    label: 'Pendiente',
    badgeClass: 'bg-red-500/15 text-red-500 ring-red-500/30',
  },
  in_progress: {
    label: 'En revisión',
    badgeClass: 'bg-amber-500/15 text-amber-500 ring-amber-500/30',
  },
  resolved: {
    label: 'Resuelto',
    badgeClass: 'bg-emerald-500/15 text-emerald-500 ring-emerald-500/30',
  },
  dismissed: {
    label: 'Descartado',
    badgeClass: 'bg-black/10 dark:bg-white/10 text-text-muted ring-black/10 dark:ring-white/15',
  },
};

const REPORT_STATUS_FILTERS = [
  { id: 'pending', label: 'Pendientes' },
  { id: 'open', label: 'Abiertos' },
  { id: 'in_progress', label: 'En revisión' },
  { id: 'resolved', label: 'Resueltos' },
  { id: 'dismissed', label: 'Descartados' },
  { id: 'all', label: 'Todos' },
];

const REPORT_GUIDE_ITEMS = [
  {
    title: '1. KPIs clicables y búsqueda unificada',
    points: [
      'Toca las tarjetas superiores (Pendientes, En revisión, Alta / Crítica o Resueltos) para filtrar la lista al instante.',
      'El buscador filtra por #ID, asunto, descripción, @usuario, email, respuesta del equipo, ruta (/vista), versión o sistema.',
      'Combina filtros de Estado, Categoría, Prioridad (incluyendo Urgentes), Plataforma (Web/Android/iOS) y Orden.'
    ]
  },
  {
    title: '2. Ciclo de vida por estados (con historial)',
    points: [
      'Pendiente (open): reporte nuevo sin atender; suma al aviso del navbar admin.',
      'En revisión (in_progress): indica que el equipo ya lo está investigando; sigue contando como pendiente.',
      'Resuelto (resolved) y Descartado (dismissed): salen de pendientes pero se conservan en el historial para auditoría.'
    ]
  },
  {
    title: '3. Prioridad y respuesta directa al usuario',
    points: [
      'Cada reporte recibe prioridad inicial automática según su categoría (Alta en Bug/Cuenta/Rendimiento, Media en Interfaz/Datos, Baja en Mejoras/Otros).',
      'Desde "Gestionar" puedes ajustar estado + prioridad, elegir una respuesta rápida o redactar tu propio mensaje.',
      'Si marcas la casilla de notificación al pasar a En revisión, Resuelto o Descartado, el usuario recibe correo, aviso interno en la app y notificación push.'
    ]
  },
  {
    title: '4. Telemetría, Copiar debug y borrado',
    points: [
      'Cada tarjeta resume versión, plataforma, navegador, ruta exacta, resolución, modo, tema y último error JS si ocurrió.',
      'Pulsa "Ver detalle técnico" para ver el User-Agent completo o "Copiar debug" para copiar la ficha lista para depurar.',
      'Usa el botón rojo "Eliminar" solo si quieres borrar permanentemente el registro y sus capturas de pantalla.'
    ]
  }
];

const ReportGuideModal = ({ open, onClose }) => {
  useModalLock(Boolean(open));
  if (!open) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}>
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-xl bg-bg-primary border border-glass-border rounded-t-[28px] sm:rounded-[28px] p-5 pb-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:p-6 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
                Guía del panel de reportes
              </span>
              <h3 className="text-lg font-extrabold text-text-primary mt-0.5">
                Cómo gestionar reportes de principio a fin
              </h3>
            </div>
            <LiquidGlassCloseButton onClick={onClose} ariaLabel="Cerrar guía" />
          </div>

          <div className="space-y-3">
            {REPORT_GUIDE_ITEMS.map((section) => (
              <div
                key={section.title}
                className="rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-3.5 space-y-1.5 text-left">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-accent">
                  {section.title}
                </h4>
                <ul className="space-y-1 text-xs font-medium text-text-secondary leading-relaxed">
                  {section.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <span className="text-accent font-bold mt-0.5">•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-2xl bg-accent text-accent-contrast font-bold text-sm hover:brightness-110 transition-all active:scale-95"
          >
            Entendido
          </button>
        </div>
      </div>
    </ModalPortal>
  );
};

const REPORT_QUICK_REPLIES = [
  'Ya está corregido en la última versión.',
  'Lo estamos revisando con el equipo.',
  '¿Podrías indicarnos qué pasos seguiste o adjuntar captura?',
  'Incidencia duplicada, ya resuelta.',
];

const ReportManageModal = ({ report, isSaving, onSave, onCancel }) => {
  useModalLock(Boolean(report));
  const initialStatus = report?.status && ['open', 'in_progress'].includes(report.status)
    ? 'resolved'
    : (report?.status || 'resolved');
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState(() => getReportPriority(report));
  const [adminNote, setAdminNote] = useState(report?.adminNote || '');
  const [notifyUser, setNotifyUser] = useState(true);

  if (!report) return null;

  const willNotify = status !== 'open';

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
        onClick={onCancel}>
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-lg bg-bg-primary border border-glass-border rounded-t-[28px] sm:rounded-[28px] p-5 pb-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
                Gestionar reporte #{report.id}
              </span>
              <h3 className="text-lg font-extrabold text-text-primary mt-0.5 line-clamp-2">
                {report.subject}
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                @{report.username || 'Anónimo'}{report.email ? ` · ${report.email}` : ''}
              </p>
            </div>
            <LiquidGlassCloseButton onClick={onCancel} />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary">
              Nuevo estado
            </label>
            <div>
              <GlassSegmentedTabs
                preset="filters"
                id="admin-report-modal-status-tabs"
                scrollable
                size="sm"
                ariaLabel="Nuevo estado del reporte"
                value={status}
                onChange={setStatus}
                items={[
                  { value: 'open', label: 'Pendiente', icon: AlertTriangle },
                  { value: 'in_progress', label: 'En revisión', icon: Clock },
                  { value: 'resolved', label: 'Resuelto', icon: CheckCircle },
                  { value: 'dismissed', label: 'Descartado', icon: Ban },
                ]}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary">
              Prioridad
            </label>
            <div preset="filters">
              <GlassSegmentedTabs
                id="admin-report-modal-priority-tabs"
                scrollable
                size="sm"
                ariaLabel="Prioridad del reporte"
                value={priority}
                onChange={setPriority}
                items={['low', 'medium', 'high', 'critical'].map((prioId) => ({
                  value: prioId,
                  label: REPORT_PRIORITY_META[prioId].label,
                }))}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                Respuesta al usuario (opcional)
              </label>
              <span className="text-[11px] font-mono text-text-muted">
                {adminNote.length}/2000
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {REPORT_QUICK_REPLIES.map((snippet) => (
                <button
                  key={snippet}
                  type="button"
                  onClick={() => setAdminNote(snippet)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/5 text-text-secondary hover:text-accent hover:bg-accent/10 transition-colors text-left"
                >
                  {snippet}
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              maxLength={2000}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Ej: Ya hemos corregido este fallo en la versión v7.19.21. Gracias por avisarnos."
              className="w-full rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/10 dark:ring-white/10 p-3.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          {willNotify && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10">
              <span className="text-xs font-semibold text-text-secondary">
                Notificar al usuario por email y aviso en la app con esta respuesta
              </span>
              <Switch
                checked={notifyUser}
                onCheckedChange={setNotifyUser}
                aria-label="Notificar al usuario por email y aviso en la app"
              />
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
            <Button
              type="button"
              variant="glass"
              size="md"
              disabled={isSaving}
              onClick={onCancel}
              className="app-lg-news-pill flex-1 justify-center font-bold text-sm"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="filled"
              size="md"
              disabled={isSaving}
              onClick={() => onSave({ status, priority, adminNote, notifyUser: willNotify && notifyUser })}
              className="app-lg-accent-cta flex-1 justify-center gap-2 font-bold text-sm disabled:opacity-60"
            >
              {isSaving ? <Spinner size={16} /> : <Send size={15} />}
              <span>Guardar cambio</span>
            </Button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};

const renderTelemetryChipIcon = (kind) => {
  switch (kind) {
    case 'version': return <Tag size={12} />;
    case 'mobile':
    case 'device': return <Smartphone size={13} />;
    case 'desktop':
    case 'screen': return <Monitor size={13} />;
    case 'route': return <Layers size={12} />;
    case 'mode': return <Sparkles size={12} />;
    case 'theme': return <Palette size={12} />;
    case 'offline': return <WifiOff size={12} />;
    case 'lang':
    default: return <Globe size={12} />;
  }
};

const ReportTelemetryBlock = ({ report, onNotify }) => {
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const telemetry = useMemo(() => parseReportTelemetry(report?.deviceInfo), [report?.deviceInfo]);

  const handleCopyDebug = async () => {
    const dump = buildReportDebugDump(report, REPORT_CATEGORY_LABELS);
    const ok = await copyTextToClipboard(dump);
    if (ok) {
      setCopied(true);
      onNotify?.('Ficha técnica copiada al portapapeles', 'success');
      setTimeout(() => setCopied(false), 2000);
    } else {
      onNotify?.('No se pudo copiar al portapapeles', 'error');
    }
  };

  return (
    <div className="mt-5 rounded-[18px] bg-bg-primary/45 ring-1 ring-black/5 dark:ring-white/10 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-bold text-text-secondary uppercase tracking-widest">
          Telemetría y diagnóstico
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {telemetry?.userAgent && (
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-text-secondary hover:text-text-primary bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 transition-colors"
            >
              {showRaw ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              {showRaw ? 'Ocultar detalle técnico' : 'Ver detalle técnico'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyDebug}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold transition-all active:scale-95 ring-1 ${
              copied
                ? 'bg-emerald-500/15 text-emerald-500 ring-emerald-500/30'
                : 'bg-accent/10 text-accent hover:bg-accent/20 ring-accent/25'
            }`}
          >
            {copied ? <Check size={13} strokeWidth={2.5} /> : <Copy size={13} />}
            {copied ? 'Copiado' : 'Copiar debug'}
          </button>
        </div>
      </div>

      {telemetry && telemetry.chips.length > 0 ? (
        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
          {telemetry.chips.map((chip) => {
            const chipClass = chip.tone === 'accent'
              ? 'bg-accent/15 text-accent ring-accent/25'
              : chip.tone === 'warning'
              ? 'bg-amber-500/15 text-amber-500 ring-amber-500/30'
              : 'bg-black/5 dark:bg-white/5 text-text-secondary ring-black/5 dark:ring-white/10';
            return (
              <span
                key={chip.key}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md ring-1 ${chipClass}`}
              >
                {renderTelemetryChipIcon(chip.kind)}
                <span className="break-all">{chip.label}</span>
              </span>
            );
          })}
        </div>
      ) : (
        <p className="text-xs font-medium text-text-muted">
          Sin datos de dispositivo adjuntos en este reporte.
        </p>
      )}

      {telemetry?.lastError && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 ring-1 ring-amber-500/25 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="font-bold">Último error detectado: </span>
            <span className="font-mono break-all">{telemetry.lastError.message}</span>
            {telemetry.lastError.source && (
              <span className="opacity-75"> ({telemetry.lastError.source})</span>
            )}
          </div>
        </div>
      )}

      {showRaw && telemetry?.userAgent && (
        <div className="rounded-xl bg-black/5 dark:bg-black/30 ring-1 ring-black/5 dark:ring-white/10 p-3 text-[11px] font-mono text-text-muted space-y-1 break-all">
          {telemetry.capturedAt && <div>Captura: {telemetry.capturedAt}</div>}
          <div>UA: {telemetry.userAgent}</div>
        </div>
      )}
    </div>
  );
};

class AdminTabErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.warn('[AdminTabErrorBoundary] Error en pestaña admin:', error, errorInfo);
  }
  componentDidUpdate(prevProps) {
    if (prevProps.activeTab !== this.props.activeTab && this.state.hasError) {
      this.setState({ hasError: false, error: null });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="py-16 px-4 flex flex-col items-center justify-center text-center space-y-3 animate-[fade-in_0.3s_ease-out]">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <RefreshCw size={24} />
          </div>
          <h3 className="text-base font-bold text-text-primary">
            No se pudo cargar este apartado
          </h3>
          <p className="text-xs text-text-secondary max-w-sm">
            Ocurrió un problema al inicializar esta sección. Puedes pulsar en reintentar o navegar a otra pestaña.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-4 py-2 rounded-full text-xs font-bold bg-accent text-accent-contrast shadow-md active:scale-95 transition-all cursor-pointer"
          >
            Reintentar sección
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Función auxiliar segura para formatear fechas
const formatDateSafe = (dateString) => {
  if (!dateString) return 'N/A';
  try {
    return new Date(dateString).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit'
    });
  } catch (e) {
    return 'Fecha inválida';
  }
};

// --- BUSCADOR INTELIGENTE: Función para limpiar acentos, espacios y símbolos ---
const normalizeForSearch = (text) => {
  if (!text) return '';
  return text
    .normalize("NFD")                   // Descompone los acentos (ej: 'é' pasa a 'e' + '´')
    .replace(/[\u0300-\u036f]/g, "")    // Elimina los acentos descompuestos
    .replace(/[^a-zA-Z0-9]/g, "")       // Elimina todo lo que no sea letra o número (espacios, @, ., -, _)
    .toLowerCase();                     // Todo a minúsculas
};

// Componente para indicar el método de inicio de sesión como un pequeño Badge
const LoginMethodBadge = ({ user }) => {
  const getMethod = () => {
    if (user.google_id) return { type: 'Google', bg: 'bg-white', icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/google/google-original.svg' };
    if (user.discord_id) return { type: 'Discord', bg: 'bg-[#5865F2]', icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/discord/discord-original.svg' };
    if (user.github_id) return { type: 'GitHub', bg: 'bg-white', icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/github/github-original.svg' };
    if (user.spotify_id) return { type: 'Spotify', bg: 'bg-[#1DB954]', icon: 'https://upload.wikimedia.org/wikipedia/commons/2/26/Spotify_logo_with_text.svg' };
    if (user.x_id) return { type: 'X', bg: 'bg-white', icon: 'https://upload.wikimedia.org/wikipedia/commons/c/ce/X_logo_2023.svg' };
    if (user.facebook_id) return { type: 'Facebook', bg: 'bg-white', icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/facebook/facebook-original.svg' };
    // Por defecto: Email
    return { type: 'Email', bg: 'bg-accent', isApp: true };
  };

  const method = getMethod();

  return (
    <div title={`Registrado vía ${method.type}`} className={`w-5 h-5 flex items-center justify-center rounded-full overflow-hidden shrink-0 ${method.bg} ring-2 ring-bg-primary relative group`}>
      {method.isApp ? (
        <span className="text-accent-contrast text-[10px] font-bold">@</span>
      ) : (
        <img src={method.icon} alt={method.type} className="w-3 h-3 object-contain" />
      )}
    </div>
  );
};

// Componente para indicar desde qué plataforma están conectados (App vs Web)
const PlatformBadge = ({ user }) => {
  const deviceType = user.latest_device || 'web'; // 'app', 'pwa', 'web', 'mobile', 'desktop'

  let icon = <Globe size={10} className="text-white" />;
  let bg = 'bg-blue-500';
  let title = 'Web (Desktop)';

  if (deviceType === 'app') {
    icon = <Smartphone size={10} className="text-white" />;
    bg = 'bg-green-500';
    title = 'App Android Nativa';
  } else if (deviceType === 'pwa') {
    icon = <Smartphone size={10} className="text-white" />;
    bg = 'bg-purple-500';
    title = 'Web App (PWA)';
  } else if (deviceType === 'mobile' || deviceType === 'tablet') {
    icon = <Globe size={10} className="text-white" />;
    bg = 'bg-slate-700';
    title = 'Web (Móvil)';
  }

  return (
    <div title={`Última conexión: ${title}`} className={`w-5 h-5 flex items-center justify-center rounded-full overflow-hidden shrink-0 ${bg} ring-2 ring-bg-primary relative group`}>
      {icon}
    </div>
  );
};

const formatOsLabel = (os, device) => {
  if (os === 'android') return 'Android';
  if (os === 'ios') return 'iOS';
  if (os === 'web') return device === 'pwa' ? 'PWA' : 'Web';
  if (device === 'app') return 'App';
  if (device === 'pwa') return 'PWA';
  return null;
};

const VersionBadge = ({ user }) => {
  const version = user.is_beta ? (user.beta_version || user.latest_app_version) : user.latest_app_version;
  if (!version) return null;

  const osLabel = formatOsLabel(user.latest_app_os, user.latest_device);
  const sessionsTooltip = Array.isArray(user.app_versions) && user.app_versions.length > 0
    ? user.app_versions.map((s) => `v${s.version}${s.os ? ` (${s.os})` : ''}`).join(' · ')
    : `v${version}`;

  if (user.is_beta) {
    return (
      <span
        title={`Beta activa · ${sessionsTooltip}`}
        className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black tracking-wider rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/30"
      >
        BETA · v{version}{osLabel ? ` · ${osLabel}` : ''}
      </span>
    );
  }

  return (
    <span
      title={`Versión detectada · ${sessionsTooltip}`}
      className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold tracking-wider rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 ring-1 ring-sky-500/25"
    >
      v{version}{osLabel ? ` · ${osLabel}` : ''}
    </span>
  );
};

// Componente para el indicador de estado
const formatAccurateOfflineDistance = (date) => {
  const diffMs = Math.max(0, Date.now() - date.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 60) {
    return `hace ${Math.max(1, totalMinutes)} min`;
  }
  const totalHours = Math.floor(diffMs / 3600000);
  if (totalHours < 24) {
    return `hace ${totalHours} h`;
  }
  if (totalHours < 72) {
    const days = Math.floor(totalHours / 24);
    const remHours = totalHours % 24;
    return remHours > 0 ? `hace ${days}d ${remHours}h` : `hace ${days} días`;
  }
  return formatDistanceToNow(date, { addSuffix: true, locale: es });
};

const StatusIndicator = ({ lastSeen }) => {
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    const checkStatus = () => {
      if (!lastSeen) {
        setIsOnline(false);
        return;
      }
      const lastSeenDate = new Date(lastSeen);
      const now = new Date();
      setIsOnline(now - lastSeenDate < ONLINE_THRESHOLD_MS);
    };

    checkStatus();
    const interval = setInterval(checkStatus, 30000);

    return () => clearInterval(interval);
  }, [lastSeen]);

  if (isOnline) {
    return (
      <div className="flex items-center justify-center gap-1.5">
        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
        <span className="text-xs font-bold text-green-500">Online</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="flex items-center gap-1.5">
        <div className="w-2 h-2 rounded-full bg-slate-400" />
        <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Offline</span>
      </div>
      {lastSeen && (
        <span className="text-[10px] text-text-secondary dark:text-slate-300 mt-0.5">
          {formatAccurateOfflineDistance(new Date(lastSeen))}
        </span>
      )}
    </div>
  );
};

const readStoredAdminPref = (key, fallback, allowedValues) => {
  try {
    const val = localStorage.getItem(key);
    if (!val) return fallback;
    if (Array.isArray(allowedValues) && !allowedValues.includes(val)) return fallback;
    return val;
  } catch {
    return fallback;
  }
};

const AdminPanel = ({ onCancel, navigate, scrollRef }) => {
  const { showToast: addToast } = useToast();
  const {
    userProfile,
    token,
    setUserProfile,
    setGamificationData,
    adminReportsCount,
    adminSecurityAlertCount,
    notifications,
    setAdminReportsCount,
    fetchAdminReportsCount,
  } = useAppStore(useShallow(state => ({
    userProfile: state.userProfile,
    token: state.token,
    setUserProfile: state.setUserProfile,
    setGamificationData: state.setGamificationData,
    adminReportsCount: state.adminReportsCount || 0,
    adminSecurityAlertCount: state.adminSecurityAlertCount || 0,
    notifications: state.notifications || [],
    setAdminReportsCount: state.setAdminReportsCount,
    fetchAdminReportsCount: state.fetchAdminReportsCount,
  })));

  const hasAdminSecurityAlert = useMemo(
    () =>
      userProfile?.role === 'admin' &&
      (adminSecurityAlertCount > 0 ||
        (notifications || []).some(n => !n.is_read && n.type === 'security')),
    [userProfile?.role, adminSecurityAlertCount, notifications]
  );

  const { appMode } = useAppMode(userProfile);
  const visibleAdminSections = useMemo(
    () => (appMode === 'admin' ? ADMIN_SECTIONS.filter(item => !ADMIN_NAVBAR_SECTION_IDS.has(item.id)) : ADMIN_SECTIONS),
    [appMode]
  );
  const { activeTab, isMobile, setActiveTab, closeSection } = useSectionNavigation(visibleAdminSections, 'users', scrollRef, 'admin_active_tab');
  const showSystemControls = !isMobile || activeTab === 'users';

  const [reportPage, setReportPage] = useState(1);
  const [reportStatusFilter, setReportStatusFilter] = useState(() =>
    readStoredAdminPref('admin_report_status_filter', 'pending', ['pending', 'open', 'in_progress', 'resolved', 'dismissed', 'all'])
  );
  const [reportCategoryFilter, setReportCategoryFilter] = useState(() =>
    readStoredAdminPref('admin_report_category_filter', 'all')
  );
  const [reportPriorityFilter, setReportPriorityFilter] = useState(() =>
    readStoredAdminPref('admin_report_priority_filter', 'all')
  );
  const [reportPlatformFilter, setReportPlatformFilter] = useState(() =>
    readStoredAdminPref('admin_report_platform_filter', 'all')
  );
  const [reportSortBy, setReportSortBy] = useState(() =>
    readStoredAdminPref('admin_report_sort_by', 'newest')
  );
  const [reportSearchQuery, setReportSearchQuery] = useState('');
  const REPORTS_PER_PAGE = 20;

  const [reports, setReports] = useState([]);
  const [reportToManage, setReportToManage] = useState(null);
  const [showReportGuide, setShowReportGuide] = useState(false);
  const [roleFilter, setRoleFilter] = useState(() => readStoredAdminPref('admin_filter_role', 'ALL'));
  const [platformFilter, setPlatformFilter] = useState(() => readStoredAdminPref('admin_filter_platform', 'ALL'));
  const [versionFilter, setVersionFilter] = useState(() => readStoredAdminPref('admin_filter_version', 'ALL'));
  const [levelFilter, setLevelFilter] = useState(() => readStoredAdminPref('admin_filter_level', 'ALL'));
  const [funnelRange, setFunnelRange] = useState(() => readStoredAdminPref('admin_funnel_range', '30d', ['7d', '30d', 'all'])); // '7d' | '30d' | 'all'
  const [funnelStageFilter, setFunnelStageFilter] = useState(() => readStoredAdminPref('admin_filter_funnel_stage', 'ALL'));
  const [consentFilter, setConsentFilter] = useState(() => readStoredAdminPref('admin_filter_consent', 'ALL'));
  const [christmasFilter, setChristmasFilter] = useState(() => readStoredAdminPref('admin_filter_christmas', 'ALL'));
  const [verificationFilter, setVerificationFilter] = useState(() => readStoredAdminPref('admin_filter_verification', 'ALL', ['ALL', 'VERIFIED', 'UNVERIFIED']));
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [usersPage, setUsersPage] = useState(1);
  const USERS_PER_PAGE = 25;
  const [isDesktopUsersView, setIsDesktopUsersView] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [sortBy, setSortBy] = useState(() => localStorage.getItem('admin_users_sort') || 'default');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = (e) => setIsDesktopUsersView(e.matches);
    sync(mq);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [reportToDelete, setReportToDelete] = useState(null);
  const [showResetMilestonesConfirm, setShowResetMilestonesConfirm] = useState(false);
  const [selectedImageForLightbox, setSelectedImageForLightbox] = useState(null);

  const [users, setUsers] = useState([]);
  const [userAnalytics, setUserAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [showUsersFunnel, setShowUsersFunnel] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [showUsersConsents, setShowUsersConsents] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [showUsersVersions, setShowUsersVersions] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [isLoading, setIsLoading] = useState(true);
  const [usersError, setUsersError] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [userToEdit, setUserToEdit] = useState(null);
  const [userDetailTarget, setUserDetailTarget] = useState(null);
  const [userToDelete, setUserToDelete] = useState(null);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [systemStats, setSystemStats] = useState(null);

  // Estados para gestion de foto de perfil (solo entrenadores)
  const [trainerPhotoTarget, setTrainerPhotoTarget] = useState(null);
  const [cropImageSrc, setCropImageSrc] = useState(null);
  const [isCroppingTrainer, setIsCroppingTrainer] = useState(false);
  const [isUploadingTrainerPhoto, setIsUploadingTrainerPhoto] = useState(false);
  const trainerFileInputRef = useRef(null);

  // Limpieza de memoria para URLs blob
  useEffect(() => {
    return () => {
      if (cropImageSrc && cropImageSrc.startsWith('blob:')) {
        URL.revokeObjectURL(cropImageSrc);
      }
    };
  }, [cropImageSrc]);

  const handleStartTrainerPhoto = (user) => {
    if (!user || (user.role !== 'trainer' && user.role !== 'entrenador')) {
      addToast('Solo se puede gestionar la foto de perfil de entrenadores.', 'warning');
      return;
    }
    setTrainerPhotoTarget(user);
    if (trainerFileInputRef.current) {
      trainerFileInputRef.current.value = '';
      trainerFileInputRef.current.click();
    }
  };

  const handleTrainerFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isValidType = file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!isValidType) {
      addToast('Formato de imagen no valido (solo JPG, PNG, WebP).', 'error');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      addToast('La imagen es demasiado grande (max 15MB).', 'error');
      return;
    }

    if (cropImageSrc && cropImageSrc.startsWith('blob:')) {
      URL.revokeObjectURL(cropImageSrc);
    }

    setCropImageSrc(URL.createObjectURL(file));
    setIsCroppingTrainer(true);
  };

  const handleTrainerCropComplete = async (croppedAreaPixels) => {
    if (!trainerPhotoTarget || !cropImageSrc) return;

    try {
      setIsUploadingTrainerPhoto(true);
      const croppedFile = await getCroppedImg(cropImageSrc, croppedAreaPixels);
      const formData = new FormData();
      formData.append('profileImage', croppedFile);

      const res = await updateTrainerProfileImage(trainerPhotoTarget.id, formData);
      const newUrl = res.profile_image_url;

      setUsers(prev => prev.map(u => u.id === trainerPhotoTarget.id ? { ...u, profile_image_url: newUrl } : u));
      if (userToEdit && userToEdit.id === trainerPhotoTarget.id) {
        setUserToEdit(prev => ({ ...prev, profile_image_url: newUrl }));
      }
      if (userProfile && String(userProfile.id) === String(trainerPhotoTarget.id)) {
        setUserProfile({ ...userProfile, profile_image_url: newUrl });
      }

      addToast('Foto de perfil del entrenador actualizada correctamente', 'success');
      setIsCroppingTrainer(false);
      if (cropImageSrc && cropImageSrc.startsWith('blob:')) {
        URL.revokeObjectURL(cropImageSrc);
      }
      setCropImageSrc(null);
      setTrainerPhotoTarget(null);
    } catch (err) {
      console.error('Error al actualizar foto del entrenador:', err);
      addToast(err.message || 'Error al actualizar la foto de perfil', 'error');
    } finally {
      setIsUploadingTrainerPhoto(false);
    }
  };

  const handleRemoveTrainerPhoto = async (user) => {
    if (!user || (user.role !== 'trainer' && user.role !== 'entrenador')) return;

    try {
      await deleteTrainerProfileImage(user.id);
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, profile_image_url: null } : u));
      if (userToEdit && userToEdit.id === user.id) {
        setUserToEdit(prev => ({ ...prev, profile_image_url: null }));
      }
      if (userProfile && String(userProfile.id) === String(user.id)) {
        setUserProfile({ ...userProfile, profile_image_url: null });
      }
      addToast('Foto de perfil eliminada', 'info');
    } catch (err) {
      console.error('Error al eliminar foto del entrenador:', err);
      addToast(err.message || 'Error al eliminar la foto', 'error');
    }
  };

  useEffect(() => {
    localStorage.setItem('admin_users_sort', sortBy);
  }, [sortBy]);

  useEffect(() => {
    try {
      localStorage.setItem('admin_filter_role', roleFilter);
      localStorage.setItem('admin_filter_platform', platformFilter);
      localStorage.setItem('admin_filter_version', versionFilter);
      localStorage.setItem('admin_filter_level', levelFilter);
      localStorage.setItem('admin_funnel_range', funnelRange);
      localStorage.setItem('admin_filter_funnel_stage', funnelStageFilter);
      localStorage.setItem('admin_filter_consent', consentFilter);
      localStorage.setItem('admin_filter_christmas', christmasFilter);
      localStorage.setItem('admin_filter_verification', verificationFilter);
      localStorage.setItem('admin_report_status_filter', reportStatusFilter);
      localStorage.setItem('admin_report_category_filter', reportCategoryFilter);
      localStorage.setItem('admin_report_priority_filter', reportPriorityFilter);
      localStorage.setItem('admin_report_platform_filter', reportPlatformFilter);
      localStorage.setItem('admin_report_sort_by', reportSortBy);
    } catch {}
  }, [roleFilter, platformFilter, versionFilter, levelFilter, funnelRange, funnelStageFilter, consentFilter, christmasFilter, verificationFilter, reportStatusFilter, reportCategoryFilter, reportPriorityFilter, reportPlatformFilter, reportSortBy]);

  useEffect(() => {
    void fetchAdminReportsCount?.();
  }, [fetchAdminReportsCount]);

  const fetchSystemStats = useCallback(async () => {
    try {
      const response = await getSystemStats();
      if (response && response.stats) {
        setSystemStats(response.stats);
      }
    } catch (error) {
      console.error('Error fetching system stats:', error);
    }
  }, []);

  useEffect(() => {
    if (!showSystemControls) return;
    fetchSystemStats();
    const interval = setInterval(fetchSystemStats, 15000);
    return () => clearInterval(interval);
  }, [fetchSystemStats, showSystemControls]);

  const fetchUserAnalytics = useCallback(async (isInitialLoad = false) => {
    if (isInitialLoad) setLoadingAnalytics(true);
    try {
      const data = await getUserAnalytics();
      if (data && data.summary) {
        setUserAnalytics(data);
      }
    } catch (error) {
      if (isInitialLoad) console.error('Error al cargar analíticas de usuarios:', error);
    } finally {
      if (isInitialLoad) setLoadingAnalytics(false);
    }
  }, []);

  const fetchUsers = useCallback(async (isInitialLoad = false) => {
    if (isInitialLoad) {
      setIsLoading(true);
      setUsersError(false);
    }
    try {
      const data = await getAllUsers();
      setUsers(data || []);
      setUsersError(false);
    } catch (error) {
      if (isInitialLoad) {
        setUsersError(true);
        addToast(error.message || 'No se pudo cargar la lista de usuarios.', 'error');
      } else {
        console.error("Error al refrescar usuarios:", error);
      }
    } finally {
      if (isInitialLoad) setIsLoading(false);
    }
  }, [addToast]);

  const fetchReports = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const data = await getBugReports();
      const sortedData = (data || []).sort((a, b) => {
        return new Date(b.created_at) - new Date(a.created_at);
      });
      setReports(sortedData);
      const pendingTotal = sortedData.filter(r => !r?.status || ['open', 'in_progress'].includes(r.status)).length;
      setAdminReportsCount?.(pendingTotal);
    } catch (error) {
      if (!silent) addToast('Error al cargar reportes de bugs', 'error');
      console.error(error);
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [addToast, setAdminReportsCount]);

  useEffect(() => {
    if (activeTab === 'users') {
      fetchUsers(true);
      fetchUserAnalytics(true);
    } else if (activeTab === 'reports') {
      fetchReports(false);
    }
  }, [activeTab, fetchUsers, fetchUserAnalytics, fetchReports]);

  useEffect(() => {
    if (activeTab !== 'users') return undefined;
    let debounceTimer;
    const onUsersUpdated = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        fetchUsers(false);
        fetchUserAnalytics(false);
      }, 600);
    };
    const onLiveWorkouts = (evt) => {
      const snapshot = evt?.detail;
      if (!snapshot || !Array.isArray(snapshot.users)) return;
      const activeMap = new Map(snapshot.users.map((entry) => [Number(entry.userId), entry]));
      setUserAnalytics((prev) => prev ? {
        ...prev,
        summary: { ...prev.summary, trainingNow: Number(snapshot.count ?? snapshot.users.length) || 0 },
        liveWorkouts: snapshot.users,
      } : prev);
      setUsers((prev) => prev.map((u) => {
        const match = activeMap.get(Number(u.id));
        return {
          ...u,
          isTrainingNow: Boolean(match),
          activeWorkoutName: match?.routineName || null,
        };
      }));
    };
    const onResume = () => {
      fetchUsers(false);
      fetchUserAnalytics(false);
    };
    window.addEventListener('admin-users-updated', onUsersUpdated);
    window.addEventListener('admin-live-workouts', onLiveWorkouts);
    window.addEventListener('pfg:app-resume', onResume);
    window.addEventListener('online', onResume);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchUsers(false);
      fetchUserAnalytics(false);
    }, 30000);
    return () => {
      clearTimeout(debounceTimer);
      clearInterval(interval);
      window.removeEventListener('admin-users-updated', onUsersUpdated);
      window.removeEventListener('admin-live-workouts', onLiveWorkouts);
      window.removeEventListener('pfg:app-resume', onResume);
      window.removeEventListener('online', onResume);
    };
  }, [activeTab, fetchUsers, fetchUserAnalytics]);

  useEffect(() => {
    if (activeTab !== 'reports') return undefined;
    let debounceTimer;
    const onReportsUpdated = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        fetchReports(true);
      }, 450);
    };
    const onResume = () => fetchReports(true);
    window.addEventListener('admin-reports-updated', onReportsUpdated);
    window.addEventListener('pfg:app-resume', onResume);
    window.addEventListener('online', onResume);
    return () => {
      clearTimeout(debounceTimer);
      window.removeEventListener('admin-reports-updated', onReportsUpdated);
      window.removeEventListener('pfg:app-resume', onResume);
      window.removeEventListener('online', onResume);
    };
  }, [activeTab, fetchReports]);

  const handleSaveUser = async (userId, userData) => {
    setIsUpdating(true);
    try {
      const targetId = userId || userToEdit.id;
      const updatedUser = await updateUser(targetId, userData);

      setUsers(users.map(u => u.id === targetId ? { ...u, ...updatedUser } : u));
      
      if (userProfile && String(targetId) === String(userProfile.id)) {
        setUserProfile({
          ...userProfile,
          level: updatedUser.level,
          xp: updatedUser.xp,
          role: updatedUser.role,
          name: updatedUser.name,
          username: updatedUser.username,
          ...(updatedUser.profile_image_url ? { profile_image_url: updatedUser.profile_image_url } : {})
        });
      }

      addToast('Usuario guardado exitosamente', 'success');
      setUserToEdit(null);
    } catch (error) {
      addToast(error.message || 'Error al guardar el usuario', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCreateUser = async (userData) => {
    setIsUpdating(true);
    try {
      const newUser = await createUser(userData);
      setUsers([newUser, ...users]);
      addToast('Usuario creado exitosamente', 'success');
      setIsCreatingUser(false);
    } catch (error) {
      addToast(error.message || 'Error al crear el usuario', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleFreeMemory = async () => {
    setIsUpdating(true);
    try {
      const res = await freeServerMemory();
      addToast(res.message, res.success ? 'success' : 'error');
      if (res.stats) {
        setSystemStats(res.stats);
      }
    } catch (error) {
      addToast('Error al intentar liberar memoria', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    
    if (userProfile && String(userToDelete.id) === String(userProfile.id)) {
        addToast('No puedes eliminar tu propia cuenta desde este panel.', 'error');
        setUserToDelete(null);
        return;
    }

    setIsUpdating(true);
    try {
      await deleteUser(userToDelete.id);
      setUsers(users.filter(u => u.id !== userToDelete.id));
      addToast('Usuario eliminado exitosamente', 'success');
    } catch (error) {
      addToast(error.message || 'Error al eliminar el usuario', 'error');
    } finally {
      setIsUpdating(false);
      setUserToDelete(null);
    }
  };

  const handleUpdateReportStatus = async ({ status, priority, adminNote, notifyUser }) => {
    if (!reportToManage) return;
    setIsUpdating(true);
    try {
      const res = await updateBugReportStatus(reportToManage.id, { status, priority, adminNote, notifyUser });
      const updated = res?.report || {
        ...reportToManage,
        status,
        priority: priority || getReportPriority(reportToManage),
        adminNote: String(adminNote || '').trim(),
        resolvedAt: ['resolved', 'dismissed'].includes(status) ? new Date().toISOString() : null,
      };
      const nextReports = reports.map(r => (r.id === reportToManage.id ? updated : r));
      setReports(nextReports);
      const nextPending = typeof res?.pendingCount === 'number'
        ? res.pendingCount
        : nextReports.filter(r => !r?.status || ['open', 'in_progress'].includes(r.status)).length;
      setAdminReportsCount?.(nextPending);
      addToast(`Reporte actualizado a ${REPORT_STATUS_META[status]?.label || status}`, 'success');
      setReportToManage(null);
    } catch (error) {
      addToast(error.message || 'Error al actualizar el reporte', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handlePermanentDeleteReport = async () => {
    if (!reportToDelete) return;
    setIsUpdating(true);
    try {
      const res = await deleteBugReport(reportToDelete.id);
      const nextReports = reports.filter(r => r.id !== reportToDelete.id);
      setReports(nextReports);
      const nextPending = typeof res?.pendingCount === 'number'
        ? res.pendingCount
        : nextReports.filter(r => !r?.status || ['open', 'in_progress'].includes(r.status)).length;
      setAdminReportsCount?.(nextPending);
      addToast('Reporte eliminado permanentemente', 'info');
      setReportToDelete(null);
    } catch (error) {
      addToast('Error al eliminar reporte', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const getUserDate = (user) => {
      return user.createdAt || user.created_at || new Date().toISOString();
  };

  

  const getTime = (dateString) => {
    if (!dateString) return 0;
    try {
       const t = new Date(dateString).getTime();
       return isNaN(t) ? 0 : t;
    } catch (e) { return 0; }
  };

  const filteredAndSortedUsers = useMemo(() => {
    let filtered = [...users];
    
    if (roleFilter !== 'ALL') {
      filtered = filtered.filter(u => (u.role || 'trainee').toUpperCase() === roleFilter);
    }

    if (platformFilter !== 'ALL') {
       filtered = filtered.filter(u => {
          const device = (u.latest_device || 'web').toLowerCase();
          if (platformFilter === 'APP') return device === 'app' || device === 'pwa';
          if (platformFilter === 'MOBILE_WEB') return device === 'mobile';
          if (platformFilter === 'DESKTOP') return device === 'desktop' || device === 'web';
          return true;
       });
    }

    if (versionFilter !== 'ALL') {
      filtered = filtered.filter(u => {
        const hasVersion = Boolean(u.latest_app_version || u.beta_version);
        if (versionFilter === 'BETA') return Boolean(u.is_beta);
        if (versionFilter === 'STABLE') return hasVersion && !u.is_beta;
        if (versionFilter === 'UNKNOWN') return !hasVersion;
        if (versionFilter.startsWith('VER:')) {
          const target = versionFilter.slice(4);
          return (
            u.latest_app_version === target ||
            u.beta_version === target ||
            (Array.isArray(u.app_versions) && u.app_versions.some(v => v.version === target))
          );
        }
        return true;
      });
    }

    if (levelFilter !== 'ALL') {
       filtered = filtered.filter(u => {
          const lvl = u.level || 1;
          if (levelFilter === 'BEGINNER') return lvl >= 1 && lvl <= 10;
          if (levelFilter === 'INTERMEDIATE') return lvl >= 11 && lvl <= 20;
          if (levelFilter === 'ADVANCED') return lvl >= 21 && lvl <= 30;
          if (levelFilter === 'ELITE') return lvl >= 31 && lvl <= 40;
          if (levelFilter === 'LEGEND') return lvl >= 41;
          return true;
       });
    }
    
    if (deferredSearchQuery.trim()) {
      const q = deferredSearchQuery.toLowerCase().trim();
      filtered = filtered.filter(u => 
        (u.name || '').toLowerCase().includes(q) || 
        (u.email || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q)
      );
    }

    if (funnelStageFilter !== 'ALL') {
      const now = Date.now();
      filtered = filtered.filter(u => {
        if (u.role === 'admin' || u.role === 'trainer' || u.role === 'entrenador') return false;
        if (funnelRange !== 'all') {
          const createdMs = getTime(getUserDate(u));
          const days = funnelRange === '7d' ? 7 : 30;
          if (!createdMs || (now - createdMs) > days * 24 * 60 * 60 * 1000) return false;
        }
        if (funnelStageFilter === 'STUCK_PROFILE') return !(u.goal && (u.height || u.age));
        if (funnelStageFilter === 'STUCK_ROUTINE') return Number(u.routineCount || 0) === 0;
        if (funnelStageFilter === 'STUCK_WORKOUT1') return Number(u.workoutCount || 0) === 0;
        if (funnelStageFilter === 'STUCK_WORKOUT2') return Number(u.workoutCount || 0) === 1;
        if (funnelStageFilter === 'STUCK_NUTRITION') return Number(u.nutritionCount || 0) === 0;
        return true;
      });
    }

    if (consentFilter !== 'ALL') {
      filtered = filtered.filter(u => {
        if (u.role === 'admin' || u.role === 'trainer' || u.role === 'entrenador') return false;
        const hasPush = Boolean(u.hasVoluntaryPush);
        const hasEmail = Boolean(u.hasVoluntaryEmail);
        if (consentFilter === 'ANY_VOLUNTARY') return hasPush || hasEmail;
        if (consentFilter === 'VOLUNTARY_PUSH') return hasPush;
        if (consentFilter === 'VOLUNTARY_EMAIL') return hasEmail;
        if (consentFilter === 'ONLY_MANDATORY') return !hasPush && !hasEmail;
        return true;
      });
    }

    if (christmasFilter !== 'ALL') {
      filtered = filtered.filter(u => {
        const hasTheme = Boolean(u.hasChristmasTheme) || u.role === 'admin' || (u.referralCount || 0) >= 1;
        const claimed = Boolean(u.hasChristmasBadge);
        if (christmasFilter === 'HAS_CHRISTMAS') return hasTheme;
        if (christmasFilter === 'CLAIMED') return claimed;
        if (christmasFilter === 'NO_CHRISTMAS') return !hasTheme;
        return true;
      });
    }

    if (verificationFilter !== 'ALL') {
      filtered = filtered.filter(u =>
        verificationFilter === 'VERIFIED' ? Boolean(u.is_verified) : !u.is_verified
      );
    }
    
    switch (sortBy) {
      case 'date':
      case 'newest':
        return filtered.sort((a, b) => getTime(getUserDate(b)) - getTime(getUserDate(a)));
      case 'alpha':
        return filtered.sort((a, b) => (a.username || a.name || '').localeCompare(b.username || b.name || ''));
      case 'default':
      default:
        return filtered.sort((a, b) => {
          const diff = getTime(b.lastSeen) - getTime(a.lastSeen);
          return diff !== 0 ? diff : getTime(getUserDate(b)) - getTime(getUserDate(a));
        });
    }
  }, [users, sortBy, deferredSearchQuery, roleFilter, platformFilter, versionFilter, levelFilter, funnelStageFilter, funnelRange, consentFilter, christmasFilter, verificationFilter]);

  useEffect(() => {
    setUsersPage(1);
  }, [deferredSearchQuery, roleFilter, platformFilter, versionFilter, levelFilter, funnelStageFilter, funnelRange, consentFilter, christmasFilter, verificationFilter, sortBy]);

  const verificationStats = useMemo(() => {
    let verified = 0;
    let unverified = 0;
    for (const u of users) {
      if (u.is_verified) verified += 1;
      else unverified += 1;
    }
    return { verified, unverified };
  }, [users]);

  const totalUserPages = Math.max(1, Math.ceil(filteredAndSortedUsers.length / USERS_PER_PAGE));
  const safeUsersPage = Math.min(Math.max(1, usersPage), totalUserPages);
  const paginatedUsers = useMemo(() => {
    const start = (safeUsersPage - 1) * USERS_PER_PAGE;
    return filteredAndSortedUsers.slice(start, start + USERS_PER_PAGE);
  }, [filteredAndSortedUsers, safeUsersPage]);

  const reportStatusCounts = useMemo(() => {
    const counts = { open: 0, in_progress: 0, resolved: 0, dismissed: 0, pending: 0, urgentPending: 0, all: reports.length };
    reports.forEach((r) => {
      const st = r?.status || 'open';
      const prio = getReportPriority(r);
      if (counts[st] !== undefined) counts[st] += 1;
      if (st === 'open' || st === 'in_progress') {
        counts.pending += 1;
        if (prio === 'high' || prio === 'critical') counts.urgentPending += 1;
      }
    });
    return counts;
  }, [reports]);

  const hasActiveReportFilters = Boolean(
    reportSearchQuery.trim()
    || reportCategoryFilter !== 'all'
    || reportPriorityFilter !== 'all'
    || reportPlatformFilter !== 'all'
    || reportSortBy !== 'newest'
  );

  const resetReportFilters = () => {
    setReportSearchQuery('');
    setReportCategoryFilter('all');
    setReportPriorityFilter('all');
    setReportPlatformFilter('all');
    setReportSortBy('newest');
    setReportPage(1);
  };

  const filteredReports = useMemo(() => {
    const needle = normalizeReportSearch(reportSearchQuery.trim());
    const list = reports.filter((r) => {
      const st = r?.status || 'open';
      if (reportStatusFilter === 'pending') {
        if (st !== 'open' && st !== 'in_progress') return false;
      } else if (reportStatusFilter !== 'all' && st !== reportStatusFilter) {
        return false;
      }

      if (reportCategoryFilter !== 'all' && (r?.category || 'other') !== reportCategoryFilter) {
        return false;
      }

      const prio = getReportPriority(r);
      if (reportPriorityFilter === 'urgent') {
        if (prio !== 'high' && prio !== 'critical') return false;
      } else if (reportPriorityFilter !== 'all' && prio !== reportPriorityFilter) {
        return false;
      }

      if (reportPlatformFilter !== 'all') {
        const bucket = detectReportPlatformBucket(r?.deviceInfo);
        if (bucket !== reportPlatformFilter) return false;
      }

      if (needle) {
        const telemetry = parseReportTelemetry(r?.deviceInfo);
        const haystack = normalizeReportSearch([
          `#${r?.id ?? ''}`,
          r?.subject,
          r?.description,
          r?.username,
          r?.email,
          r?.adminNote,
          telemetry?.routeLabel,
          telemetry?.appVersion,
          telemetry?.runtimeLabel,
          telemetry?.osLabel,
        ].filter(Boolean).join(' '));
        if (!haystack.includes(needle)) return false;
      }

      return true;
    });

    return list.toSorted((a, b) => {
      if (reportSortBy === 'priority_desc') {
        const rankA = REPORT_PRIORITY_META[getReportPriority(a)]?.rank || 2;
        const rankB = REPORT_PRIORITY_META[getReportPriority(b)]?.rank || 2;
        if (rankB !== rankA) return rankB - rankA;
      }
      const timeA = getTime(a?.created_at);
      const timeB = getTime(b?.created_at);
      return reportSortBy === 'oldest' ? timeA - timeB : timeB - timeA;
    });
  }, [reports, reportStatusFilter, reportCategoryFilter, reportPriorityFilter, reportPlatformFilter, reportSearchQuery, reportSortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / REPORTS_PER_PAGE));
  const currentReports = useMemo(() => {
    const safePage = Math.min(reportPage, totalPages);
    const startIndex = (safePage - 1) * REPORTS_PER_PAGE;
    return filteredReports.slice(startIndex, startIndex + REPORTS_PER_PAGE);
  }, [filteredReports, reportPage, totalPages]);

  const galaxyUsersCount = useMemo(() => users.filter(user => user.role === 'admin' || (user.referralCount || 0) >= 3).length, [users]);
  const desertUsersCount = useMemo(() => users.filter(user => user.role === 'admin' || (user.referralCount || 0) >= 5).length, [users]);
  const oceanUsersCount = useMemo(() => users.filter(user => user.role === 'admin' || (user.referralCount || 0) >= 7).length, [users]);
  const christmasUsersCount = useMemo(() => users.filter(user => Boolean(user.hasChristmasTheme) || user.role === 'admin' || (user.referralCount || 0) >= 1).length, [users]);
  const christmasClaimedCount = useMemo(() => users.filter(user => Boolean(user.hasChristmasBadge)).length, [users]);

  const retentionFunnel = useMemo(() => {
    const now = Date.now();
    const regularUsers = users.filter(u => u.role !== 'admin' && u.role !== 'trainer' && u.role !== 'entrenador');

    const cohort = regularUsers.filter(u => {
      if (funnelRange === 'all') return true;
      const createdMs = getTime(getUserDate(u));
      if (!createdMs) return false;
      const days = funnelRange === '7d' ? 7 : 30;
      return (now - createdMs) <= days * 24 * 60 * 60 * 1000;
    });

    const total = cohort.length;
    const hasProfile = (u) => Boolean(u.goal && (u.height || u.age));
    const hasRoutine = (u) => Number(u.routineCount || 0) >= 1;
    const hasWorkout1 = (u) => Number(u.workoutCount || 0) >= 1;
    const hasWorkout2 = (u) => Number(u.workoutCount || 0) >= 2;
    const hasNutrition = (u) => Number(u.nutritionCount || 0) >= 1;

    const profileCount = cohort.filter(hasProfile).length;
    const routineCount = cohort.filter(hasRoutine).length;
    const workout1Count = cohort.filter(hasWorkout1).length;
    const workout2Count = cohort.filter(hasWorkout2).length;
    const nutritionCount = cohort.filter(hasNutrition).length;

    const pct = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);

    const steps = [
      {
        id: 'STUCK_PROFILE',
        stepNum: 1,
        label: 'Perfil físico',
        sublabel: 'Completaron onboarding',
        count: profileCount,
        missingCount: Math.max(0, total - profileCount),
        percent: pct(profileCount),
        color: 'from-blue-500 to-cyan-400',
        badgeClass: 'bg-blue-500/15 text-blue-500 ring-blue-500/30'
      },
      {
        id: 'STUCK_ROUTINE',
        stepNum: 2,
        label: '1ª Rutina creada',
        sublabel: 'Tienen al menos 1 rutina',
        count: routineCount,
        missingCount: Math.max(0, total - routineCount),
        percent: pct(routineCount),
        color: 'from-violet-500 to-purple-400',
        badgeClass: 'bg-purple-500/15 text-purple-500 ring-purple-500/30'
      },
      {
        id: 'STUCK_WORKOUT1',
        stepNum: 3,
        label: '1er Entreno',
        sublabel: 'Registraron 1ª sesión',
        count: workout1Count,
        missingCount: Math.max(0, total - workout1Count),
        percent: pct(workout1Count),
        color: 'from-amber-500 to-orange-400',
        badgeClass: 'bg-amber-500/15 text-amber-500 ring-amber-500/30'
      },
      {
        id: 'STUCK_WORKOUT2',
        stepNum: 4,
        label: '2º Entreno',
        sublabel: 'Volvieron a entrenar',
        count: workout2Count,
        missingCount: Math.max(0, total - workout2Count),
        percent: pct(workout2Count),
        color: 'from-emerald-500 to-teal-400',
        badgeClass: 'bg-emerald-500/15 text-emerald-500 ring-emerald-500/30'
      },
      {
        id: 'STUCK_NUTRITION',
        stepNum: 5,
        label: '1ª Comida',
        sublabel: 'Usaron diario nutricional',
        count: nutritionCount,
        missingCount: Math.max(0, total - nutritionCount),
        percent: pct(nutritionCount),
        color: 'from-pink-500 to-rose-400',
        badgeClass: 'bg-pink-500/15 text-pink-500 ring-pink-500/30'
      }
    ];

    // Detectar el mayor salto de abandono secuencial (Registro -> Perfil -> Rutina -> 1er Entreno -> 2º Entreno)
    const sequential = [
      { from: 'Registro', to: 'Perfil físico', lost: total - profileCount },
      { from: 'Perfil físico', to: 'Crear 1ª rutina', lost: Math.max(0, profileCount - routineCount) },
      { from: 'Crear 1ª rutina', to: 'Completar 1er entreno', lost: Math.max(0, routineCount - workout1Count) },
      { from: '1er entreno', to: 'Completar 2º entreno', lost: Math.max(0, workout1Count - workout2Count) }
    ];
    const biggestDrop = total > 0
      ? sequential.reduce((best, cur) => (cur.lost > best.lost ? cur : best), sequential[0])
      : null;

    return { total, steps, biggestDrop };
  }, [users, funnelRange]);

  const notificationConsentStats = useMemo(() => {
    const regularUsers = users.filter(u => u.role !== 'admin' && u.role !== 'trainer' && u.role !== 'entrenador');
    const total = regularUsers.length;
    const voluntaryPush = regularUsers.filter(u => Boolean(u.hasVoluntaryPush)).length;
    const voluntaryPushWithDevice = regularUsers.filter(u => Boolean(u.hasVoluntaryPush) && Number(u.pushSubCount || 0) > 0).length;
    const voluntaryEmail = regularUsers.filter(u => Boolean(u.hasVoluntaryEmail)).length;
    const voluntaryTrainingEmail = regularUsers.filter(u => Boolean(u.hasTrainingEmail)).length;
    const voluntaryEmailVerified = regularUsers.filter(u => Boolean(u.hasVoluntaryEmail) && Boolean(u.is_verified)).length;
    const voluntaryAny = regularUsers.filter(u => Boolean(u.hasVoluntaryPush) || Boolean(u.hasVoluntaryEmail)).length;
    const onlyMandatory = regularUsers.filter(u => !u.hasVoluntaryPush && !u.hasVoluntaryEmail).length;
    const pct = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);

    return {
      total,
      voluntaryAny,
      voluntaryAnyPct: pct(voluntaryAny),
      voluntaryPush,
      voluntaryPushPct: pct(voluntaryPush),
      voluntaryPushWithDevice,
      voluntaryEmail,
      voluntaryTrainingEmail,
      voluntaryEmailPct: pct(voluntaryEmail),
      voluntaryEmailVerified,
      onlyMandatory,
      onlyMandatoryPct: pct(onlyMandatory),
    };
  }, [users]);

  const versionStats = useMemo(() => {
    const counts = new Map();
    let betaCount = 0;
    let trackedCount = 0;

    for (const u of users) {
      if (u.is_beta) betaCount += 1;
      const primary = u.is_beta ? (u.beta_version || u.latest_app_version) : u.latest_app_version;
      if (primary) {
        trackedCount += 1;
        counts.set(primary, (counts.get(primary) || 0) + 1);
      }
    }

    const breakdown = Array.from(counts.entries())
      .map(([version, count]) => ({
        version,
        count,
        isBeta: /(?:^|[-.])(beta|alpha|rc)(?:[.-]|\d|$)/i.test(version),
      }))
      .sort((a, b) => b.count - a.count || b.version.localeCompare(a.version));

    return {
      betaCount,
      trackedCount,
      unknownCount: Math.max(0, users.length - trackedCount),
      breakdown,
    };
  }, [users]);

  if (userProfile?.role === 'admin' && !userProfile?.two_factor_enabled) {
    return (
      <div className="w-full max-w-lg mx-auto px-4 py-10 md:py-16 animate-[fade-in_0.4s_ease-out]">
        <GlassCard className="p-6 sm:p-10 rounded-[28px] text-center border-none ring-1 ring-amber-500/25">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto mb-5 ring-1 ring-amber-500/30">
            <Lock size={34} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary mb-2 tracking-tight">
            2FA obligatorio para Admin
          </h1>
          <p className="text-sm sm:text-base text-text-secondary leading-relaxed mb-7">
            Para proteger las cuentas de usuarios y la bandeja de entrada, activa la verificación en dos pasos antes de acceder al panel de administración.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate('twoFactorSetup')}
              className="flex-1 rounded-[18px] bg-accent text-accent-contrast font-bold py-3.5 px-5 transition-all hover:opacity-95 active:scale-[0.98]"
            >
              Activar 2FA ahora
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-[18px] bg-black/5 dark:bg-white/10 text-text-primary font-semibold py-3.5 px-5 transition-all hover:bg-black/10 dark:hover:bg-white/15"
            >
              Volver
            </button>
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div id="tutorial-admin-panel" className="w-full min-w-0 max-w-6xl xl:max-w-7xl mx-auto px-4 py-2 md:p-6 lg:p-8 animate-[fade-in_0.5s_ease-out]">
      {showSystemControls && <div className="flex items-center justify-end gap-2 mb-6 sm:mb-8 md:justify-between md:gap-6">
        <div className="hidden items-center gap-4 md:flex">
          <LiquidGlassBackButton
            onClick={onCancel}
            ariaLabel="Volver al Hub"
            title="Volver al Hub"
          />

          <h1 className="hidden md:block text-4xl font-extrabold tracking-tight text-text-primary">Admin</h1>
        </div>
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          {systemStats && (
            <div className="flex flex-col items-end justify-center bg-black/5 dark:bg-white/5 px-3 py-1.5 rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
              <span className="text-[9px] sm:text-[10px] font-black text-text-muted uppercase tracking-wider leading-none mb-1">RAM Usada</span>
              <span className="text-xs sm:text-sm font-extrabold text-text-primary leading-none">
                {systemStats.ram.heapUsed} <span className="text-[10px] text-text-secondary font-bold">MB</span>
              </span>
            </div>
          )}
          <Button
            type="button"
            variant="filled"
            size="md"
            onClick={handleFreeMemory}
            disabled={isUpdating}
            className="app-lg-accent-cta text-xs sm:text-sm w-fit"
            title="Forzar al servidor a liberar memoria RAM no utilizada"
          >
            <RefreshCw size={16} className={isUpdating ? "animate-spin" : ""} />
            <span>Liberar RAM</span>
          </Button>
        </div>
      </div>}

      {isMobile && !activeTab && (
        <MobileSectionList
          id="tutorial-admin-tabs"
          label="Apartados del panel Admin"
          sections={visibleAdminSections.map(tab => {
            if (tab.id === 'reports') {
              return { ...tab, count: activeTab === 'reports' ? reports.length : adminReportsCount };
            }
            if (tab.id === 'security') {
              return { ...tab, badge: hasAdminSecurityAlert };
            }
            return tab;
          })}
          onSelect={setActiveTab}
        />
      )}
      {!isMobile && (
        <nav id="tutorial-admin-tabs" aria-label="Apartados del panel Admin" className="hidden md:block mb-6">
          <GlassSegmentedTabs
            preset="admin"
            id="admin-section-glisse-tabs"
            scrollable
            ariaLabel="Apartados del panel Admin"
            value={activeTab}
            onChange={setActiveTab}
            items={visibleAdminSections.map(({ id, label, icon, danger }) => ({
              value: id,
              label,
              icon,
              badge:
                id === 'reports'
                  ? (activeTab === 'reports' ? reports.length : adminReportsCount)
                  : id === 'security'
                    ? hasAdminSecurityAlert
                    : undefined,
              badgeTone: danger ? 'danger' : undefined,
            }))}
          />
        </nav>
      )}

      {activeTab && <GlassCard className="glass w-full min-w-0 max-w-full p-3.5 sm:p-6 md:p-8 shadow-xl border-none ring-1 ring-inset ring-black/5 dark:ring-white/10 rounded-2xl sm:rounded-[32px]">
        {activeTab === 'users' ? (
          /* --- CONTENIDO PESTAÑA USUARIOS --- */
          <>
            {/* Resumen Live + Gráficas de Volumen Semanal y Tiempo en App */}
            <AdminUsersAnalytics analytics={userAnalytics} isLoading={loadingAnalytics} usersFallback={users} />

            {/* Temas desbloqueables en una sola línea responsive */}
            <div className="w-full min-w-0 max-w-full flex flex-nowrap items-stretch gap-2.5 overflow-x-auto no-scrollbar py-1 px-0.5 mb-4 lg:grid lg:grid-cols-5 lg:overflow-visible lg:p-0">
              <div className="min-w-[130px] lg:min-w-0 shrink-0 lg:shrink bg-black/5 dark:bg-white/5 rounded-2xl px-3.5 py-2.5 ring-1 ring-inset ring-black/5 dark:ring-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Users size={15} className="text-text-secondary shrink-0" />
                  <span className="text-[11px] font-extrabold text-text-secondary uppercase tracking-wider truncate">Total</span>
                </div>
                <span className="text-lg font-black text-text-primary tabular-nums shrink-0">{users.length}</span>
              </div>
              <button
                type="button"
                onClick={() => setChristmasFilter(prev => prev === 'HAS_CHRISTMAS' ? 'ALL' : 'HAS_CHRISTMAS')}
                className={`min-w-[155px] lg:min-w-0 shrink-0 lg:shrink text-left rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 transition-all cursor-pointer ${
                  christmasFilter !== 'ALL'
                    ? 'bg-[#e11d48]/15 ring-2 ring-inset ring-[#e11d48]/70 shadow-sm'
                    : 'bg-[#e11d48]/5 ring-1 ring-inset ring-[#e11d48]/20 hover:ring-[#e11d48]/45'
                }`}
                title="Pulsa para filtrar quién tiene el tema de Navidad"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Snowflake size={15} className="text-[#e11d48] shrink-0" />
                  <span className="text-[11px] font-extrabold text-[#e11d48] uppercase tracking-wider truncate">
                    Navidad <span className="opacity-75 font-bold">({christmasClaimedCount})</span>
                  </span>
                </div>
                <span className="text-lg font-black text-[#e11d48] tabular-nums shrink-0">{christmasUsersCount}</span>
              </button>
              <div className="min-w-[130px] lg:min-w-0 shrink-0 lg:shrink bg-[#a855f7]/5 rounded-2xl px-3.5 py-2.5 ring-1 ring-inset ring-[#a855f7]/20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles size={15} className="text-[#a855f7] shrink-0" />
                  <span className="text-[11px] font-extrabold text-[#a855f7] uppercase tracking-wider truncate">Galaxia</span>
                </div>
                <span className="text-lg font-black text-[#a855f7] tabular-nums shrink-0">{galaxyUsersCount}</span>
              </div>
              <div className="min-w-[130px] lg:min-w-0 shrink-0 lg:shrink bg-[#f59e0b]/5 rounded-2xl px-3.5 py-2.5 ring-1 ring-inset ring-[#f59e0b]/20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Sun size={15} className="text-[#f59e0b] shrink-0" />
                  <span className="text-[11px] font-extrabold text-[#f59e0b] uppercase tracking-wider truncate">Desierto</span>
                </div>
                <span className="text-lg font-black text-[#f59e0b] tabular-nums shrink-0">{desertUsersCount}</span>
              </div>
              <div className="min-w-[130px] lg:min-w-0 shrink-0 lg:shrink bg-[#0ea5e9]/5 rounded-2xl px-3.5 py-2.5 ring-1 ring-inset ring-[#0ea5e9]/20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Droplets size={15} className="text-[#0ea5e9] shrink-0" />
                  <span className="text-[11px] font-extrabold text-[#0ea5e9] uppercase tracking-wider truncate">Océano</span>
                </div>
                <span className="text-lg font-black text-[#0ea5e9] tabular-nums shrink-0">{oceanUsersCount}</span>
              </div>
            </div>

            {/* EMBUDO DE RETENCIÓN Y ABANDONO (Plegable para orden en móvil) */}
            <div className="mb-4 p-4 sm:p-5 bg-black/5 dark:bg-white/5 rounded-[24px] ring-1 ring-black/5 dark:ring-white/10">
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${showUsersFunnel ? 'mb-4' : ''}`}>
                <button
                  type="button"
                  onClick={() => setShowUsersFunnel(prev => !prev)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <h3 className="text-sm sm:text-base font-black text-text-primary tracking-tight truncate">
                    Embudo de Activación
                  </h3>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent/15 text-accent ring-1 ring-accent/30 shrink-0 whitespace-nowrap">
                    {retentionFunnel.total} eval.
                  </span>
                  {showUsersFunnel ? <ChevronUp size={16} className="text-text-muted shrink-0" /> : <ChevronDown size={16} className="text-text-muted shrink-0" />}
                </button>

                {showUsersFunnel && (
                  <div className="self-end sm:self-auto shrink-0">
                    <GlassSegmentedTabs
                      preset="compact"
                      id="admin-funnel-range-tabs"
                      size="sm"
                      ariaLabel="Rango del embudo de activación"
                      value={funnelRange}
                      onChange={setFunnelRange}
                      items={[
                        { value: '7d', label: '7d' },
                        { value: '30d', label: '30d' },
                        { value: 'all', label: 'Todos' },
                      ]}
                    />
                  </div>
                )}
              </div>

              {showUsersFunnel && (<>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {retentionFunnel.steps.map((step) => {
                  const isSelected = funnelStageFilter === step.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setFunnelStageFilter(prev => (prev === step.id ? 'ALL' : step.id))}
                      className={`text-left p-4 rounded-2xl transition-all flex flex-col justify-between gap-3 cursor-pointer ring-inset ${
                        isSelected
                          ? 'bg-accent/15 ring-2 ring-accent shadow-md'
                          : 'bg-bg-primary/80 hover:bg-bg-primary ring-1 ring-black/5 dark:ring-white/10'
                      }`}
                    >
                      <div className="space-y-1 w-full">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ring-1 ${step.badgeClass}`}>
                            Paso {step.stepNum}
                          </span>
                          <span className="text-xs font-extrabold text-text-secondary">
                            {step.count}/{retentionFunnel.total}
                          </span>
                        </div>
                        <p className="text-sm font-black text-text-primary pt-1 truncate">
                          {step.label}
                        </p>
                        <p className="text-[11px] font-medium text-text-muted truncate">
                          {step.sublabel}
                        </p>
                      </div>

                      <div className="w-full space-y-1.5">
                        <div className="flex items-baseline justify-between">
                          <span className="text-2xl font-black text-text-primary leading-none">
                            {step.percent}%
                          </span>
                          <span className="text-[10px] font-bold text-amber-500">
                            {step.missingCount > 0
                              ? step.id === 'STUCK_WORKOUT2'
                                ? `${ retentionFunnel.steps[2].count - step.count >= 0 ? retentionFunnel.steps[2].count - step.count : 0 } con solo 1 entreno`
                                : `${step.missingCount} sin completar`
                              : '100% completado'}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${step.color} transition-all duration-500`}
                            style={{ width: `${Math.min(100, Math.max(0, step.percent))}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                {retentionFunnel.biggestDrop && retentionFunnel.biggestDrop.lost > 0 ? (
                  <div className="flex items-center gap-2 text-text-secondary">
                    <span className="inline-block w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    <span>
                      Mayor fuga detectada entre <strong className="text-text-primary">{retentionFunnel.biggestDrop.from}</strong> y{' '}
                      <strong className="text-text-primary">{retentionFunnel.biggestDrop.to}</strong> ({retentionFunnel.biggestDrop.lost}{' '}
                      {retentionFunnel.biggestDrop.lost === 1 ? 'usuario se quedó' : 'usuarios se quedaron'} en ese paso).
                    </span>
                  </div>
                ) : (
                  <span className="text-text-muted font-medium">
                    Sin fugas destacables en el periodo seleccionado.
                  </span>
                )}

                {funnelStageFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setFunnelStageFilter('ALL')}
                    className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/15 text-amber-500 font-extrabold text-xs hover:bg-amber-500/25 transition-all cursor-pointer shrink-0"
                  >
                    <X size={13} />
                    <span>Quitar filtro de embudo ({filteredAndSortedUsers.length} mostrados)</span>
                  </button>
                )}
              </div>
              </>)}
            </div>

            {/* Permisos de Notificaciones: Voluntarias vs Obligatorias (Plegable) */}
            <div className="mb-4 p-4 sm:p-5 bg-black/5 dark:bg-white/5 rounded-[24px] ring-1 ring-black/5 dark:ring-white/10">
              <div className={`flex items-center justify-between gap-2 flex-nowrap ${showUsersConsents ? 'mb-3.5' : ''}`}>
                <button
                  type="button"
                  onClick={() => setShowUsersConsents(prev => !prev)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <BellRing size={16} className="text-accent shrink-0" />
                  <h3 className="text-sm sm:text-base font-extrabold text-text-primary truncate">
                    Notificaciones ({notificationConsentStats.voluntaryAnyPct}% vol.)
                  </h3>
                  {showUsersConsents ? <ChevronUp size={16} className="text-text-muted shrink-0" /> : <ChevronDown size={16} className="text-text-muted shrink-0" />}
                </button>

                {consentFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setConsentFilter('ALL')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-accent/15 text-accent font-extrabold text-[11px] hover:bg-accent/25 transition-all cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <X size={12} />
                    <span>Ver todos</span>
                  </button>
                )}
              </div>

              {showUsersConsents && (

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setConsentFilter(prev => prev === 'ANY_VOLUNTARY' ? 'ALL' : 'ANY_VOLUNTARY')}
                  className={`text-left p-3.5 rounded-2xl transition-all border cursor-pointer ${
                    consentFilter === 'ANY_VOLUNTARY'
                      ? 'bg-emerald-500/10 border-emerald-500/60 ring-2 ring-inset ring-emerald-500/25 shadow-md'
                      : 'bg-bg-primary/60 border-black/5 dark:border-white/10 hover:border-accent/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-text-muted">Con voluntarias</span>
                    <span className="text-xs font-black text-emerald-500">{notificationConsentStats.voluntaryAnyPct}%</span>
                  </div>
                  <div className="text-2xl font-black text-text-primary">{notificationConsentStats.voluntaryAny}</div>
                  <p className="text-[11px] text-text-secondary mt-1">
                    Tienen Push o Email voluntario activado
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setConsentFilter(prev => prev === 'VOLUNTARY_PUSH' ? 'ALL' : 'VOLUNTARY_PUSH')}
                  className={`text-left p-3.5 rounded-2xl transition-all border cursor-pointer ${
                    consentFilter === 'VOLUNTARY_PUSH'
                      ? 'bg-accent/10 border-accent/60 ring-2 ring-inset ring-accent/25 shadow-md'
                      : 'bg-bg-primary/60 border-black/5 dark:border-white/10 hover:border-accent/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-text-muted flex items-center gap-1">
                      <BellRing size={11} className="text-accent" /> Push voluntarias
                    </span>
                    <span className="text-xs font-black text-accent">{notificationConsentStats.voluntaryPushPct}%</span>
                  </div>
                  <div className="text-2xl font-black text-text-primary">{notificationConsentStats.voluntaryPush}</div>
                  <p className="text-[11px] text-text-secondary mt-1">
                    {notificationConsentStats.voluntaryPushWithDevice} con dispositivo push activo
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setConsentFilter(prev => prev === 'VOLUNTARY_EMAIL' ? 'ALL' : 'VOLUNTARY_EMAIL')}
                  className={`text-left p-3.5 rounded-2xl transition-all border cursor-pointer ${
                    consentFilter === 'VOLUNTARY_EMAIL'
                      ? 'bg-sky-500/10 border-sky-500/60 ring-2 ring-inset ring-sky-500/25 shadow-md'
                      : 'bg-bg-primary/60 border-black/5 dark:border-white/10 hover:border-accent/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-text-muted flex items-center gap-1">
                      <Mail size={11} className="text-sky-500" /> Email voluntarias
                    </span>
                    <span className="text-xs font-black text-sky-500">{notificationConsentStats.voluntaryEmailPct}%</span>
                  </div>
                  <div className="text-2xl font-black text-text-primary">{notificationConsentStats.voluntaryEmail}</div>
                  <p className="text-[11px] text-text-secondary mt-1">
                    {notificationConsentStats.voluntaryTrainingEmail} autorizados en entreno (Retención)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setConsentFilter(prev => prev === 'ONLY_MANDATORY' ? 'ALL' : 'ONLY_MANDATORY')}
                  className={`text-left p-3.5 rounded-2xl transition-all border cursor-pointer ${
                    consentFilter === 'ONLY_MANDATORY'
                      ? 'bg-amber-500/10 border-amber-500/60 ring-2 ring-inset ring-amber-500/25 shadow-md'
                      : 'bg-bg-primary/60 border-black/5 dark:border-white/10 hover:border-accent/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-text-muted flex items-center gap-1">
                      <Lock size={11} className="text-amber-500" /> Solo obligatorias
                    </span>
                    <span className="text-xs font-black text-amber-500">{notificationConsentStats.onlyMandatoryPct}%</span>
                  </div>
                  <div className="text-2xl font-black text-text-primary">{notificationConsentStats.onlyMandatory}</div>
                  <p className="text-[11px] text-text-secondary mt-1">
                    Sin avisos voluntarios Push ni Email
                  </p>
                </button>
              </div>
              )}
            </div>

            {/* Versiones y Canal Beta (Plegable) */}
            <div className="mb-4 p-4 sm:p-5 bg-black/5 dark:bg-white/5 rounded-[24px] ring-1 ring-black/5 dark:ring-white/10">
              <div className={`flex items-center justify-between gap-2 flex-nowrap ${showUsersVersions ? 'mb-3' : ''}`}>
                <button
                  type="button"
                  onClick={() => setShowUsersVersions(prev => !prev)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <Tag size={16} className="text-amber-500 shrink-0" />
                  <h3 className="text-sm sm:text-base font-extrabold text-text-primary truncate">
                    Versiones y Beta ({versionStats.betaCount} beta)
                  </h3>
                  {showUsersVersions ? <ChevronUp size={16} className="text-text-muted shrink-0" /> : <ChevronDown size={16} className="text-text-muted shrink-0" />}
                </button>

                {versionFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setVersionFilter('ALL')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-accent/15 text-accent font-extrabold text-[11px] hover:bg-accent/25 transition-all cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <X size={12} />
                    <span>Todas</span>
                  </button>
                )}
              </div>

              {showUsersVersions && (

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVersionFilter(prev => prev === 'BETA' ? 'ALL' : 'BETA')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all border cursor-pointer ${
                    versionFilter === 'BETA'
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-500 ring-2 ring-inset ring-amber-500/20'
                      : 'bg-bg-primary/60 border-black/5 dark:border-white/10 text-text-primary hover:border-amber-500/40'
                  }`}
                >
                  <span>En Beta</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 text-[10px] font-black">
                    {versionStats.betaCount}
                  </span>
                </button>

                {versionStats.breakdown.map((item) => {
                  const filterKey = `VER:${item.version}`;
                  const active = versionFilter === filterKey;
                  return (
                    <button
                      key={item.version}
                      type="button"
                      onClick={() => setVersionFilter(prev => prev === filterKey ? 'ALL' : filterKey)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        active
                          ? 'bg-accent/15 border-accent/60 text-accent ring-2 ring-inset ring-accent/20'
                          : 'bg-bg-primary/60 border-black/5 dark:border-white/10 text-text-secondary hover:text-text-primary hover:border-accent/40'
                      }`}
                    >
                      <span>{item.isBeta ? `Beta · v${item.version}` : `v${item.version}`}</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[10px] font-black text-text-primary">
                        {item.count}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setVersionFilter(prev => prev === 'UNKNOWN' ? 'ALL' : 'UNKNOWN')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    versionFilter === 'UNKNOWN'
                      ? 'bg-slate-500/20 border-slate-500/50 text-text-primary'
                      : 'bg-bg-primary/60 border-black/5 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-text-primary'
                  }`}
                >
                  <span>Sin versión</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[10px] font-black">
                    {versionStats.unknownCount}
                  </span>
                </button>
              </div>
              )}
            </div>

            {/* Leyenda de Plataformas en una sola línea */}
              <div className="flex flex-nowrap items-center gap-3.5 sm:gap-5 mb-5 px-4 py-3 bg-black/5 dark:bg-white/5 rounded-2xl ring-1 ring-black/5 dark:ring-white/10 overflow-x-auto no-scrollbar">
                <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <Globe size={14} className="text-text-muted" />
                  Origen:
                </span>
                
                <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <div className="w-4 h-4 flex items-center justify-center rounded-full bg-green-500 ring-2 ring-bg-primary text-white">
                    <Smartphone size={9} />
                  </div>
                  <span className="text-xs font-semibold text-text-primary">App Android</span>
                </div>
                
                <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <div className="w-4 h-4 flex items-center justify-center rounded-full bg-purple-500 ring-2 ring-bg-primary text-white">
                    <Smartphone size={9} />
                  </div>
                  <span className="text-xs font-semibold text-text-primary">PWA</span>
                </div>
                
                <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <div className="w-4 h-4 flex items-center justify-center rounded-full bg-slate-700 ring-2 ring-bg-primary text-white">
                    <Globe size={9} />
                  </div>
                  <span className="text-xs font-semibold text-text-primary">Web Móvil</span>
                </div>
                
                <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <div className="w-4 h-4 flex items-center justify-center rounded-full bg-blue-500 ring-2 ring-bg-primary text-white">
                    <Globe size={9} />
                  </div>
                  <span className="text-xs font-semibold text-text-primary">Escritorio</span>
                </div>
              </div>

            {/* Toolbar (Directorio y Filtros) */}
            <div className="flex flex-col gap-4 mb-6 bg-black/5 dark:bg-white/5 p-4 rounded-[28px] ring-1 ring-black/5 dark:ring-white/10 w-full">
              
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
                <h2 className="text-xl font-black text-text-primary pl-2 hidden md:block">
                  Directorio
                </h2>

                <div className="relative flex-1 min-w-[200px] w-full">
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
                  <input
                    type="text"
                    placeholder="Buscar usuario (nombre, email...)"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-11 pr-10 py-3 rounded-[20px] bg-bg-primary border-none ring-1 ring-black/5 dark:ring-white/10 focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all text-sm font-bold text-text-primary placeholder:text-text-muted shadow-sm"
                  />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery('')} 
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors p-1"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between md:justify-end gap-2 w-full md:w-auto">
                  <Button
                    type="button"
                    variant="glass"
                    size="md"
                    onClick={() => fetchUsers(true)}
                    className="app-lg-back-btn shrink-0"
                    title="Refrescar Lista"
                    aria-label="Refrescar Lista"
                  >
                    <RefreshCw size={18} strokeWidth={2.5} className={isLoading ? 'animate-spin text-accent' : ''} />
                  </Button>
                  <Button
                    type="button"
                    variant="filled"
                    size="md"
                    onClick={() => setIsCreatingUser(true)}
                    className="app-lg-accent-cta text-sm"
                  >
                    <Plus size={18} strokeWidth={2.5} />
                    <span className="hidden sm:inline">Nuevo Usuario</span>
                    <span className="sm:hidden">Nuevo</span>
                  </Button>
                </div>
              </div>

              {/* Controles de Filtrado en Grid para mejor ajuste */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7 gap-3 w-full">
                
                {/* Filtro: Rol */}
                <div className="w-full z-40">
                   <CustomSelect
                    value={roleFilter}
                    onChange={setRoleFilter}
                    options={[
                      { value: 'ALL', label: 'Cualquier Rol' },
                      { value: 'TRAINEE', label: 'Usuarios' },
                      { value: 'TRAINER', label: 'Entrenadores' },
                      { value: 'ADMIN', label: 'Admins' }
                    ]}
                    className="w-full text-sm font-bold"
                  />
                </div>

                {/* Filtro: Nivel */}
                <div className="w-full z-30">
                   <CustomSelect
                    value={levelFilter}
                    onChange={setLevelFilter}
                    options={[
                      { value: 'ALL', label: 'Cualquier Nivel' },
                      { value: 'BEGINNER', label: 'Principiante (1-10)' },
                      { value: 'INTERMEDIATE', label: 'Intermedio (11-20)' },
                      { value: 'ADVANCED', label: 'Avanzado (21-30)' },
                      { value: 'ELITE', label: 'Élite (31-40)' },
                      { value: 'LEGEND', label: 'Leyenda (41+)' }
                    ]}
                    className="w-full text-sm font-bold"
                  />
                </div>

                {/* Filtro: Plataforma */}
                <div className="w-full z-20">
                   <CustomSelect
                    value={platformFilter}
                    onChange={setPlatformFilter}
                    options={[
                      { value: 'ALL', label: 'Cualquier Origen' },
                      { value: 'APP', label: 'App Nativa (iOS/Android)' },
                      { value: 'MOBILE_WEB', label: 'Web Móvil' },
                      { value: 'DESKTOP', label: 'Web PC' }
                    ]}
                    className="w-full text-sm font-bold"
                  />
                </div>

                {/* Filtro: Versión / Beta */}
                <div className="w-full z-20">
                   <CustomSelect
                    value={versionFilter}
                    onChange={setVersionFilter}
                    options={[
                      { value: 'ALL', label: 'Cualquier Versión' },
                      { value: 'BETA', label: `En Beta (${versionStats.betaCount})` },
                      { value: 'STABLE', label: 'Solo Estable' },
                      { value: 'UNKNOWN', label: `Sin versión (${versionStats.unknownCount})` },
                      ...versionStats.breakdown.map((item) => ({
                        value: `VER:${item.version}`,
                        label: `v${item.version} (${item.count})`,
                      })),
                    ]}
                    className="w-full text-sm font-bold"
                  />
                </div>

                {/* Filtro: Tema Navidad */}
                <div className="w-full z-20">
                  <CustomSelect
                    value={christmasFilter}
                    onChange={setChristmasFilter}
                    options={[
                      { value: 'ALL', label: 'Navidad: Todos' },
                      { value: 'HAS_CHRISTMAS', label: `Con Navidad (${christmasUsersCount})` },
                      { value: 'CLAIMED', label: `Reclamado (${christmasClaimedCount})` },
                      { value: 'NO_CHRISTMAS', label: `Sin Navidad (${Math.max(0, users.length - christmasUsersCount)})` },
                    ]}
                    className="w-full text-sm font-bold"
                  />
                </div>

                {/* Filtro: Verificación */}
                <div className="w-full z-20">
                  <CustomSelect
                    value={verificationFilter}
                    onChange={setVerificationFilter}
                    options={[
                      { value: 'ALL', label: 'Verificación: Todos' },
                      { value: 'VERIFIED', label: `Verificados (${verificationStats.verified})` },
                      { value: 'UNVERIFIED', label: `No verificados (${verificationStats.unverified})` },
                    ]}
                    className="w-full text-sm font-bold"
                  />
                </div>

                {/* Select: Ordenación */}
                <div className="w-full z-10">
                  <CustomSelect
                    value={sortBy}
                    onChange={setSortBy}
                    options={[
                      { value: 'date', label: 'Recientes' },
                      { value: 'default', label: 'Última Actividad' },
                      { value: 'alpha', label: 'Alfabético' }
                    ]}
                    className="w-full text-sm font-bold"
                  />
                </div>
              </div>
            </div>

            {isLoading ? (
              <div className="flex justify-center items-center py-12"><Spinner size={32} /></div>
            ) : usersError ? (
              <div className="flex flex-col items-center justify-center py-16 text-center animate-[fade-in_0.3s_ease-out] bg-black/5 dark:bg-white/5 rounded-[24px] ring-1 ring-black/5 dark:ring-white/10 mt-4 space-y-3 p-6">
                <div className="w-14 h-14 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center shadow-sm mx-auto">
                  <RefreshCw size={24} />
                </div>
                <h3 className="text-lg font-bold text-text-primary">Error al conectar con la lista de usuarios</h3>
                <p className="text-text-secondary text-xs max-w-sm mx-auto">
                  El servidor no respondió a tiempo o se está reiniciando tras la actualización. Pulsa para reintentar la carga.
                </p>
                <button
                  type="button"
                  onClick={() => fetchUsers(true)}
                  className="px-5 py-2.5 rounded-full text-xs font-bold bg-accent text-accent-contrast shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer"
                >
                  Reintentar carga de usuarios
                </button>
              </div>
            ) : filteredAndSortedUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center animate-[fade-in_0.3s_ease-out] bg-black/5 dark:bg-white/5 rounded-[24px] ring-1 ring-black/5 dark:ring-white/10 mt-4">
                <div className="w-20 h-20 bg-bg-primary rounded-[24px] flex items-center justify-center mb-5 ring-1 ring-black/5 dark:ring-white/10 shadow-sm">
                  <Search size={36} className="text-text-muted opacity-50" strokeWidth={1.5} />
                </div>
                <h3 className="text-xl font-extrabold text-text-primary mb-2">Sin coincidencias</h3>
                <p className="text-text-secondary font-medium text-sm">No se ha encontrado ningún usuario con esos datos.</p>
              </div>
            ) : (
              <>
                {/* Tabla Desktop (lg en adelante) — se monta solo en escritorio para evitar doble renderizado */}
                {isDesktopUsersView && (
                <div className="w-full overflow-x-auto custom-scrollbar bg-black/5 dark:bg-white/5 rounded-[28px] ring-1 ring-black/5 dark:ring-white/10 p-2">
                  <table className="w-full table-auto text-left border-collapse">
                    <thead className="text-slate-600 dark:text-slate-300 text-[10px] uppercase tracking-[0.16em] font-black border-b border-black/5 dark:border-white/10">
                      <tr>
                        <th className="py-3.5 pl-4 pr-2">Usuario</th>
                        <th className="py-3.5 px-2.5">Detalles</th>
                        <th className="py-3.5 px-2.5">Actividad</th>
                        <th className="py-3.5 px-2 text-center whitespace-nowrap">Invit.</th>
                        <th className="py-3.5 pl-2 pr-4 text-right whitespace-nowrap">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedUsers.map(user => (
                        <tr
                          key={user.id}
                          onClick={() => setUserDetailTarget({ user, tab: 'profile' })}
                          className="border-b border-black/5 dark:border-white/5 last:border-b-0 hover:bg-black/5 dark:hover:bg-white/5 transition-colors group cursor-pointer"
                        >
                          
                          {/* 1. Usuario (Avatar + Nombre + Email) */}
                          <td className="py-3.5 pl-4 pr-2 align-middle">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative shrink-0 group/avatar" onClick={(e) => {
                                if (user.role === 'trainer' || user.role === 'entrenador') e.stopPropagation();
                              }}>
                                <UserAvatar
                                  user={user}
                                  size={10}
                                  className={`ring-2 ring-black/5 dark:ring-white/10 shadow-sm ${
                                    (user.role === 'trainer' || user.role === 'entrenador') ? 'cursor-pointer hover:ring-orange-500/50 transition-all' : ''
                                  }`}
                                  onClick={(user.role === 'trainer' || user.role === 'entrenador') ? () => handleStartTrainerPhoto(user) : undefined}
                                />
                                {(user.role === 'trainer' || user.role === 'entrenador') && (
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleStartTrainerPhoto(user); }}
                                    className="absolute -top-1 -left-1 p-1 rounded-full bg-orange-500 text-white shadow-md opacity-0 group-hover/avatar:opacity-100 hover:scale-110 active:scale-95 transition-all"
                                    title="Cambiar foto de perfil del entrenador"
                                  >
                                    <Camera size={10} />
                                  </button>
                                )}
                                <div className="absolute -bottom-1 -right-2 flex items-center gap-0.5">
                                  <LoginMethodBadge user={user} />
                                  <PlatformBadge user={user} />
                                </div>
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="font-extrabold text-[14px] text-text-primary truncate max-w-[140px] xl:max-w-[200px]" title={user.username || user.name}>
                                  {user.username || user.name}
                                </span>
                                <span className="font-medium text-xs text-slate-600 dark:text-slate-300 truncate max-w-[140px] xl:max-w-[200px]" title={user.email}>
                                  {user.email}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* 2. Detalles (Rol + Verificado + Nivel) */}
                          <td className="py-3.5 px-2.5 align-middle">
                            <div className="flex items-center gap-1.5 flex-wrap max-w-[180px] xl:max-w-[230px]">
                              <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md ${user.role === 'admin' ? 'bg-accent text-accent-contrast ring-1 ring-accent/30' : user.role === 'trainer' ? 'bg-orange-500/15 text-orange-600 dark:text-orange-300 ring-1 ring-orange-500/30' : 'bg-black/5 dark:bg-white/10 text-text-primary dark:text-slate-200 ring-1 ring-black/5 dark:ring-white/15'}`}>
                                {user.role}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md bg-black/5 dark:bg-white/10 text-text-primary dark:text-slate-200 ring-1 ring-black/5 dark:ring-white/15">
                                Lvl {user.level || 1}
                              </span>
                              <VersionBadge user={user} />
                              {user.is_verified ? (
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-green-500/15 text-green-600 dark:text-emerald-300 ring-1 ring-green-500/30 shrink-0" title="Verificado">
                                  <Check size={12} strokeWidth={3} />
                                </span>
                              ) : (
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-red/15 text-red dark:text-rose-300 ring-1 ring-red/30 shrink-0" title="No Verificado">
                                  <X size={12} strokeWidth={3} />
                                </span>
                              )}
                            </div>
                          </td>

                          {/* 3. Actividad (Estado + Entrenando + Registro + Tiempo en App + Progreso Embudo) */}
                          <td className="py-3.5 px-2.5 align-middle">
                            <div className="flex flex-col items-start gap-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <StatusIndicator lastSeen={user.lastSeen} />
                                {user.isTrainingNow && (
                                  <span
                                    title={user.activeWorkoutName ? `Entrenando: ${user.activeWorkoutName}` : 'Entrenando ahora'}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-300 ring-1 ring-inset ring-orange-500/30 text-[9px] font-black uppercase tracking-wider"
                                  >
                                    <Dumbbell size={9} className="animate-pulse shrink-0" />
                                    <span>Entrenando</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 whitespace-nowrap text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                <span>Reg: {formatDateSafe(getUserDate(user))}</span>
                                {Number(user.appMinutes || 0) > 0 && (
                                  <span
                                    title="Tiempo acumulado en la app (sesiones activas + entrenamientos guardados)"
                                    className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-600 dark:text-violet-300 font-black"
                                  >
                                    ⏱ {Number(user.appMinutes) >= 60 ? `${Math.floor(user.appMinutes / 60)}h ${user.appMinutes % 60}m` : `${user.appMinutes}m`}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-nowrap items-center gap-1 mt-0.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'profile' }); }}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider hover:ring-1 hover:ring-current transition-all ${
                                    user.goal && (Number(user.height) > 0 || Number(user.age) > 0)
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                  }`}
                                  title="Ver perfil físico"
                                >
                                  Perfil {user.goal && (Number(user.height) > 0 || Number(user.age) > 0) ? '✓' : '—'}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'routines' }); }}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider hover:ring-1 hover:ring-current transition-all ${
                                    Number(user.routineCount || 0) >= 1
                                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                      : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                  }`}
                                  title="Ver rutinas del usuario"
                                >
                                  Rut: {Number(user.routineCount || 0)}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'workouts' }); }}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider hover:ring-1 hover:ring-current transition-all ${
                                    Number(user.workoutCount || 0) >= 1
                                      ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                                      : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                  }`}
                                  title="Ver entrenamientos del usuario"
                                >
                                  Ent: {Number(user.workoutCount || 0)}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'nutrition' }); }}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider hover:ring-1 hover:ring-current transition-all ${
                                    Number(user.nutritionCount || 0) >= 1
                                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                      : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                  }`}
                                  title="Ver nutrición del usuario"
                                >
                                  Nut: {Number(user.nutritionCount || 0)}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'ai' }); }}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider hover:ring-1 hover:ring-current transition-all ${
                                    Number(user.aiCount || 0) >= 1
                                      ? 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300'
                                      : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                  }`}
                                  title="Ver actividad con la IA"
                                >
                                  IA: {Number(user.aiCount || 0)}
                                </button>
                              </div>
                              {(user.hasVoluntaryPush || user.hasVoluntaryEmail || user.onlyMandatoryNotifications || Boolean(user.hasChristmasTheme) || (user.referralCount || 0) >= 1 || user.role === 'admin') && (
                                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                  {user.hasVoluntaryPush && (
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-accent/15 text-accent"
                                      title="Push voluntario activado"
                                    >
                                      Push ✓
                                    </span>
                                  )}
                                  {user.hasVoluntaryEmail && (
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-sky-500/15 text-sky-700 dark:text-sky-300"
                                      title="Email voluntario activado"
                                    >
                                      Email ✓
                                    </span>
                                  )}
                                  {user.onlyMandatoryNotifications && (
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                                      title="Solo notificaciones obligatorias"
                                    >
                                      Solo oblig.
                                    </span>
                                  )}
                                  {(Boolean(user.hasChristmasTheme) || (user.referralCount || 0) >= 1 || user.role === 'admin') && (
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-[#e11d48]/15 text-[#e11d48] dark:text-rose-300"
                                      title={user.hasChristmasBadge ? 'Tema Navidad 2026 reclamado' : 'Tema Navidad 2026 desbloqueado por referido/admin'}
                                    >
                                      {user.hasChristmasBadge ? 'Navidad ✓' : 'Navidad · Auto'}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 4. Invitaciones */}
                          <td className="py-3.5 px-2 align-middle text-center whitespace-nowrap">
                            <div className="flex justify-center items-center gap-1">
                              <span className="text-xs font-black text-text-primary bg-black/5 dark:bg-white/10 w-7 h-7 rounded-full flex items-center justify-center ring-1 ring-black/5 dark:ring-white/15">{user.referralCount || 0}</span>
                              <div className="flex -space-x-1">
                                {(Boolean(user.hasChristmasTheme) || (user.referralCount || 0) >= 1 || user.role === 'admin') && (
                                  <div
                                    className="w-4 h-4 rounded-full bg-[#e11d48] flex items-center justify-center ring-2 ring-bg-primary z-40"
                                    title={user.hasChristmasBadge ? 'Navidad 2026 (conseguido/reclamado)' : 'Navidad 2026 (desbloqueado por referido/admin)'}>
                                    <Snowflake size={9} className="text-white" />
                                  </div>
                                )}
                                {(user.referralCount >= 3 || user.role === 'admin') && (
                                  <div className="w-4 h-4 rounded-full bg-[#a855f7] flex items-center justify-center ring-2 ring-bg-primary z-30" title="Galaxia">
                                    <Sparkles size={9} className="text-white" />
                                  </div>
                                )}
                                {(user.referralCount >= 5 || user.role === 'admin') && (
                                  <div className="w-4 h-4 rounded-full bg-[#f59e0b] flex items-center justify-center ring-2 ring-bg-primary z-20" title="Desierto">
                                    <Sun size={9} className="text-white" />
                                  </div>
                                )}
                                {(user.referralCount >= 7 || user.role === 'admin') && (
                                  <div className="w-4 h-4 rounded-full bg-[#0ea5e9] flex items-center justify-center ring-2 ring-bg-primary z-10" title="Océano">
                                    <Droplets size={9} className="text-white" />
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* 5. Acciones */}
                          <td className="py-3.5 pl-2 pr-4 align-middle text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1 opacity-85 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'profile' }); }}
                                title="Ver ficha completa (perfil, rutinas, nutrición, IA)"
                                className="p-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-200 hover:bg-accent hover:text-accent-contrast transition-all active:scale-95"
                              >
                                <Eye size={14} />
                              </button>
                              {(user.role === 'trainer' || user.role === 'entrenador') && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleStartTrainerPhoto(user); }}
                                  title="Cambiar foto de perfil del entrenador"
                                  className="p-1.5 rounded-lg bg-orange-500/15 text-orange-600 dark:text-orange-300 hover:bg-orange-500 hover:text-white transition-all active:scale-95"
                                >
                                  <Camera size={14} />
                                </button>
                              )}
                              <button onClick={(e) => { e.stopPropagation(); setUserToEdit(user); }} title="Editar usuario" className="p-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-200 hover:bg-accent hover:text-accent-contrast transition-all active:scale-95">
                                <Edit size={14} />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); setUserToDelete(user); }} title="Eliminar usuario" className="p-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-200 hover:text-red hover:bg-red/15 transition-all active:scale-95">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}

                {/* Vista Tarjetas Móvil / Tablet (< lg) — se monta solo en móvil/tablet */}
                {!isDesktopUsersView && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {paginatedUsers.map(user => (
                    <div
                      key={user.id}
                      onClick={() => setUserDetailTarget({ user, tab: 'profile' })}
                      className="bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 rounded-[28px] p-5 text-left shadow-sm cursor-pointer active:scale-[0.99] transition-transform"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1 min-w-0 pr-2 flex items-center gap-4">
                          <div className="relative shrink-0" onClick={(e) => {
                            if (user.role === 'trainer' || user.role === 'entrenador') e.stopPropagation();
                          }}>
                            <UserAvatar
                              user={user}
                              size={14}
                              className={`ring-2 ring-black/5 dark:ring-white/10 shadow-sm ${
                                (user.role === 'trainer' || user.role === 'entrenador') ? 'cursor-pointer active:scale-95 transition-all' : ''
                              }`}
                              onClick={(user.role === 'trainer' || user.role === 'entrenador') ? () => handleStartTrainerPhoto(user) : undefined}
                            />
                            {(user.role === 'trainer' || user.role === 'entrenador') && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleStartTrainerPhoto(user); }}
                                className="absolute -top-1 -left-1 p-1.5 rounded-full bg-orange-500 text-white shadow-md active:scale-95 transition-all"
                                title="Cambiar foto de perfil del entrenador"
                              >
                                <Camera size={11} />
                              </button>
                            )}
                            <div className="absolute -bottom-1 -right-2 flex items-center gap-0.5">
                              <LoginMethodBadge user={user} />
                              <PlatformBadge user={user} />
                            </div>
                          </div>
                          <div className="flex flex-col overflow-hidden">
                            <h3 className="font-extrabold text-lg truncate text-text-primary">{user.username || user.name}</h3>
                            <p className="text-slate-600 dark:text-slate-300 font-medium text-xs truncate mt-0.5">{user.email}</p>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 shrink-0">
                          {(user.role === 'trainer' || user.role === 'entrenador') && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleStartTrainerPhoto(user); }}
                              title="Cambiar foto del entrenador"
                              className="p-2.5 bg-orange-500/15 rounded-xl text-orange-600 dark:text-orange-300 hover:bg-orange-500 hover:text-white transition-all active:scale-95 flex items-center justify-center"
                            >
                              <Camera size={16} />
                            </button>
                          )}
                          <button onClick={(e) => { e.stopPropagation(); setUserToEdit(user); }} className="p-2.5 bg-black/5 dark:bg-white/10 rounded-xl text-slate-600 dark:text-slate-200 hover:bg-accent hover:text-accent-contrast transition-all active:scale-95"><Edit size={16} /></button>
                          <button onClick={(e) => { e.stopPropagation(); setUserToDelete(user); }} className="p-2.5 bg-black/5 dark:bg-white/10 rounded-xl text-slate-600 dark:text-slate-200 hover:text-red hover:bg-red/15 transition-all active:scale-95"><Trash2 size={16} /></button>
                        </div>
                      </div>

                      {/* Información en Grid compacto */}
                      <div className="flex flex-col gap-3 text-xs mt-2 border-t border-black/5 dark:border-white/5 pt-4">
                        
                        <div className="flex items-center justify-between">
                           <div className="flex items-center gap-2 flex-wrap">
                             <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md ${user.role === 'admin' ? 'bg-accent text-accent-contrast ring-1 ring-accent/30' : user.role === 'trainer' ? 'bg-orange-500/15 text-orange-600 dark:text-orange-300 ring-1 ring-orange-500/30' : 'bg-black/5 dark:bg-white/10 text-text-primary dark:text-slate-200 ring-1 ring-black/5 dark:ring-white/15'}`}>
                               {user.role}
                             </span>
                             <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md bg-black/5 dark:bg-white/10 text-text-primary dark:text-slate-200 ring-1 ring-black/5 dark:ring-white/15">
                               Lvl {user.level || 1}
                             </span>
                             <VersionBadge user={user} />
                           </div>
                           <div className="flex items-center gap-1.5">
                             {user.is_verified ? (
                               <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-green-500/15 text-green-600 dark:text-emerald-300 ring-1 ring-green-500/30" title="Verificado">
                                 <Check size={12} strokeWidth={3} />
                               </span>
                             ) : (
                               <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-red/15 text-red dark:text-rose-300 ring-1 ring-red/30" title="No Verificado">
                                 <X size={12} strokeWidth={3} />
                               </span>
                             )}
                           </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {user.hasVoluntaryPush && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-accent/15 text-accent">
                              Push voluntario ✓
                            </span>
                          )}
                          {user.hasVoluntaryEmail && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-sky-500/15 text-sky-700 dark:text-sky-300">
                              Email voluntario ✓
                            </span>
                          )}
                          {user.onlyMandatoryNotifications && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                              Solo obligatorias
                            </span>
                          )}
                          {(Boolean(user.hasChristmasTheme) || (user.referralCount || 0) >= 1 || user.role === 'admin') && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-[#e11d48]/15 text-[#e11d48] dark:text-rose-300">
                              {user.hasChristmasBadge ? 'Navidad ✓' : 'Navidad · Auto'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between border-t border-black/5 dark:border-white/5 pt-3">
                          <div className="flex flex-col gap-1">
                             <div className="flex items-center gap-1.5 whitespace-nowrap">
                               <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Reg: {formatDateSafe(getUserDate(user))}</span>
                                {Number(user.appMinutes || 0) > 0 && (
                                  <span
                                    title="Tiempo acumulado en la app (sesiones activas + entrenamientos guardados)"
                                    className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-600 dark:text-violet-300 text-[9px] font-black"
                                  >
                                    ⏱ {Number(user.appMinutes) >= 60 ? `${Math.floor(user.appMinutes / 60)}h ${user.appMinutes % 60}m` : `${user.appMinutes}m`}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <StatusIndicator lastSeen={user.lastSeen} />
                                {user.isTrainingNow && (
                                  <span
                                    title={user.activeWorkoutName ? `Entrenando: ${user.activeWorkoutName}` : 'Entrenando ahora'}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-300 ring-1 ring-inset ring-orange-500/30 text-[9px] font-black uppercase tracking-wider"
                                  >
                                    <Dumbbell size={9} className="animate-pulse shrink-0" />
                                    <span>Entrenando</span>
                                  </span>
                                )}
                              </div>
                           </div>
                          
                          <div className="flex justify-center items-center gap-1.5 mt-1 sm:mt-0">
                            <span className="text-sm font-black text-text-primary bg-black/5 dark:bg-white/10 w-8 h-8 rounded-full flex items-center justify-center ring-1 ring-black/5 dark:ring-white/15">{user.referralCount || 0}</span>
                            <div className="flex -space-x-1 ml-1">
                              {(Boolean(user.hasChristmasTheme) || (user.referralCount || 0) >= 1 || user.role === 'admin') && (
                                <div
                                  className="w-5 h-5 rounded-full bg-[#e11d48] flex items-center justify-center ring-2 ring-bg-primary z-40"
                                  title={user.hasChristmasBadge ? 'Navidad 2026 (conseguido/reclamado)' : 'Navidad 2026 (desbloqueado por referido/admin)'}>
                                  <Snowflake size={10} className="text-white" />
                                </div>
                              )}
                              {(user.referralCount >= 3 || user.role === 'admin') && (
                                <div className="w-5 h-5 rounded-full bg-[#a855f7] flex items-center justify-center ring-2 ring-bg-primary z-30" title="Galaxia">
                                  <Sparkles size={10} className="text-white" />
                                </div>
                              )}
                              {(user.referralCount >= 5 || user.role === 'admin') && (
                                <div className="w-5 h-5 rounded-full bg-[#f59e0b] flex items-center justify-center ring-2 ring-bg-primary z-20" title="Desierto">
                                  <Sun size={10} className="text-white" />
                                </div>
                              )}
                              {(user.referralCount >= 7 || user.role === 'admin') && (
                                <div className="w-5 h-5 rounded-full bg-[#0ea5e9] flex items-center justify-center ring-2 ring-bg-primary z-10" title="Océano">
                                  <Droplets size={10} className="text-white" />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-5 gap-1 border-t border-black/5 dark:border-white/5 pt-2.5">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'profile' }); }}
                            className={`px-1 py-1 rounded-md text-[10px] font-black uppercase tracking-tight whitespace-nowrap text-center truncate hover:ring-1 hover:ring-current transition-all ${
                              user.goal && (Number(user.height) > 0 || Number(user.age) > 0)
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Perfil {user.goal && (Number(user.height) > 0 || Number(user.age) > 0) ? '✓' : '—'}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'routines' }); }}
                            className={`px-1 py-1 rounded-md text-[10px] font-black uppercase tracking-tight whitespace-nowrap text-center truncate hover:ring-1 hover:ring-current transition-all ${
                              Number(user.routineCount || 0) >= 1
                                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span className="sm:hidden md:inline">Rut {Number(user.routineCount || 0)}</span>
                            <span className="hidden sm:inline md:hidden">Rutinas {Number(user.routineCount || 0)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'workouts' }); }}
                            className={`px-1 py-1 rounded-md text-[10px] font-black uppercase tracking-tight whitespace-nowrap text-center truncate hover:ring-1 hover:ring-current transition-all ${
                              Number(user.workoutCount || 0) >= 1
                                ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                                : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span className="sm:hidden md:inline">Ent {Number(user.workoutCount || 0)}</span>
                            <span className="hidden sm:inline md:hidden">Entrenos {Number(user.workoutCount || 0)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'nutrition' }); }}
                            className={`px-1 py-1 rounded-md text-[10px] font-black uppercase tracking-tight whitespace-nowrap text-center truncate hover:ring-1 hover:ring-current transition-all ${
                              Number(user.nutritionCount || 0) >= 1
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span className="sm:hidden md:inline">Com {Number(user.nutritionCount || 0)}</span>
                            <span className="hidden sm:inline md:hidden">Comidas {Number(user.nutritionCount || 0)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setUserDetailTarget({ user, tab: 'ai' }); }}
                            className={`px-1 py-1 rounded-md text-[10px] font-black uppercase tracking-tight whitespace-nowrap text-center truncate hover:ring-1 hover:ring-current transition-all ${
                              Number(user.aiCount || 0) >= 1
                                ? 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300'
                                : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            IA {Number(user.aiCount || 0)}
                          </button>
                        </div>

                      </div>
                    </div>
                  ))}
                </div>
                )}

                {totalUserPages > 1 && (
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-5">
                    <button
                      type="button"
                      onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                      disabled={safeUsersPage === 1}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-text-primary text-xs font-bold disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
                    >
                      <ChevronLeft size={15} /> Anterior
                    </button>
                    <span className="text-xs font-extrabold text-text-secondary tabular-nums px-2">
                      Página {safeUsersPage} de {totalUserPages} · {filteredAndSortedUsers.length} usuarios
                    </span>
                    <button
                      type="button"
                      onClick={() => setUsersPage((p) => Math.min(totalUserPages, p + 1))}
                      disabled={safeUsersPage === totalUserPages}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-text-primary text-xs font-bold disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
                    >
                      Siguiente <ChevronRight size={15} />
                    </button>
                  </div>
                )}

                {/* Acciones Globales */}
                <div className="mt-12 pt-8 border-t border-glass-border">
                  <h3 className="text-xl font-bold text-text-primary mb-4 flex items-center gap-2">
                    <Sparkles size={20} className="text-accent" />
                    Acciones Globales
                  </h3>
                  <div className="bg-red-500/5 ring-1 ring-red-500/20 rounded-3xl p-5 md:p-6 flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div>
                      <h4 className="font-bold text-red-500 mb-1">Resetear Animaciones de Nivel</h4>
                      <p className="text-sm text-text-secondary">
                        Borra el historial de animaciones vistas de todos los usuarios. La próxima vez que abran la app, verán la animación correspondiente a su nivel actual.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowResetMilestonesConfirm(true)}
                      className="px-6 py-3 bg-red-500 text-white rounded-2xl font-bold hover:scale-105 active:scale-95 transition-all shadow-lg shadow-red-500/20 shrink-0 w-full md:w-auto"
                    >
                      Resetear Animaciones
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        ) : activeTab === 'reports' ? (
          /* --- CONTENIDO PESTAÑA REPORTES --- */
          <>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-left">
              <div>
                <h2 className="hidden text-2xl font-extrabold text-text-primary mb-2 md:block">Reportes de Problemas</h2>
                <p className="text-text-secondary font-medium text-sm">Ciclo completo de seguimiento, historial y respuesta directa al usuario.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setShowReportGuide(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent/10 text-accent hover:bg-accent/20 ring-1 ring-accent/25 text-xs font-bold transition-colors"
                  title="Cómo funciona el sistema de reportes"
                  aria-label="Información sobre reportes"
                >
                  <Info size={15} />
                  <span>Guía</span>
                </button>
                <button
                  type="button"
                  onClick={fetchReports}
                  disabled={isLoading}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5 ring-1 ring-black/10 dark:ring-white/10 text-xs font-bold text-text-secondary hover:text-text-primary transition-colors"
                >
                  <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                  <span>Actualizar</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5 text-left">
              <button
                type="button"
                onClick={() => {
                  setReportStatusFilter('pending');
                  setReportPriorityFilter('all');
                  setReportPage(1);
                }}
                className={`rounded-[20px] p-4 ring-1 transition-all text-left active:scale-[0.99] ${
                  reportStatusFilter === 'pending' && reportPriorityFilter === 'all'
                    ? 'bg-accent/15 ring-accent/40'
                    : 'bg-black/5 dark:bg-white/5 ring-black/5 dark:ring-white/10 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Pendientes</div>
                <div className="text-2xl font-black text-text-primary mt-1">{reportStatusCounts.pending}</div>
                <div className="text-[11px] text-text-muted mt-0.5">{reportStatusCounts.open} sin revisar</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReportStatusFilter('in_progress');
                  setReportPriorityFilter('all');
                  setReportPage(1);
                }}
                className={`rounded-[20px] p-4 ring-1 transition-all text-left active:scale-[0.99] ${
                  reportStatusFilter === 'in_progress'
                    ? 'bg-amber-500/15 ring-amber-500/40'
                    : 'bg-black/5 dark:bg-white/5 ring-black/5 dark:ring-white/10 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">En revisión</div>
                <div className="text-2xl font-black text-amber-500 mt-1">{reportStatusCounts.in_progress}</div>
                <div className="text-[11px] text-text-muted mt-0.5">En seguimiento</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReportStatusFilter('pending');
                  setReportPriorityFilter('urgent');
                  setReportPage(1);
                }}
                className={`rounded-[20px] p-4 ring-1 transition-all text-left active:scale-[0.99] ${
                  reportPriorityFilter === 'urgent'
                    ? 'bg-red-500/15 ring-red-500/40'
                    : 'bg-black/5 dark:bg-white/5 ring-black/5 dark:ring-white/10 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Alta / Crítica</div>
                <div className="text-2xl font-black text-red-500 mt-1">{reportStatusCounts.urgentPending}</div>
                <div className="text-[11px] text-text-muted mt-0.5">Prioridad urgente</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReportStatusFilter('resolved');
                  setReportPriorityFilter('all');
                  setReportPage(1);
                }}
                className={`rounded-[20px] p-4 ring-1 transition-all text-left active:scale-[0.99] ${
                  reportStatusFilter === 'resolved'
                    ? 'bg-emerald-500/15 ring-emerald-500/40'
                    : 'bg-black/5 dark:bg-white/5 ring-black/5 dark:ring-white/10 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Resueltos</div>
                <div className="text-2xl font-black text-emerald-500 mt-1">{reportStatusCounts.resolved}</div>
                <div className="text-[11px] text-text-muted mt-0.5">
                  {reportStatusCounts.all > 0
                    ? `${Math.round((reportStatusCounts.resolved / reportStatusCounts.all) * 100)}% del total`
                    : 'Histórico'}
                </div>
              </button>
            </div>

            <div className="rounded-[22px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 p-3.5 sm:p-4 mb-5 space-y-3 text-left">
              <div className="relative">
                <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={reportSearchQuery}
                  onChange={(e) => {
                    setReportSearchQuery(e.target.value);
                    setReportPage(1);
                  }}
                  placeholder="Buscar por #ID, asunto, @usuario, email, vista (/ruta) o versión..."
                  className="w-full rounded-xl bg-bg-primary/60 ring-1 ring-black/10 dark:ring-white/10 pl-10 pr-9 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent"
                />
                {reportSearchQuery && (
                  <button
                    type="button"
                    onClick={() => { setReportSearchQuery(''); setReportPage(1); }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-text-muted hover:text-text-primary"
                    title="Limpiar búsqueda"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <CustomSelect
                  value={reportCategoryFilter}
                  onChange={(val) => { setReportCategoryFilter(val); setReportPage(1); }}
                  options={[
                    { value: 'all', label: 'Todas las categorías' },
                    { value: 'bug', label: 'Bug técnico' },
                    { value: 'ui', label: 'Interfaz / Diseño' },
                    { value: 'account', label: 'Cuenta / Acceso' },
                    { value: 'content', label: 'Datos / Rutinas' },
                    { value: 'performance', label: 'Rendimiento' },
                    { value: 'feature', label: 'Sugerencia / Mejora' },
                    { value: 'other', label: 'Otros' },
                  ]}
                />
                <CustomSelect
                  value={reportPriorityFilter}
                  onChange={(val) => { setReportPriorityFilter(val); setReportPage(1); }}
                  options={[
                    { value: 'all', label: 'Cualquier prioridad' },
                    { value: 'urgent', label: 'Urgentes (Alta + Crítica)' },
                    { value: 'critical', label: 'Crítica' },
                    { value: 'high', label: 'Alta' },
                    { value: 'medium', label: 'Media' },
                    { value: 'low', label: 'Baja' },
                  ]}
                />
                <CustomSelect
                  value={reportPlatformFilter}
                  onChange={(val) => { setReportPlatformFilter(val); setReportPage(1); }}
                  options={[
                    { value: 'all', label: 'Todas las plataformas' },
                    { value: 'web', label: 'Web / PWA' },
                    { value: 'android', label: 'Android' },
                    { value: 'ios', label: 'iOS' },
                  ]}
                />
                <CustomSelect
                  value={reportSortBy}
                  onChange={(val) => { setReportSortBy(val); setReportPage(1); }}
                  options={[
                    { value: 'newest', label: 'Más recientes' },
                    { value: 'priority_desc', label: 'Mayor prioridad primero' },
                    { value: 'oldest', label: 'Más antiguos' },
                  ]}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs font-semibold text-text-muted">
                  Mostrando <strong className="text-text-primary">{filteredReports.length}</strong> de {reports.length} reportes
                </span>
                {hasActiveReportFilters && (
                  <button
                    type="button"
                    onClick={resetReportFilters}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-accent hover:underline"
                  >
                    <X size={13} />
                    Limpiar filtros
                  </button>
                )}
              </div>
            </div>

            <div className="mb-6">
              <GlassSegmentedTabs
                preset="filters"
                id="admin-report-status-tabs"
                scrollable
                size="sm"
                ariaLabel="Filtrar reportes por estado"
                value={reportStatusFilter}
                onChange={(next) => {
                  setReportStatusFilter(next);
                  setReportPage(1);
                  try { localStorage.setItem('admin_report_status_filter', next); } catch {}
                }}
                items={REPORT_STATUS_FILTERS.map((filterItem) => ({
                  value: filterItem.id,
                  label: `${filterItem.label} (${reportStatusCounts[filterItem.id] ?? 0})`,
                }))}
              />
            </div>

            {isLoading ? (
              <div className="flex justify-center items-center py-12"><Spinner size={32} /></div>
            ) : filteredReports.length === 0 ? (
              <div className="text-center py-16 text-text-muted bg-black/5 dark:bg-white/5 rounded-[24px] ring-1 ring-black/5 dark:ring-white/10">
                <CheckSquare size={48} className="mx-auto mb-4 opacity-50" strokeWidth={1.5} />
                <p className="font-bold text-lg">Sin reportes en esta vista</p>
                <p className="text-sm font-medium mt-1">No hay registros con el filtro seleccionado.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                <div className="space-y-5 text-left">
                  {currentReports.map((report) => {
                    const statusKey = report.status || 'open';
                    const statusMeta = REPORT_STATUS_META[statusKey] || REPORT_STATUS_META.open;
                    const prioKey = getReportPriority(report);
                    const prioMeta = REPORT_PRIORITY_META[prioKey] || REPORT_PRIORITY_META.medium;
                    return (
                    <div key={report.id} className="bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 rounded-[24px] p-5 md:p-6 hover:shadow-md transition-all animate-[fade-in_0.3s_ease-out]">
                      <div className="flex flex-col md:flex-row gap-5 justify-between items-start">
                        <div className="w-full flex-1 space-y-4 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-3 py-1 bg-accent text-accent-contrast ring-1 ring-accent/30 text-[10px] font-black rounded-md uppercase tracking-widest">
                              {REPORT_CATEGORY_LABELS[report.category] || report.category}
                            </span>
                            <span className={`px-2.5 py-1 ring-1 text-[10px] font-black rounded-md uppercase tracking-wider ${statusMeta.badgeClass}`}>
                              {statusMeta.label}
                            </span>
                            <span className={`px-2.5 py-1 ring-1 text-[10px] font-black rounded-md uppercase tracking-wider ${prioMeta.badgeClass}`}>
                              Prioridad {prioMeta.label}
                            </span>
                            <span className="text-xs font-mono font-medium text-text-muted">#{report.id} · {formatDateSafe(report.created_at)}</span>
                            <span className="text-xs text-text-primary font-bold bg-black/5 dark:bg-white/5 px-2 py-1 rounded-md">@{report.username || 'Anónimo'}</span>
                          </div>
                          <h3 className="text-xl font-extrabold text-text-primary leading-tight">{report.subject}</h3>

                          <p className="text-text-secondary whitespace-pre-wrap text-sm leading-relaxed font-medium bg-bg-primary/50 p-4 rounded-[16px] ring-1 ring-black/5 dark:ring-white/10">
                            {report.description}
                          </p>

                          {report.adminNote && (
                            <div className="rounded-[16px] bg-emerald-500/10 ring-1 ring-emerald-500/25 p-4 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                                <span className="inline-flex items-center gap-1.5">
                                  <MessageSquare size={12} />
                                  Respuesta del equipo
                                </span>
                                {(report.resolverUsername || report.resolvedAt) && (
                                  <span className="font-mono normal-case opacity-80">
                                    {report.resolverUsername ? `@${report.resolverUsername}` : ''}
                                    {report.resolvedAt ? ` · ${formatDateSafe(report.resolvedAt)}` : ''}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-text-primary whitespace-pre-wrap font-medium">
                                {report.adminNote}
                              </p>
                            </div>
                          )}

                          {report.images && report.images.length > 0 && (
                            <>
                              <div className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mt-5 mb-3">
                                Imágenes adjuntadas
                              </div>
                              <div className="flex flex-wrap gap-3">
                                {report.images.map((img, idx) => (
                                  <ProtectedReportThumbnail
                                    key={`${report.id}-${idx}-${img}`}
                                    imagePath={img}
                                    token={token}
                                    onOpen={(blobUrl) => setSelectedImageForLightbox(blobUrl)}
                                  />
                                ))}
                              </div>
                            </>
                          )}

                          <ReportTelemetryBlock report={report} onNotify={addToast} />
                        </div>

                        <div className="flex flex-wrap flex-row md:flex-col gap-2 shrink-0 mt-2 md:mt-0 w-full md:w-auto">
                          <Button
                            type="button"
                            variant="filled"
                            size="md"
                            onClick={() => setReportToManage(report)}
                            className="app-lg-accent-cta flex-1 md:flex-initial justify-center gap-2 font-bold text-sm"
                          >
                            <CheckSquare size={17} strokeWidth={2.5} />
                            <span>{['open', 'in_progress'].includes(statusKey) ? 'Gestionar' : 'Editar estado'}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="glass"
                            size="md"
                            onClick={() => setReportToDelete(report)}
                            className="app-lg-news-pill justify-center gap-1.5 text-red-500 font-bold text-xs"
                            title="Eliminar definitivamente"
                          >
                            <Trash2 size={15} />
                            <span>Eliminar</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                  })}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 mt-6 pt-6 border-t border-black/5 dark:border-white/10">
                    <button
                      onClick={() => setReportPage(p => Math.max(1, p - 1))}
                      disabled={reportPage === 1}
                      className="p-3 rounded-[16px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 text-text-primary disabled:opacity-30 hover:bg-accent hover:text-accent-contrast hover:ring-accent transition-all active:scale-95 shadow-sm"
                    >
                      <ChevronLeft size={20} strokeWidth={2.5} />
                    </button>
                    <span className="text-sm font-bold text-text-secondary uppercase tracking-widest">
                      Página <span className="text-accent">{reportPage}</span> de {totalPages}
                    </span>
                    <button
                      onClick={() => setReportPage(p => Math.min(totalPages, p + 1))}
                      disabled={reportPage === totalPages}
                      className="p-3 rounded-[16px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 text-text-primary disabled:opacity-30 hover:bg-accent hover:text-accent-contrast hover:ring-accent transition-all active:scale-95 shadow-sm"
                    >
                      <ChevronRight size={20} strokeWidth={2.5} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <AdminTabErrorBoundary activeTab={activeTab}>
            <React.Suspense fallback={<div className="flex justify-center p-8"><Spinner size={32} /></div>}>
            {activeTab === 'trainers' ? (
              <AdminTrainersPanel />
            ) : activeTab === 'server' ? (
              <AdminServerResources onFreeMemorySuccess={fetchSystemStats} isMobile={isMobile} onBack={() => isMobile ? closeSection() : setActiveTab('users')} />
            ) : activeTab === 'retention' ? (
              <AdminRetentionRescue />
            ) : activeTab === 'exercises' ? (
              <AdminExercises />
            ) : activeTab === 'ratings' ? (
              <AdminRatings />
            ) : activeTab === 'notifications' ? (
              <AdminNotifications />
            ) : activeTab === 'emails' ? (
              <AdminEmails />
            ) : activeTab === 'inbox' ? (
              <AdminInbox />
            ) : activeTab === 'notificationTests' ? (
              <AdminNotificationTests onOpenSettings={() => navigate('settings', { highlight: 'notifications', returnView: 'adminPanel', returnParams: { section: 'notificationTests' } })} />
            ) : activeTab === 'uploads' ? (
              <AdminUploads />
            ) : activeTab === 'news' ? (
              <AdminNewsManager />
            ) : activeTab === 'security' ? (
              <SecurityDashboard hideMobileTitle onBack={() => isMobile ? closeSection() : setActiveTab('users')} />
            ) : null}
            </React.Suspense>
          </AdminTabErrorBoundary>
        )}
      </GlassCard>}

      {/* Lightbox y Modales */}
      {selectedImageForLightbox && (
        <div
          className="fixed inset-0 z-[150] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-[fade-in_0.2s_ease-out]"
          onClick={() => setSelectedImageForLightbox(null)}
        >
          <LiquidGlassCloseButton
            tone="dark"
            className="absolute top-6 right-6"
            onClick={() => setSelectedImageForLightbox(null)}
          />
          <img
            src={selectedImageForLightbox}
            alt="Reporte ampliado"
            className="max-w-full max-h-[90vh] object-contain rounded-[24px] shadow-2xl animate-[scale-in_0.3s_ease-out]"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {userDetailTarget && (
        <AdminUserDetailModal
          user={userDetailTarget.user}
          initialTab={userDetailTarget.tab}
          onClose={() => setUserDetailTarget(null)}
          onEditUser={(u) => {
            setUserDetailTarget(null);
            setUserToEdit(u);
          }}
        />
      )}

      {userToEdit && (
        <UserEditModal
          user={userToEdit}
          onSave={handleSaveUser}
          onCancel={() => setUserToEdit(null)}
          isLoading={isUpdating}
          onEditPhoto={handleStartTrainerPhoto}
          onRemovePhoto={handleRemoveTrainerPhoto}
        />
      )}

      {/* Input de archivo oculto para gestionar foto de perfil de entrenadores */}
      <input
        type="file"
        ref={trainerFileInputRef}
        onChange={handleTrainerFileSelected}
        accept="image/*"
        className="hidden"
      />

      {/* Modal de recorte de imagen solo para entrenadores */}
      {isCroppingTrainer && cropImageSrc && (
        <ImageCropModal
          imageSrc={cropImageSrc}
          title={`Foto de perfil: ${trainerPhotoTarget?.username || trainerPhotoTarget?.name || 'Entrenador'}`}
          isSaving={isUploadingTrainerPhoto}
          onCancel={() => {
            setIsCroppingTrainer(false);
            if (cropImageSrc && cropImageSrc.startsWith('blob:')) {
              URL.revokeObjectURL(cropImageSrc);
            }
            setCropImageSrc(null);
            setTrainerPhotoTarget(null);
          }}
          onComplete={handleTrainerCropComplete}
        />
      )}

      {userToDelete && (
        <ConfirmationModal
          message={`¿Seguro que quieres eliminar a ${userToDelete.username || userToDelete.name}? Esta acción no se puede deshacer.`}
          onConfirm={confirmDeleteUser}
          onCancel={() => setUserToDelete(null)}
          isLoading={isUpdating}
          confirmText="Eliminar"
        />
      )}

      {showReportGuide && (
        <ReportGuideModal open={showReportGuide} onClose={() => setShowReportGuide(false)} />
      )}

      {reportToManage && (
        <ReportManageModal
          key={reportToManage.id}
          report={reportToManage}
          isSaving={isUpdating}
          onSave={handleUpdateReportStatus}
          onCancel={() => setReportToManage(null)}
        />
      )}

      {reportToDelete && (
        <ConfirmationModal
          message="¿Eliminar este reporte y sus capturas de forma permanente? Si solo quieres cerrarlo, usa 'Gestionar' y cámbialo a Resuelto o Descartado."
          onConfirm={handlePermanentDeleteReport}
          onCancel={() => setReportToDelete(null)}
          isLoading={isUpdating}
          confirmText="Eliminar definitivamente"
          confirmColor="bg-red-600 hover:bg-red-700"
        />
      )}

      {showResetMilestonesConfirm && (
        <ConfirmationModal
          message="¿Estás seguro de resetear las animaciones para TODOS los usuarios? Esta acción borrará el registro y hará que la animación vuelva a salir la próxima vez que entren."
          onConfirm={async () => {
            setIsUpdating(true);
            try {
              await apiClient('/admin/reset-milestones', { method: 'POST' });
              addToast('Animaciones reseteadas correctamente', 'success');
              setShowResetMilestonesConfirm(false);
            } catch (err) {
              addToast('Error al resetear', 'error');
            } finally {
              setIsUpdating(false);
            }
          }}
          onCancel={() => setShowResetMilestonesConfirm(false)}
          isLoading={isUpdating}
          confirmText="Resetear Todas"
          confirmColor="bg-red-600 hover:bg-red-700"
        />
      )}

      {isCreatingUser && (
        <UserCreateModal
          onSave={handleCreateUser}
          onCancel={() => setIsCreatingUser(false)}
          isLoading={isUpdating}
        />
      )}
    </div>
  );
};

export default AdminPanel;









