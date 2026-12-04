import { useEffect, useState } from 'react';
import { Image, Linking, Modal, Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, AlertTriangle, Check, CheckSquare, ChevronDown, ChevronUp, Clock, Copy, Cpu, Database, FileCheck, FileWarning, HardDrive, Info, Layers, Radio, RefreshCw, Star, Trash2, Users, X, Zap } from 'lucide-react-native';
import apiClient, { BACKEND_BASE_URL } from '@/services/apiClient';
import { adminWrite } from '@/services/adminService';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import { useToastStore } from '@/store/toastStore';
import useAppStore from '@/store/useAppStore';
import { buildReportDebugDump, detectReportPlatformBucket, parseReportTelemetry } from '@/utils/reportTelemetry';
import { AdminButton, AdminCard, AdminChoices, AdminEditor, AdminInput, AdminLoad, AdminMetrics, AdminRecords, AdminText, AdminToggle, adminDate, adminSearch, confirmAdmin, styles, useAdminAction } from './AdminUI';
import { AdminBadge, AdminIconButton, AdminMeter, AdminSegments, AdminSelect, AdminTiles } from './AdminControls';

const loadReports = () => apiClient('/admin/reports');
const loadRatings = () => apiClient('/admin/ratings');
const loadUploads = () => apiClient('/admin/upload-logs');
const loadServer = () => apiClient('/admin/server-resources');

type ReportStatus = 'open' | 'in_progress' | 'resolved' | 'dismissed';
type ReportPriority = 'low' | 'medium' | 'high' | 'critical';
type ReportFilter = 'pending' | ReportStatus | 'all';
type ReportPriorityFilter = 'all' | 'urgent' | ReportPriority;
type ReportPlatformFilter = 'all' | 'web' | 'android' | 'ios';
type ReportSort = 'newest' | 'priority_desc' | 'oldest';
type Report = {
  id: number;
  subject: string;
  description: string;
  category?: string;
  status?: string;
  priority?: string;
  adminNote?: string;
  resolvedAt?: string | null;
  resolverUsername?: string;
  username: string;
  email?: string;
  created_at: string;
  deviceInfo?: string | Record<string, unknown>;
  images?: string[];
};

const REPORT_STATUS_META: Record<ReportStatus, { label: string; tone: 'danger' | 'warning' | 'positive' | 'neutral' }> = {
  open: { label: 'Pendiente', tone: 'danger' },
  in_progress: { label: 'En revisión', tone: 'warning' },
  resolved: { label: 'Resuelto', tone: 'positive' },
  dismissed: { label: 'Descartado', tone: 'neutral' },
};

const REPORT_PRIORITY_META: Record<ReportPriority, { label: string; rank: number; tone: 'danger' | 'warning' | 'blue' | 'neutral' }> = {
  critical: { label: 'Crítica', rank: 4, tone: 'danger' },
  high: { label: 'Alta', rank: 3, tone: 'warning' },
  medium: { label: 'Media', rank: 2, tone: 'blue' },
  low: { label: 'Baja', rank: 1, tone: 'neutral' },
};

const REPORT_PRIORITY_OPTIONS = [
  ['low', 'Baja'],
  ['medium', 'Media'],
  ['high', 'Alta'],
  ['critical', 'Crítica'],
] as const;

const getReportPriority = (report: Report): ReportPriority => {
  if (report.priority && report.priority in REPORT_PRIORITY_META) {
    return report.priority as ReportPriority;
  }
  const cat = String(report.category || '').toLowerCase().trim();
  if (['bug', 'account', 'performance'].includes(cat)) return 'high';
  if (['feature', 'suggestion', 'other'].includes(cat)) return 'low';
  return 'medium';
};

const REPORT_STATUS_OPTIONS = [
  ['open', 'Pendiente'],
  ['in_progress', 'En revisión'],
  ['resolved', 'Resuelto'],
  ['dismissed', 'Descartado'],
] as const;

const REPORT_GUIDE_ITEMS = [
  {
    title: '1. KPIs clicables y búsqueda unificada',
    points: [
      'Pulsa Pendientes, En revisión, Alta / Crítica o Resueltos arriba para filtrar al instante.',
      'El buscador filtra por #ID, asunto, descripción, @usuario, email, nota del equipo, ruta, versión o sistema.',
      'Combina filtros de Estado, Categoría, Prioridad (incluyendo Urgentes), Plataforma (Web/Android/iOS) y Orden.',
    ],
  },
  {
    title: '2. Ciclo de vida por estados (con historial)',
    points: [
      'Pendiente (open): reporte nuevo sin atender; suma al aviso del panel.',
      'En revisión (in_progress): lo estás investigando; sigue contando como pendiente.',
      'Resuelto y Descartado: salen de pendientes pero conservan su historial y capturas.',
    ],
  },
  {
    title: '3. Prioridad y respuesta al usuario',
    points: [
      'Se asigna prioridad inicial automática según categoría; puedes ajustarla o subirla a Crítica desde Gestionar.',
      'En Gestionar puedes usar respuestas rápidas o escribir tu mensaje y notificar al usuario por email, aviso interno y push.',
    ],
  },
  {
    title: '4. Telemetría, Copiar debug y borrado',
    points: [
      'Cada tarjeta muestra versión, plataforma, ruta, pantalla, modo, tema y último error si existe.',
      'Usa "Ver detalle técnico" para el User-Agent completo o "Copiar debug" para copiar la ficha técnica.',
      'Pulsa "Eliminar" solo para borrar definitivamente el reporte y sus capturas.',
    ],
  },
] as const;

const REPORT_QUICK_REPLIES = [
  { label: 'Ya corregido', text: 'Ya está corregido en la última versión.' },
  { label: 'En revisión', text: 'Lo estamos revisando con el equipo.' },
  { label: 'Pedir detalles', text: '¿Podrías enviarnos más detalles o captura?' },
  { label: 'Duplicado', text: 'Incidencia duplicada, ya resuelta.' },
] as const;

const isPendingReport = (r: Report) => !r.status || r.status === 'open' || r.status === 'in_progress';
type Rating = { id: number; User?: { id?: number; username?: string; name?: string; profile_image_url?: string | null; role?: string }; rating: number; comment?: string; createdAt: string };
type Upload = { id: number; file_name: string; file_type?: string; status: string; createdAt: string; uploader_id?: number; cloudinary_url?: string; error_message?: string };

const NODE_HEAP_LIMIT_MB = 512;
const reportCategories: Record<string, string> = {
  bug: 'Error / Bug',
  ui: 'Interfaz / Diseño',
  account: 'Cuenta',
  content: 'Datos / Rutinas',
  feature: 'Sugerencia / Mejora',
  suggestion: 'Sugerencia',
  performance: 'Rendimiento',
  other: 'Otro',
};
const mediaUri = (path: string) => /^https?:\/\//i.test(path) ? path : BACKEND_BASE_URL + (path.startsWith('/') ? path : '/' + path);
const protectedReportSource = (rawPath: string, token?: string | null) => {
  const filename = String(rawPath || '').split('/').pop()?.split('?')[0] || '';
  return {
    uri: `${BACKEND_BASE_URL}/api/admin/reports/image/${encodeURIComponent(filename)}`,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  };
};

function ReportCard({
  report,
  busy,
  token,
  onPreview,
  onManage,
  onDelete,
}: {
  report: Report;
  busy: boolean;
  token?: string | null;
  onPreview: (source: { uri: string; headers?: Record<string, string> }) => void;
  onManage: () => void;
  onDelete: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const telemetry = parseReportTelemetry(report.deviceInfo);
  const statusKey = (report.status && report.status in REPORT_STATUS_META ? report.status : 'open') as ReportStatus;
  const statusMeta = REPORT_STATUS_META[statusKey];
  const prioKey = getReportPriority(report);
  const prioMeta = REPORT_PRIORITY_META[prioKey];

  const handleCopyDebug = async () => {
    try {
      const dump = buildReportDebugDump(report, reportCategories);
      await Clipboard.setStringAsync(dump);
      setCopied(true);
      useToastStore.getState().showToast('Ficha técnica copiada al portapapeles', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      useToastStore.getState().showToast('No se pudo copiar al portapapeles', 'error');
    }
  };

  return (
    <AdminCard title={report.subject}>
      <View style={styles.actions}>
        <AdminBadge tone="accent">{reportCategories[report.category ?? ''] ?? report.category ?? 'Reporte'}</AdminBadge>
        <AdminBadge tone={statusMeta.tone}>{statusMeta.label}</AdminBadge>
        <AdminBadge tone={prioMeta.tone}>{`Prioridad ${prioMeta.label}`}</AdminBadge>
        <AdminText secondary>{`#${report.id} · ${adminDate(report.created_at)}`}</AdminText>
      </View>
      <AdminText secondary>@{report.username || 'Anónimo'}</AdminText>
      {!!report.email && <AdminText secondary>{report.email}</AdminText>}
      <AdminText>{report.description}</AdminText>

      {!!report.adminNote && (
        <View style={{ gap: 4, paddingTop: 4 }}>
          <AdminBadge tone="positive">
            {`Respuesta del equipo${report.resolverUsername ? ` (@${report.resolverUsername})` : ''}`}
          </AdminBadge>
          <AdminText>{report.adminNote}</AdminText>
          {!!report.resolvedAt && <AdminText secondary>{`Actualizado: ${adminDate(report.resolvedAt)}`}</AdminText>}
        </View>
      )}

      <View style={{ gap: 8, paddingTop: 4 }}>
        <AdminText strong secondary>Telemetría y diagnóstico</AdminText>
        {telemetry && telemetry.chips.length > 0 ? (
          <View style={styles.actions}>
            {telemetry.chips.map(chip => (
              <AdminBadge
                key={chip.key}
                tone={
                  chip.tone === 'accent'
                    ? 'accent'
                    : chip.tone === 'warning'
                    ? 'warning'
                    : chip.kind === 'route'
                    ? 'blue'
                    : 'neutral'
                }
              >
                {chip.label}
              </AdminBadge>
            ))}
          </View>
        ) : (
          <AdminText secondary>Sin datos de dispositivo adjuntos en este reporte.</AdminText>
        )}

        {!!telemetry?.lastError && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <AlertTriangle size={14} color="#f59e0b" />
            <AdminBadge tone="warning">
              {`Error: ${telemetry.lastError.message}${telemetry.lastError.source ? ` (${telemetry.lastError.source})` : ''}`}
            </AdminBadge>
          </View>
        )}

        {!!telemetry?.userAgent && (
          <View style={{ gap: 6 }}>
            <AdminButton
              label={showRaw ? 'Ocultar detalle técnico' : 'Ver detalle técnico'}
              icon={showRaw ? ChevronUp : ChevronDown}
              onPress={() => setShowRaw(prev => !prev)}
            />
            {showRaw && (
              <AdminText secondary>
                {telemetry.capturedAt ? `Captura: ${telemetry.capturedAt}\n` : ''}
                {`UA: ${telemetry.userAgent}`}
              </AdminText>
            )}
          </View>
        )}
      </View>

      {!!report.images?.length && <View style={styles.actions}>{report.images.map((path, index) => {
        const source = protectedReportSource(path, token);
        return (
          <View key={index} style={{ gap: 6 }}>
            <Pressable onPress={() => onPreview(source)}>
              <Image source={source} accessibilityLabel={`Captura ${index + 1}`} style={{ width: 100, height: 100, borderRadius: 12 }} resizeMode="cover" />
            </Pressable>
            <AdminButton label="Ver captura" onPress={() => onPreview(source)} />
          </View>
        );
      })}</View>}

      <View style={styles.actions}>
        <AdminButton
          label={copied ? 'Copiado' : 'Copiar debug'}
          icon={copied ? Check : Copy}
          onPress={() => void handleCopyDebug()}
        />
        <AdminButton
          label={isPendingReport(report) ? 'Gestionar' : 'Editar estado'}
          icon={CheckSquare}
          variant="primary"
          disabled={busy}
          onPress={onManage}
        />
        <AdminButton
          label="Eliminar"
          icon={Trash2}
          variant="danger"
          disabled={busy}
          onPress={onDelete}
        />
      </View>
    </AdminCard>
  );
}

function ReportManageSheet({
  report,
  busy,
  onClose,
  onSave,
}: {
  report: Report;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: { status: ReportStatus; priority: ReportPriority; adminNote: string; notifyUser: boolean }) => void;
}) {
  const initialStatus: ReportStatus = isPendingReport(report)
    ? 'resolved'
    : ((report.status && report.status in REPORT_STATUS_META ? report.status : 'resolved') as ReportStatus);
  const [status, setStatus] = useState<ReportStatus>(initialStatus);
  const [priority, setPriority] = useState<ReportPriority>(() => getReportPriority(report));
  const [adminNote, setAdminNote] = useState(report.adminNote || '');
  const [notifyUser, setNotifyUser] = useState(true);
  const willNotify = status !== 'open';

  return (
    <AdminEditor title={`Gestionar reporte #${report.id}`} onClose={onClose} busy={busy} showCloseButton>
      <AdminText strong>{report.subject}</AdminText>
      <AdminText secondary>@{report.username || 'Anónimo'}{report.email ? ` · ${report.email}` : ''}</AdminText>

      <AdminText strong>Nuevo estado</AdminText>
      <AdminChoices options={REPORT_STATUS_OPTIONS} value={status} onChange={setStatus} />

      <AdminText strong>Prioridad</AdminText>
      <AdminChoices options={REPORT_PRIORITY_OPTIONS} value={priority} onChange={setPriority} />

      <AdminText strong>Respuestas rápidas</AdminText>
      <View style={styles.actions}>
        {REPORT_QUICK_REPLIES.map(item => (
          <AdminButton key={item.label} label={item.label} onPress={() => setAdminNote(item.text)} />
        ))}
      </View>

      <AdminInput
        label="Respuesta al usuario (opcional)"
        value={adminNote}
        onChangeText={setAdminNote}
        multiline
        placeholder="Ej: Corregido en la última actualización."
      />

      {willNotify && (
        <AdminToggle
          label="Notificar al usuario por email y aviso en la app"
          value={notifyUser}
          onChange={setNotifyUser}
        />
      )}

      <View style={styles.actions}>
        <AdminButton label="Cancelar" disabled={busy} onPress={onClose} />
        <AdminButton
          label={busy ? 'Guardando...' : 'Guardar cambio'}
          variant="primary"
          disabled={busy}
          onPress={() => onSave({ status, priority, adminNote, notifyUser: willNotify && notifyUser })}
        />
      </View>
    </AdminEditor>
  );
}

export function AdminReports() {
  const { busy, run } = useAdminAction();
  const insets = useSafeAreaInsets();
  const token = useAppStore((state: { token?: string | null }) => state.token);
  const setAdminReportsCount = useAppStore((state: any) => state.setAdminReportsCount);
  const [previewSource, setPreviewSource] = useState<{ uri: string; headers?: Record<string, string> } | null>(null);
  const [statusFilter, setStatusFilter] = useState<ReportFilter>('pending');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<ReportPriorityFilter>('all');
  const [platformFilter, setPlatformFilter] = useState<ReportPlatformFilter>('all');
  const [sortBy, setSortBy] = useState<ReportSort>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [managingReport, setManagingReport] = useState<Report | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const hasActiveFilters = Boolean(
    searchQuery.trim()
    || categoryFilter !== 'all'
    || priorityFilter !== 'all'
    || platformFilter !== 'all'
    || sortBy !== 'newest'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setPriorityFilter('all');
    setPlatformFilter('all');
    setSortBy('newest');
  };

  return <AdminLoad<Report[]> realtimeEvent="admin-reports-updated" load={async () => {
    const res = await loadReports();
    if (Array.isArray(res)) setAdminReportsCount?.(res.filter(isPendingReport).length);
    return res;
  }}>{(reports, reload) => {
    const counts = {
      pending: reports.filter(isPendingReport).length,
      open: reports.filter(r => !r.status || r.status === 'open').length,
      in_progress: reports.filter(r => r.status === 'in_progress').length,
      urgentPending: reports.filter(r => isPendingReport(r) && ['high', 'critical'].includes(getReportPriority(r))).length,
      resolved: reports.filter(r => r.status === 'resolved').length,
      dismissed: reports.filter(r => r.status === 'dismissed').length,
      all: reports.length,
    };

    const visibleReports = reports
      .filter(r => {
        if (statusFilter === 'pending') {
          if (!isPendingReport(r)) return false;
        } else if (statusFilter !== 'all' && (r.status || 'open') !== statusFilter) {
          return false;
        }

        if (categoryFilter !== 'all' && (r.category || 'other') !== categoryFilter) {
          return false;
        }

        const prio = getReportPriority(r);
        if (priorityFilter === 'urgent') {
          if (prio !== 'high' && prio !== 'critical') return false;
        } else if (priorityFilter !== 'all' && prio !== priorityFilter) {
          return false;
        }

        if (platformFilter !== 'all' && detectReportPlatformBucket(r.deviceInfo) !== platformFilter) {
          return false;
        }

        if (searchQuery.trim()) {
          const telemetry = parseReportTelemetry(r.deviceInfo);
          return adminSearch(
            searchQuery,
            `#${r.id}`,
            r.subject,
            r.description,
            r.username,
            r.email,
            r.adminNote,
            telemetry?.routeLabel,
            telemetry?.appVersion,
            telemetry?.runtimeLabel,
            telemetry?.osLabel,
          );
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority_desc') {
          const rankDiff = REPORT_PRIORITY_META[getReportPriority(b)].rank - REPORT_PRIORITY_META[getReportPriority(a)].rank;
          if (rankDiff !== 0) return rankDiff;
        }
        const tA = new Date(a.created_at).getTime() || 0;
        const tB = new Date(b.created_at).getTime() || 0;
        return sortBy === 'oldest' ? tA - tB : tB - tA;
      });

    const resolvedPct = counts.all > 0 ? Math.round((counts.resolved / counts.all) * 100) : 0;

    return <>
      <AdminTiles tiles={[
        {
          label: 'Pendientes',
          value: counts.pending,
          icon: AlertTriangle,
          color: '#ef4444',
          detail: `${counts.open} sin revisar`,
          onPress: () => { setStatusFilter('pending'); setPriorityFilter('all'); },
        },
        {
          label: 'En revisión',
          value: counts.in_progress,
          icon: Clock,
          color: '#f59e0b',
          detail: 'En seguimiento',
          onPress: () => { setStatusFilter('in_progress'); setPriorityFilter('all'); },
        },
        {
          label: 'Alta / Crítica',
          value: counts.urgentPending,
          icon: Zap,
          color: '#dc2626',
          detail: 'Prioridad urgente',
          onPress: () => { setStatusFilter('pending'); setPriorityFilter('urgent'); },
        },
        {
          label: 'Resueltos',
          value: counts.resolved,
          icon: CheckSquare,
          color: '#22c55e',
          detail: counts.all > 0 ? `${resolvedPct}% del total` : 'Histórico',
          onPress: () => { setStatusFilter('resolved'); setPriorityFilter('all'); },
        },
      ]} />

      <AdminCard>
        <View style={styles.toggle}>
          <AdminBadge tone={counts.pending > 0 ? 'danger' : 'positive'} style={{ alignSelf: 'center' }}>
            {`${visibleReports.length} de ${reports.length} reportes`}
          </AdminBadge>
          <View style={styles.actions}>
            {hasActiveFilters && <AdminButton label="Limpiar" icon={X} onPress={resetFilters} />}
            <AdminIconButton icon={Info} label="Guía del sistema de reportes" onPress={() => setShowGuide(true)} />
            <AdminIconButton icon={RefreshCw} label="Actualizar reportes" onPress={reload} />
          </View>
        </View>
        <AdminInput
          search
          label="Buscar #ID, asunto, @usuario, ruta o versión..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <AdminSegments
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            ['pending', `Pendientes (${counts.pending})`],
            ['open', `Abiertos (${counts.open})`],
            ['in_progress', `En revisión (${counts.in_progress})`],
            ['resolved', `Resueltos (${counts.resolved})`],
            ['dismissed', `Descartados (${counts.dismissed})`],
            ['all', `Todos (${counts.all})`],
          ]}
        />
        <View style={styles.recordGrid}>
          <View style={styles.recordCell}>
            <AdminSelect
              label="Categoría"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                ['all', 'Todas'],
                ['bug', 'Bug técnico'],
                ['ui', 'Interfaz'],
                ['account', 'Cuenta'],
                ['content', 'Datos / Rutinas'],
                ['performance', 'Rendimiento'],
                ['feature', 'Mejora'],
                ['other', 'Otro'],
              ]}
            />
          </View>
          <View style={styles.recordCell}>
            <AdminSelect
              label="Prioridad"
              value={priorityFilter}
              onChange={setPriorityFilter}
              options={[
                ['all', 'Todas'],
                ['urgent', 'Urgentes (Alta+Crítica)'],
                ['critical', 'Crítica'],
                ['high', 'Alta'],
                ['medium', 'Media'],
                ['low', 'Baja'],
              ]}
            />
          </View>
          <View style={styles.recordCell}>
            <AdminSelect
              label="Plataforma"
              value={platformFilter}
              onChange={setPlatformFilter}
              options={[
                ['all', 'Todas'],
                ['web', 'Web / PWA'],
                ['android', 'Android'],
                ['ios', 'iOS'],
              ]}
            />
          </View>
          <View style={styles.recordCell}>
            <AdminSelect
              label="Orden"
              value={sortBy}
              onChange={setSortBy}
              options={[
                ['newest', 'Más recientes'],
                ['priority_desc', 'Mayor prioridad'],
                ['oldest', 'Más antiguos'],
              ]}
            />
          </View>
        </View>
      </AdminCard>
      <AdminRecords
        items={visibleReports}
        keyFor={report => String(report.id)}
        emptyLabel="No hay reportes en este filtro."
        render={report => (
          <ReportCard
            report={report}
            busy={busy}
            token={token}
            onPreview={setPreviewSource}
            onManage={() => setManagingReport(report)}
            onDelete={() => confirmAdmin(
              'Eliminar reporte',
              'Se borrará definitivamente este reporte y sus capturas. Si solo quieres cerrarlo, usa Gestionar.',
              () => void run(
                () => adminWrite(`/admin/reports/${report.id}`, 'DELETE'),
                'Reporte eliminado permanentemente.',
                () => {
                  const nextPending = reports.filter(r => r.id !== report.id && isPendingReport(r)).length;
                  setAdminReportsCount?.(nextPending);
                  reload();
                }
              ),
              'Eliminar'
            )}
          />
        )}
      />
      {showGuide && (
        <AdminEditor title="Guía del panel de reportes" onClose={() => setShowGuide(false)} showCloseButton>
          {REPORT_GUIDE_ITEMS.map(section => (
            <AdminCard key={section.title} title={section.title}>
              {section.points.map(point => (
                <AdminText key={point} secondary>{`• ${point}`}</AdminText>
              ))}
            </AdminCard>
          ))}
          <AdminButton label="Entendido" variant="primary" onPress={() => setShowGuide(false)} />
        </AdminEditor>
      )}
      {!!managingReport && (
        <ReportManageSheet
          report={managingReport}
          busy={busy}
          onClose={() => setManagingReport(null)}
          onSave={({ status, priority, adminNote, notifyUser }) => void run(
            () => adminWrite(`/admin/reports/${managingReport.id}`, 'PATCH', { status, priority, adminNote, notifyUser }),
            `Reporte #${managingReport.id} actualizado.`,
            (res: any) => {
              if (typeof res?.pendingCount === 'number') setAdminReportsCount?.(res.pendingCount);
              setManagingReport(null);
              reload();
            }
          )}
        />
      )}
    <Modal visible={!!previewSource} transparent animationType="fade" onRequestClose={() => setPreviewSource(null)}>
      <Pressable
        onPress={() => setPreviewSource(null)}
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}
      >
        <Pressable
          onPress={() => setPreviewSource(null)}
          style={{ position: 'absolute', top: insets.top + 14, right: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}
        >
          <X color="#fff" size={22} />
        </Pressable>
        {!!previewSource && (
          <Image
            source={previewSource}
            style={{ width: '100%', height: '82%' }}
            resizeMode="contain"
          />
        )}
      </Pressable>
    </Modal>
  </>;
  }}</AdminLoad>;
}

export function AdminRatings() {
  const [score, setScore] = useState<number>(0);
  return <AdminLoad<Rating[]> realtimeEvent="admin-ratings-updated" load={loadRatings}>{(ratings, reload) => {
    const total = ratings.length;
    const avg = total ? (ratings.reduce((sum, row) => sum + Number(row.rating), 0) / total).toFixed(1) : '—';
    return <>
      <AdminTiles tiles={[
        { label: 'Valoraciones', value: total, icon: Users },
        { label: 'Puntuación media', value: avg === '—' ? '—' : `${avg} / 5`, icon: Star, color: '#f59e0b' },
      ]} />
      <AdminCard title="¿Cómo funciona el sistema de valoraciones?">
        <AdminText secondary>• Se dispara automáticamente cada lunes desde las 10:00 AM al abrir la app.</AdminText>
        <AdminText secondary>• En App Nativa muestra la reseña oficial de Google Play (In-App Review); en Web/PWA abre el modal 1–5★.</AdminText>
        <AdminText secondary>• Si el usuario valora, no vuelve a aparecer; si descarta, espera 7 días.</AdminText>
      </AdminCard>
      <AdminCard title="Distribución por estrellas">
        <View style={{ gap: 8 }}>
          {[5, 4, 3, 2, 1].map(star => {
            const count = ratings.filter(row => Number(row.rating) === star).length;
            const pct = total ? Math.round((count / total) * 100) : 0;
            return (
              <View key={star} style={{ gap: 3 }}>
                <View style={styles.toggle}>
                  <AdminText strong>{`${star} ★`}</AdminText>
                  <AdminText secondary>{`${count} (${pct}%)`}</AdminText>
                </View>
                <AdminMeter label={`${star} estrellas`} value={pct} color="#f59e0b" />
              </View>
            );
          })}
        </View>
      </AdminCard>
      <AdminCard>
        <View style={styles.toggle}><AdminText strong>Opiniones de la app</AdminText><AdminIconButton icon={RefreshCw} label="Actualizar valoraciones" onPress={reload} /></View>
        <AdminSegments options={[[0, 'Todas'], ...[5, 4, 3, 2, 1].map(value => [value, `${value} ★`] as const)]} value={score} onChange={setScore} />
      </AdminCard>
      <AdminRecords key={score} items={ratings.filter(row => !score || Number(row.rating) === score)} keyFor={row => String(row.id)} render={row => (
        <AdminCard>
          <View style={styles.toggle}>
            <View style={[styles.actions, { flex: 1 }]}>
              <SocialUserAvatar user={row.User || { username: 'Usuario' }} size={36} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AdminText strong numberOfLines={1}>@{row.User?.username || row.User?.name || 'Usuario'}</AdminText>
                <AdminText secondary>{adminDate(row.createdAt)}</AdminText>
              </View>
            </View>
            <AdminBadge tone="warning">{'★'.repeat(Math.max(0, Math.min(5, Number(row.rating) || 0)))} · {row.rating}/5</AdminBadge>
          </View>
          {!!row.comment && <AdminText>{row.comment}</AdminText>}
        </AdminCard>
      )} />
    </>;
  }}</AdminLoad>;
}

export function AdminUploads() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const { run } = useAdminAction();
  return <AdminLoad<Upload[]> realtimeEvent="admin-uploads-updated" load={loadUploads}>{(uploads, reload) => <>
    <AdminTiles tiles={[
      { label: 'Subidas correctas', value: uploads.filter(row => row.status === 'success').length, icon: FileCheck, color: '#22c55e' },
      { label: 'Errores', value: uploads.filter(row => row.status === 'error').length, icon: FileWarning, color: '#ef4444' },
    ]} />
    <AdminCard>
      <View style={styles.toggle}><AdminText strong>Historial de subidas</AdminText><AdminIconButton icon={RefreshCw} label="Actualizar subidas" onPress={reload} /></View>
      <AdminInput search label="Buscar archivo" value={search} onChangeText={setSearch} />
      <AdminSegments options={[[ 'all', 'Todas'], ['success', 'Correctas'], ['error', 'Errores']]} value={status} onChange={setStatus} />
    </AdminCard>
    <AdminRecords key={status + search} items={uploads.filter(row => (status === 'all' || row.status === status) && adminSearch(search, row.file_name, row.file_type, row.uploader_id))} keyFor={row => String(row.id)} render={row => (
      <AdminCard title={row.file_name || 'Archivo'}>
        <View style={styles.actions}><AdminBadge tone={row.status === 'success' ? 'positive' : 'danger'}>{row.status === 'success' ? 'Correcta' : 'Error'}</AdminBadge><AdminText secondary>{row.file_type || 'Sin tipo'} · {adminDate(row.createdAt)}</AdminText></View>
        {row.uploader_id != null && <AdminText secondary>Usuario #{row.uploader_id}</AdminText>}
        {!!row.error_message && <AdminText>{row.error_message}</AdminText>}
        {!!row.cloudinary_url && <AdminButton label="Abrir archivo" onPress={() => void run(() => Linking.openURL(mediaUri(row.cloudinary_url!)))} />}
      </AdminCard>
    )} />
  </>}</AdminLoad>;
}

type ServerData = {
  timestamp: number;
  server: {
    hostname: string; platform: string; arch?: string; release: string; uptimeSeconds: number; loadAvg: number[];
    cpu: { model: string; cores: number; usagePercent: number };
    ram: { totalMB: number; usedMB: number; freeMB?: number; usagePercent: number };
    swap: { totalMB: number; usedMB: number; usagePercent: number };
    disk: { totalGB: string; usedGB: string; freeGB?: string; usagePercent: number };
  };
  process: { pid: number; uptimeSeconds: number; nodeVersion: string; heapUsedMB: number; heapTotalMB: number; rssMB: number; gcAvailable: boolean };
  database: { dialect: string; status: string; latencyMs: number; name: string };
};
const duration = (seconds: number) => `${Math.floor(seconds / 86400)} d ${Math.floor(seconds / 3600) % 24} h ${Math.floor(seconds / 60) % 60} min`;

const METRIC_EXPLANATIONS = {
  vpsUptime: {
    title: 'Tiempo Activo del Servidor (Uptime VPS)',
    summary: 'Tiempo total ininterrumpido que lleva encendido el servidor en Clouding.io.',
    detail: 'Indica la estabilidad global de la máquina Ubuntu y su hardware sin reinicios forzados.',
  },
  appUptime: {
    title: 'Tiempo Activo de la App (Node.js)',
    summary: 'Tiempo transcurrido desde el último arranque o reinicio del proceso Node.js.',
    detail: 'Al publicar o reiniciar con PM2, este contador vuelve a cero en ~0,1s sin reiniciar el VPS.',
  },
  mysqlLatency: {
    title: 'Latencia de Base de Datos (Ping MySQL)',
    summary: 'Milisegundos que tarda MySQL 8 en responder una consulta en localhost.',
    detail: 'Al estar MySQL en el mismo disco NVMe por loopback 127.0.0.1, la latencia habitual es 0–2 ms.',
  },
  loadAverage: {
    title: 'Carga del Sistema (Load Average)',
    summary: 'Promedio de procesos compitiendo por CPU en 1, 5 y 15 minutos.',
    detail: 'Con 2 vCores, valores por debajo de 2.00 indican que el procesador atiende sin colas.',
  },
  cpu: {
    title: 'Uso del Procesador (CPU)',
    summary: 'Porcentaje instantáneo de uso de los 2 vCores dedicados.',
    detail: 'Incluye compresión Zstd, peticiones Express y consultas SQL en tiempo real.',
  },
  ramVps: {
    title: 'Memoria RAM y Swap del Servidor',
    summary: 'Uso de los 4 GB de RAM dedicada + 2 GB de memoria Swap.',
    detail: 'Aquí conviven Ubuntu, Caddy, MySQL 8 y Node.js. Mantener 1–2 GB libres es óptimo.',
  },
  nodeMemory: {
    title: 'Memoria App Node.js (Límite 512 MB)',
    summary: 'Memoria V8 usada frente al límite real configurado (--max-old-space-size=512).',
    detail: 'V8 reserva memoria bajo demanda (heapTotal); el % se calcula siempre sobre 512 MB.',
  },
  disk: {
    title: 'Almacenamiento NVMe SSD',
    summary: 'Espacio ocupado y libre en disco NVMe para sistema, BD e imágenes.',
    detail: 'Conviene vigilar el espacio libre para futuras copias de seguridad y caché.',
  },
} as const;
type MetricInfoKey = keyof typeof METRIC_EXPLANATIONS;

export function AdminServer() {
  const { busy, run } = useAdminAction();
  const [auto, setAuto] = useState(() => {
    try { return localStorage.getItem('admin_server_autorefresh') !== 'false'; } catch { return true; }
  });
  const [refreshMs, setRefreshMs] = useState(() => {
    try {
      const val = parseInt(localStorage.getItem('admin_server_refresh_ms') || '5000', 10);
      return [5000, 10000, 30000, 60000].includes(val) ? val : 5000;
    } catch {
      return 5000;
    }
  });
  const [infoKey, setInfoKey] = useState<MetricInfoKey | null>(null);
  const activeInfo = infoKey ? METRIC_EXPLANATIONS[infoKey] : null;

  useEffect(() => {
    try {
      localStorage.setItem('admin_server_autorefresh', String(auto));
      localStorage.setItem('admin_server_refresh_ms', String(refreshMs));
    } catch {}
  }, [auto, refreshMs]);

  return <AdminLoad<ServerData> load={loadServer} refreshMs={auto ? refreshMs : undefined}>{({ server, process, database, timestamp }, reload) => <>
    <AdminCard title="Recursos del servidor">
      <View style={styles.actions}>
        <AdminBadge tone="positive">{server.hostname}</AdminBadge>
        <AdminBadge tone="accent">VPS Dedicado</AdminBadge>
      </View>
      <AdminText secondary>{server.platform} {server.arch ? `(${server.arch}) ` : ''}{server.release} · {adminDate(new Date(timestamp).toISOString())}</AdminText>
      <View style={styles.actions}>
        <AdminButton icon={Radio} label={auto ? `Auto (${Math.round(refreshMs / 1000)} s) activo` : `Auto (${Math.round(refreshMs / 1000)} s)`} variant={auto ? 'primary' : 'plain'} onPress={() => setAuto(value => !value)} />
        <AdminButton icon={Clock} label={`Intervalo: ${Math.round(refreshMs / 1000)}s`} onPress={() => {
          const opts = [5000, 10000, 30000, 60000];
          setRefreshMs(opts[(opts.indexOf(refreshMs) + 1) % opts.length]);
        }} />
        <AdminButton icon={RefreshCw} label="Refrescar" onPress={reload} />
      </View>
    </AdminCard>
    <AdminTiles tiles={[
      { label: 'Tiempo activo del servidor', value: duration(server.uptimeSeconds), icon: Clock, detail: 'Uptime del VPS' },
      { label: 'Tiempo activo de la app', value: duration(process.uptimeSeconds), icon: Zap, detail: `Node.js · PID ${process.pid}`, color: '#f59e0b' },
      { label: 'Latencia MySQL', value: database.latencyMs >= 0 ? `${database.latencyMs} ms` : '—', icon: Database, detail: `BD ${database.name}`, color: '#22c55e' },
      { label: 'Carga sistema (1/5/15m)', value: server.loadAvg[0] ?? '—', icon: Activity, detail: server.loadAvg.slice(0, 3).map(v => Number(v).toFixed(2)).join(' · '), color: '#0ea5e9' },
    ]} />
    <AdminCard title="Explicación rápida de métricas (?)">
      <View style={styles.actions}>
        {([
          ['vpsUptime', 'Uptime VPS'],
          ['appUptime', 'Uptime App'],
          ['mysqlLatency', 'Ping MySQL'],
          ['loadAverage', 'Load Avg'],
          ['cpu', 'CPU'],
          ['ramVps', 'RAM VPS'],
          ['nodeMemory', 'Node 512MB'],
          ['disk', 'Disco NVMe'],
        ] as const).map(([key, label]) => (
          <AdminButton key={key} icon={Info} label={label} onPress={() => setInfoKey(key)} />
        ))}
      </View>
    </AdminCard>
    <ResourceCard icon={Cpu} title="Procesador (CPU)" percent={server.cpu.usagePercent} detail={`${server.cpu.model} · ${server.cpu.cores} núcleos`} onInfo={() => setInfoKey('cpu')} />
    <ResourceCard icon={Layers} title="Memoria RAM del servidor" percent={server.ram.usagePercent} detail={`Usada ${server.ram.usedMB} / ${server.ram.totalMB} MB · Libre ${server.ram.freeMB ?? Math.max(0, server.ram.totalMB - server.ram.usedMB)} MB`} onInfo={() => setInfoKey('ramVps')}>
      <AdminText secondary>{`Swap: ${server.swap.usedMB} / ${server.swap.totalMB} MB (${server.swap.usagePercent}%)`}</AdminText>
    </ResourceCard>
    <AdminCard title="App Node.js (Límite 512 MB)">
      {(() => {
        const heapUsed = process.heapUsedMB || 0;
        const heapFree = Math.max(0, NODE_HEAP_LIMIT_MB - heapUsed);
        const heapPct = Math.min(100, Math.round((heapUsed / NODE_HEAP_LIMIT_MB) * 100));
        return <>
          <AdminMetrics entries={[['Versión', process.nodeVersion], ['PID', process.pid], ['Memoria RSS', `${process.rssMB} MB`], ['Heap usado', `${heapUsed} / ${NODE_HEAP_LIMIT_MB} MB (${heapFree} MB libres · V8 ${process.heapTotalMB} MB)`], ['Tiempo activo', duration(process.uptimeSeconds)]]} />
          <AdminMeter label="Heap de Node.js utilizado" value={heapPct} color={heapPct >= 85 ? '#f59e0b' : undefined} />
        </>;
      })()}
      <View style={styles.actions}>
        <AdminButton label="Liberar memoria" disabled={busy || !process.gcAvailable} onPress={() => confirmAdmin('Liberar memoria', 'Se ejecutará el recolector de memoria del servidor.', () => void run(() => adminWrite('/admin/free-memory', 'POST'), 'Memoria procesada.', reload))} />
        <AdminButton icon={Info} label="Info memoria" onPress={() => setInfoKey('nodeMemory')} />
      </View>
    </AdminCard>
    <ResourceCard icon={HardDrive} title="Almacenamiento NVMe SSD" percent={server.disk.usagePercent} detail={`Ocupado ${server.disk.usedGB} GB / ${server.disk.totalGB} GB${server.disk.freeGB ? ` · Libre ${server.disk.freeGB} GB` : ''}`} onInfo={() => setInfoKey('disk')} />
    <AdminCard title="Salud de Servicios e Infraestructura">
      <AdminMetrics entries={[
        ['MySQL 8.0', `${database.status} (${database.latencyMs >= 0 ? `${database.latencyMs} ms` : '—'})`],
        ['Base de datos', `${database.name} (${database.dialect})`],
        ['Caddy Web Server', 'SSL Let’s Encrypt · HTTP/3 · Zstd'],
        ['PM2 Process', 'profitness-api (Online) · logrotate'],
        ['Fail2ban + Honeypot', '3 Jails (SSH, Scanner, Recidive)'],
      ]} />
    </AdminCard>
    {!!activeInfo && (
      <AdminEditor title={activeInfo.title} onClose={() => setInfoKey(null)} showCloseButton>
        <AdminText strong>{activeInfo.summary}</AdminText>
        <AdminText secondary>{activeInfo.detail}</AdminText>
        <AdminButton label="Cerrar" variant="primary" onPress={() => setInfoKey(null)} />
      </AdminEditor>
    )}
  </>}</AdminLoad>;
}

function ResourceCard({ icon: Icon, title, percent, detail, onInfo, children }: { icon: typeof Cpu; title: string; percent: number; detail: string; onInfo?: () => void; children?: React.ReactNode }) {
  return <AdminCard>
    <View style={styles.toggle}>
      <View style={styles.actions}><Icon size={18} color="#0ea5e9" /><AdminText strong>{title}</AdminText></View>
      <View style={styles.actions}>
        {!!onInfo && <AdminIconButton icon={Info} label={`Información sobre ${title}`} onPress={onInfo} />}
        <AdminBadge tone={percent >= 85 ? 'warning' : 'accent'}>{percent}%</AdminBadge>
      </View>
    </View>
    <AdminMeter label={title} value={percent} color={percent >= 85 ? '#f59e0b' : undefined} />
    <AdminText secondary>{detail}</AdminText>
    {children}
  </AdminCard>;
}
