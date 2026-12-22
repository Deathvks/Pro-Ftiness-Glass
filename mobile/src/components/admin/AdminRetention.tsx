/* mobile/src/components/admin/AdminRetention.tsx */
import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  Clock,
  Flame,
  Mail,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react-native';
import apiClient from '@/services/apiClient';
import { adminWrite } from '@/services/adminService';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import { useAppColors } from '@/hooks/useAppColors';
import { AdminBadge, AdminMeter, AdminSegments, AdminSelect, AdminTiles } from './AdminControls';
import { AdminRetentionCohorts } from './AdminRetentionCohorts';
import {
  AdminButton,
  AdminCard,
  AdminInput,
  AdminLoad,
  AdminMetrics,
  AdminRecords,
  AdminText,
  adminDate,
  adminSearch,
  confirmAdmin,
  styles as adminStyles,
  useAdminAction,
} from './AdminUI';

type RetentionSegment = 'has_workout_pr' | 'routine_ready' | 'nutrition_only' | 'no_setup' | string;

type RetentionUser = {
  id: number;
  username?: string;
  name?: string;
  email?: string;
  avatar_url?: string | null;
  timezone?: string;
  accountAgeDays?: number;
  isEarlyCohort?: boolean;
  lastActivityAt?: string;
  inactiveHours: number;
  hoursRemaining?: number;
  progressPercent?: number;
  estimatedAutoSendAt?: string;
  segment?: RetentionSegment;
  contextLabel?: string;
  previewTitle?: string;
  previewMessage?: string;
  alreadyRescuedInCurrentCycle?: boolean;
  lastRescueSentAt?: string | null;
  emailWillSend?: boolean;
  emailSkipReason?: string;
  hasPushSubscription?: boolean;
  pushSubCount?: number;
};

type RetentionLog = {
  id: number;
  user_id: number;
  username?: string;
  user?: {
    id?: number;
    username?: string;
    name?: string;
    email?: string;
    avatar_url?: string | null;
  };
  sent_at: string;
  trigger_type?: string;
  inactive_hours?: number;
  segment?: RetentionSegment;
  context_label?: string;
  overall_status: string;
  email_status: string;
  email_error?: string | null;
  push_status: string;
  push_error?: string | null;
  in_app_status?: string;
  recovered: boolean;
  latestUserActivityAt?: string | null;
  title?: string;
  message?: string;
};

type RecoveryChannel = {
  key: string;
  label: string;
  category: string;
  platforms?: string[];
  scheduleLabel: string;
  windowLabel: string;
  sentCount: number;
  uniqueUsers: number;
  recoveredUsers: number;
  recoveryRate: number;
  detailText?: string;
};

type RetentionData = {
  summary: {
    totalInactive72h: number;
    pendingToRescueCount: number;
    emailEligibleInactiveCount?: number;
    emailIneligibleInactiveCount?: number;
    pendingEmailSendCount?: number;
    pendingEmailSkipCount?: number;
    earlyCohortPendingCount: number;
    upcomingCount: number;
    upcomingEmailSendCount?: number;
    emailAuthorizedTotal?: number;
    totalSentCount: number;
    successSentCount?: number;
    errorSentCount?: number;
    emailSentCount?: number;
    emailSkippedCount?: number;
    emailErrorCount?: number;
    recoveredCount: number;
    channelsSummary?: {
      totalChannels: number;
      totalTouches30d: number;
      activeChannelsCount: number;
      totalRecoveredAcrossChannels: number;
    };
  };
  recoveryChannels?: RecoveryChannel[];
  eligibleInactiveUsers: RetentionUser[];
  upcomingUsers: RetentionUser[];
  historyLogs: RetentionLog[];
};

type SendResponse = {
  processedCount?: number;
  emailSentCount?: number;
  emailSkippedCount?: number;
  emailErrorCount?: number;
};

const loadRetention = () => apiClient('/admin/retention-rescue') as Promise<RetentionData>;

const SEGMENT_META: Record<
  string,
  { label: string; tone: 'violet' | 'warning' | 'positive' | 'blue' }
> = {
  has_workout_pr: {
    label: 'Con 1+ entreno (Marca base)',
    tone: 'violet',
  },
  routine_ready: {
    label: 'Rutina lista sin entrenar',
    tone: 'warning',
  },
  nutrition_only: {
    label: 'Solo nutrición registrada',
    tone: 'positive',
  },
  no_setup: {
    label: 'Sin rutina ni entreno',
    tone: 'blue',
  },
};

const channelCategoryOptions = [
  ['all', 'Todos'],
  ['automated', 'Crons'],
  ['messaging', 'Bot Asesoría'],
  ['mobile_local', 'Local Móvil'],
  ['in_app', 'Día 2 / Sem. 2'],
] as const;

const formatInactiveDuration = (hours?: number) => {
  const h = Math.max(0, Math.round(Number(hours) || 0));
  if (h < 24) return `${h}h sin actividad`;
  const days = Math.floor(h / 24);
  const remHours = h % 24;
  if (days < 30) {
    return remHours > 0 ? `${days}d ${remHours}h (${h}h)` : `${days} días (${h}h)`;
  }
  const months = Math.floor(days / 30);
  const remDays = days % 30;
  return remDays > 0 ? `${months}m ${remDays}d (${days} días)` : `${months} meses (${days} días)`;
};

const formatEmailOutcome = (res?: SendResponse) => {
  const sent = Number(res?.emailSentCount) || 0;
  const skipped = Number(res?.emailSkippedCount) || 0;
  const errors = Number(res?.emailErrorCount) || 0;
  return `${sent} ${sent === 1 ? 'correo enviado' : 'correos enviados'}, ${skipped} ${
    skipped === 1 ? 'omitido' : 'omitidos'
  } por permiso${errors ? ` y ${errors} ${errors === 1 ? 'error' : 'errores'}` : ''}`;
};

const formatChannelStatus = (label: string, status?: string) => {
  if (status === 'success') return { text: `${label}: Correcto`, tone: 'positive' as const };
  if (status === 'no_subscription') return { text: `${label}: Sin Push activo`, tone: 'neutral' as const };
  if (status === 'skipped') return { text: `${label}: Omitido`, tone: 'neutral' as const };
  return { text: `${label}: Error`, tone: 'danger' as const };
};

const formatPlatformLabel = (plat: string) =>
  plat === 'web' ? 'Web' : plat === 'capacitor' ? 'Capacitor' : 'Nativa';

const formatEstimatedAt = (iso?: string | null, timeZone?: string) => {
  if (!iso) return 'próxima ventana';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'próxima ventana';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: timeZone || 'Europe/Madrid',
    }).format(dt);
  } catch {
    return adminDate(iso);
  }
};

const readStoredOption = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
  try {
    const val = localStorage.getItem(key) as T | null;
    return val && allowed.includes(val) ? val : fallback;
  } catch {
    return fallback;
  }
};

export function AdminRetention() {
  const colors = useAppColors();
  const [tab, setTab] = useState<'inactive' | 'history' | 'upcoming' | 'channels'>(() =>
    readStoredOption('pfg_admin_retention_tab', ['inactive', 'history', 'upcoming', 'channels'] as const, 'inactive')
  );
  const [cohortFilter, setCohortFilter] = useState<'pending' | 'all' | 'early_14d' | 'veteran' | 'sent'>(() =>
    readStoredOption('pfg_admin_retention_cohort', ['pending', 'all', 'early_14d', 'veteran', 'sent'] as const, 'pending')
  );
  const [historyFilter, setHistoryFilter] = useState<'all' | 'success' | 'error' | 'recovered'>(() =>
    readStoredOption('pfg_admin_retention_history', ['all', 'success', 'error', 'recovered'] as const, 'all')
  );
  const [channelFilter, setChannelFilter] = useState<'all' | 'automated' | 'messaging' | 'mobile_local' | 'in_app'>(() =>
    readStoredOption('pfg_admin_retention_channel', ['all', 'automated', 'messaging', 'mobile_local', 'in_app'] as const, 'all')
  );
  useEffect(() => {
    try {
      localStorage.setItem('pfg_admin_retention_tab', tab);
      localStorage.setItem('pfg_admin_retention_cohort', cohortFilter);
      localStorage.setItem('pfg_admin_retention_history', historyFilter);
      localStorage.setItem('pfg_admin_retention_channel', channelFilter);
    } catch {}
  }, [tab, cohortFilter, historyFilter, channelFilter]);
  const [search, setSearch] = useState('');
  const { busy, run } = useAdminAction();

  return (
    <AdminLoad<RetentionData> realtimeEvent={['admin-retention-updated', 'admin-users-updated']} load={loadRetention}>
      {(data, reload) => {
        const summary = data.summary;
        const recoveryChannels = data.recoveryChannels || [];
        const eligibleInactiveUsers = data.eligibleInactiveUsers || [];
        const upcomingUsers = data.upcomingUsers || [];
        const historyLogs = data.historyLogs || [];

        const triggerSend = (
          payload: { userId?: number; onlyEarlyCohort?: boolean; limit?: number },
          confirmTitle: string,
          confirmMessage: string
        ) => {
          confirmAdmin(
            confirmTitle,
            confirmMessage,
            () => {
              void run(
                async () => {
                  const res = (await adminWrite('/admin/retention-rescue/send', 'POST', {
                    limit: payload.userId ? 1 : 15,
                    ...payload,
                  })) as SendResponse;
                  const count = Number(res?.processedCount) || 0;
                  if (payload.userId) {
                    Alert.alert('Aviso procesado', formatEmailOutcome(res));
                  } else if (count > 0) {
                    Alert.alert('Lote procesado', `Procesados ${count} avisos: ${formatEmailOutcome(res)}`);
                  } else {
                    Alert.alert('Sin pendientes', 'No había usuarios pendientes para enviar en este lote.');
                  }
                },
                undefined,
                reload
              );
            },
            'Enviar'
          );
        };

        return (
          <AdminRetentionBody
            colors={colors}
            summary={summary}
            recoveryChannels={recoveryChannels}
            eligibleInactiveUsers={eligibleInactiveUsers}
            upcomingUsers={upcomingUsers}
            historyLogs={historyLogs}
            tab={tab}
            setTab={setTab}
            cohortFilter={cohortFilter}
            setCohortFilter={setCohortFilter}
            historyFilter={historyFilter}
            setHistoryFilter={setHistoryFilter}
            channelFilter={channelFilter}
            setChannelFilter={setChannelFilter}
            search={search}
            setSearch={setSearch}
            busy={busy}
            reload={reload}
            triggerSend={triggerSend}
          />
        );
      }}
    </AdminLoad>
  );
}

function AdminRetentionBody({
  colors,
  summary,
  recoveryChannels,
  eligibleInactiveUsers,
  upcomingUsers,
  historyLogs,
  tab,
  setTab,
  cohortFilter,
  setCohortFilter,
  historyFilter,
  setHistoryFilter,
  channelFilter,
  setChannelFilter,
  search,
  setSearch,
  busy,
  reload,
  triggerSend,
}: {
  colors: ReturnType<typeof useAppColors>;
  summary: RetentionData['summary'];
  recoveryChannels: RecoveryChannel[];
  eligibleInactiveUsers: RetentionUser[];
  upcomingUsers: RetentionUser[];
  historyLogs: RetentionLog[];
  tab: 'inactive' | 'history' | 'upcoming' | 'channels';
  setTab: (next: 'inactive' | 'history' | 'upcoming' | 'channels') => void;
  cohortFilter: 'pending' | 'all' | 'early_14d' | 'veteran' | 'sent';
  setCohortFilter: (next: 'pending' | 'all' | 'early_14d' | 'veteran' | 'sent') => void;
  historyFilter: 'all' | 'success' | 'error' | 'recovered';
  setHistoryFilter: (next: 'all' | 'success' | 'error' | 'recovered') => void;
  channelFilter: 'all' | 'automated' | 'messaging' | 'mobile_local' | 'in_app';
  setChannelFilter: (next: 'all' | 'automated' | 'messaging' | 'mobile_local' | 'in_app') => void;
  search: string;
  setSearch: (next: string) => void;
  busy: boolean;
  reload: () => void;
  triggerSend: (
    payload: { userId?: number; onlyEarlyCohort?: boolean; limit?: number },
    title: string,
    message: string
  ) => void;
}) {
  const filteredInactive = useMemo(
    () =>
      eligibleInactiveUsers.filter(u => {
        if (cohortFilter === 'pending' && u.alreadyRescuedInCurrentCycle) return false;
        if (cohortFilter === 'sent' && !u.alreadyRescuedInCurrentCycle) return false;
        if (cohortFilter === 'early_14d' && !u.isEarlyCohort) return false;
        if (cohortFilter === 'veteran' && u.isEarlyCohort) return false;
        return adminSearch(search, u.username, u.name, u.email, u.contextLabel, u.id);
      }),
    [eligibleInactiveUsers, cohortFilter, search]
  );

  const filteredHistory = useMemo(
    () =>
      historyLogs.filter(log => {
        if (historyFilter === 'success' && log.overall_status !== 'success') return false;
        if (
          historyFilter === 'error' &&
          log.overall_status !== 'error' &&
          log.email_status !== 'error' &&
          log.push_status !== 'error'
        ) {
          return false;
        }
        if (historyFilter === 'recovered' && !log.recovered) return false;
        return adminSearch(
          search,
          log.user?.username,
          log.user?.name,
          log.user?.email,
          log.username,
          log.title,
          log.message,
          log.user_id
        );
      }),
    [historyLogs, historyFilter, search]
  );

  const filteredUpcoming = useMemo(
    () =>
      upcomingUsers.filter(u =>
        adminSearch(search, u.username, u.name, u.email, u.contextLabel, u.id)
      ),
    [upcomingUsers, search]
  );

  const filteredChannels = useMemo(
    () =>
      recoveryChannels.filter(
        ch =>
          (channelFilter === 'all' || ch.category === channelFilter) &&
          adminSearch(search, ch.label, ch.scheduleLabel, ch.detailText)
      ),
    [recoveryChannels, channelFilter, search]
  );

  const emailErrCount =
    summary.errorSentCount ??
    historyLogs.filter(
      l => l.overall_status === 'error' || l.email_status === 'error' || l.push_status === 'error'
    ).length;

  return (
    <>
      <AdminRetentionCohorts />
      <AdminCard title="Rescate de Inactividad (Día 3 · +72h)">
        <View style={adminStyles.actions}>
          <AdminBadge tone="positive">Cron activo · Cada hora :25 (11:25–20:25)</AdminBadge>
        </View>
        <AdminText secondary>
          Detecta a usuarios con 72h o más sin actividad. El correo solo cuenta como enviable si el email está verificado y tiene consentimiento válido para entrenamiento; In-App y Push se procesan por separado (máx. 15 rescates por pase).
        </AdminText>
        <View style={adminStyles.actions}>
          <AdminButton
            icon={Send}
            label={`Procesar lote (${Math.min(15, summary.pendingToRescueCount || 0)})`}
            variant="primary"
            disabled={busy || !summary.pendingToRescueCount}
            onPress={() =>
              triggerSend(
                {},
                'Procesar lote pendiente',
                `Se enviarán hasta ${Math.min(15, summary.pendingToRescueCount)} rescates In-App, Push y correo (si aplica).`
              )
            }
          />
          {summary.earlyCohortPendingCount > 0 && (
            <AdminButton
              icon={Flame}
              label={`Rescatar nuevos <14d (${summary.earlyCohortPendingCount})`}
              disabled={busy}
              onPress={() =>
                triggerSend(
                  { onlyEarlyCohort: true },
                  'Rescatar altas recientes',
                  'Se procesarán hasta 15 usuarios recién registrados (<14 días) con +72h inactivos.'
                )
              }
            />
          )}
          <AdminButton icon={RefreshCw} label="Refrescar" onPress={reload} />
        </View>
      </AdminCard>

      <AdminTiles
        tiles={[
          {
            label: 'Inactivos +72h',
            value: summary.totalInactive72h,
            icon: Clock,
            detail: `${summary.pendingToRescueCount} pend. · ${summary.earlyCohortPendingCount} nuevos (<14d)`,
            color: '#f59e0b',
            onPress: () => {
              setTab('inactive');
              setCohortFilter('pending');
            },
          },
          {
            label: 'Correo autorizado (≥72h)',
            value: summary.emailEligibleInactiveCount ?? 0,
            icon: Mail,
            detail: `${summary.pendingEmailSendCount ?? 0} pend. · ${summary.upcomingEmailSendCount ?? 0} próx. · ${summary.emailAuthorizedTotal ?? 0} total`,
            color: '#10b981',
            onPress: () => {
              setTab('inactive');
              setCohortFilter('all');
            },
          },
          {
            label: 'Correo omitido',
            value: summary.emailIneligibleInactiveCount ?? 0,
            icon: XCircle,
            detail: `${summary.pendingEmailSkipCount ?? 0} pend. sin permiso válido`,
            color: '#f59e0b',
            onPress: () => {
              setTab('inactive');
              setCohortFilter('all');
            },
          },
          {
            label: 'Próximos (<72h)',
            value: summary.upcomingCount,
            icon: Calendar,
            detail: 'Entre 12h y 71h sin actividad',
            color: '#3b82f6',
            onPress: () => setTab('upcoming'),
          },
          {
            label: 'Últimos rescates',
            value: summary.totalSentCount,
            icon: CheckCircle,
            detail: `${summary.emailSentCount ?? 0} emails · ${summary.emailSkippedCount ?? 0} omitidos · ${summary.recoveredCount} recup.`,
            color: '#a855f7',
            onPress: () => {
              setTab('history');
              setHistoryFilter('all');
            },
          },
          {
            label: 'Envíos con error',
            value: emailErrCount,
            icon: AlertTriangle,
            detail: `${summary.emailErrorCount ?? 0} errores de correo · fallos Push/In-App`,
            color: '#ef4444',
            onPress: () => {
              setTab('history');
              setHistoryFilter('error');
            },
          },
        ]}
      />

      <AdminCard>
        <AdminSegments
          options={[
            ['inactive', `Inactivos (${summary.totalInactive72h})`],
            ['history', `Historial (${summary.totalSentCount})`],
            ['upcoming', `Próximos (${summary.upcomingCount})`],
            ['channels', `Canales (${recoveryChannels.length})`],
          ]}
          value={tab}
          onChange={next => setTab(next)}
        />
        <AdminInput
          search
          label={tab === 'channels' ? 'Buscar canal' : 'Buscar usuario, email o mensaje'}
          value={search}
          onChangeText={setSearch}
        />

        {tab === 'inactive' && (
          <AdminSelect
            label="Cohorte y estado"
            value={cohortFilter}
            onChange={setCohortFilter}
            options={[
              ['pending', `Pendientes de envío (${summary.pendingToRescueCount})`],
              ['all', `Todos +72h (${summary.totalInactive72h})`],
              ['early_14d', 'Recién registrados (<14 días)'],
              ['veteran', 'Veteranos (>14 días / meses)'],
              ['sent', 'Ya avisados en este ciclo'],
            ]}
          />
        )}

        {tab === 'history' && (
          <AdminSelect
            label="Estado del envío"
            value={historyFilter}
            onChange={setHistoryFilter}
            options={[
              ['all', `Todos los envíos (${summary.totalSentCount})`],
              ['success', `Correctos (${summary.successSentCount ?? 0})`],
              ['error', `Con errores (${emailErrCount})`],
              ['recovered', `Recuperados (${summary.recoveredCount})`],
            ]}
          />
        )}

        {tab === 'channels' && (
          <>
            <AdminSelect
              label="Tipo de canal"
              value={channelFilter}
              onChange={setChannelFilter}
              options={channelCategoryOptions}
            />
            <AdminText secondary>
              {`Cobertura unificada (Web · Capacitor · App Nativa): ${
                summary.channelsSummary?.totalTouches30d || 0
              } toques en ${summary.channelsSummary?.activeChannelsCount || 0}/${
                summary.channelsSummary?.totalChannels || recoveryChannels.length
              } canales activos (${summary.channelsSummary?.totalRecoveredAcrossChannels || 0} recuperaciones).`}
            </AdminText>
          </>
        )}
      </AdminCard>

      {tab === 'inactive' && (
        <AdminRecords
          key={`inactive-${cohortFilter}-${search}`}
          items={filteredInactive}
          keyFor={u => String(u.id)}
          emptyLabel="No hay usuarios inactivos (+72h) con este filtro."
          render={u => {
            const seg = SEGMENT_META[u.segment || 'no_setup'] || SEGMENT_META.no_setup;
            const displayName = u.username || u.name || `Usuario #${u.id}`;
            return (
              <AdminCard>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <SocialUserAvatar user={u} size={40} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AdminText strong numberOfLines={1}>{displayName}</AdminText>
                    {!!u.email && <AdminText secondary numberOfLines={1}>{u.email}</AdminText>}
                  </View>
                </View>
                <View style={adminStyles.actions}>
                  <AdminBadge tone={u.isEarlyCohort ? 'warning' : 'neutral'}>
                    {u.isEarlyCohort
                      ? `Nuevo (${u.accountAgeDays ?? 0}d en app)`
                      : `Veterano (${u.accountAgeDays ?? 0}d en app)`}
                  </AdminBadge>
                  <AdminBadge tone="warning">{formatInactiveDuration(u.inactiveHours)}</AdminBadge>
                  <AdminBadge tone={u.alreadyRescuedInCurrentCycle ? 'positive' : 'accent'}>
                    {u.alreadyRescuedInCurrentCycle
                      ? `Avisado ${adminDate(u.lastRescueSentAt ?? undefined)}`
                      : 'Pendiente de envío'}
                  </AdminBadge>
                </View>

                <View style={adminStyles.actions}>
                  <AdminBadge tone={seg.tone}>{seg.label}</AdminBadge>
                  {!!u.contextLabel && <AdminBadge tone="neutral">{u.contextLabel}</AdminBadge>}
                </View>

                {!!u.lastActivityAt && (
                  <AdminText secondary>{`Última actividad: ${adminDate(u.lastActivityAt)}`}</AdminText>
                )}

                <View style={adminStyles.actions}>
                  {!u.alreadyRescuedInCurrentCycle && (
                    <AdminBadge tone={u.emailWillSend ? 'positive' : 'neutral'}>
                      {u.emailWillSend
                        ? `Correo autorizado · ${formatEstimatedAt(u.estimatedAutoSendAt, u.timezone)}`
                        : u.emailSkipReason === 'email_unverified_or_invalid'
                        ? 'Correo omitido: sin verificar'
                        : 'Correo omitido: sin consentimiento'}
                    </AdminBadge>
                  )}
                  <AdminBadge tone={u.hasPushSubscription ? 'positive' : 'neutral'}>
                    {u.hasPushSubscription ? `Push activo (${u.pushSubCount ?? 1})` : 'Sin Push activo'}
                  </AdminBadge>
                </View>

                {!!(u.previewTitle || u.previewMessage) && (
                  <View style={[localStyles.previewBox, { borderColor: colors.border }]}>
                    <AdminText secondary>Vista previa In-App / Push</AdminText>
                    {!!u.previewTitle && <AdminText strong>{u.previewTitle}</AdminText>}
                    {!!u.previewMessage && <AdminText>{`“${u.previewMessage}”`}</AdminText>}
                  </View>
                )}

                <AdminButton
                  icon={Send}
                  label={u.alreadyRescuedInCurrentCycle ? 'Reprocesar aviso' : 'Procesar aviso ahora'}
                  variant={u.alreadyRescuedInCurrentCycle ? 'plain' : 'primary'}
                  disabled={busy}
                  onPress={() =>
                    triggerSend(
                      { userId: u.id },
                      u.alreadyRescuedInCurrentCycle ? 'Reprocesar aviso' : 'Procesar aviso ahora',
                      `Se procesará el rescate In-App, Push y correo (si aplica) para ${
                        u.username || u.name || `Usuario #${u.id}`
                      }.`
                    )
                  }
                />
              </AdminCard>
            );
          }}
        />
      )}

      {tab === 'history' && (
        <AdminRecords
          key={`history-${historyFilter}-${search}`}
          items={filteredHistory}
          keyFor={row => String(row.id)}
          emptyLabel="Aún no hay envíos registrados con este filtro."
          render={log => {
            const displayName =
              log.user?.username || log.user?.name || log.username || `Usuario #${log.user_id}`;
            const emailText = log.user?.email;
            const mailBadge = formatChannelStatus('Correo', log.email_status);
            const pushBadge = formatChannelStatus('Push', log.push_status);
            const inAppBadge = formatChannelStatus('In-App', log.in_app_status || 'success');

            return (
              <AdminCard>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <SocialUserAvatar user={log.user} size={38} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AdminText strong numberOfLines={1}>{displayName}</AdminText>
                    {!!emailText && <AdminText secondary numberOfLines={1}>{emailText}</AdminText>}
                  </View>
                </View>
                <View style={adminStyles.actions}>
                  <AdminBadge tone="neutral">
                    {log.trigger_type === 'manual_admin' ? 'Envío Manual' : 'Cron Automático'}
                  </AdminBadge>
                  {log.recovered && (
                    <AdminBadge tone="positive">
                      {`¡Recuperado! ${log.latestUserActivityAt ? adminDate(log.latestUserActivityAt) : ''}`}
                    </AdminBadge>
                  )}
                  {!!log.context_label && <AdminBadge tone="accent">{log.context_label}</AdminBadge>}
                </View>

                <AdminText secondary>
                  {`Enviado el ${adminDate(log.sent_at)}${
                    log.inactive_hours != null ? ` · Llevaba ${formatInactiveDuration(log.inactive_hours)}` : ''
                  }`}
                </AdminText>

                {!!(log.title || log.message) && (
                  <View style={[localStyles.previewBox, { borderColor: colors.border }]}>
                    {!!log.title && <AdminText strong>{log.title}</AdminText>}
                    {!!log.message && <AdminText>{`“${log.message}”`}</AdminText>}
                  </View>
                )}

                <View style={adminStyles.actions}>
                  <AdminBadge tone={mailBadge.tone}>{mailBadge.text}</AdminBadge>
                  <AdminBadge tone={pushBadge.tone}>{pushBadge.text}</AdminBadge>
                  <AdminBadge tone={inAppBadge.tone}>{inAppBadge.text}</AdminBadge>
                </View>

                {(log.email_error || log.push_error) && (
                  <View style={localStyles.errorBox}>
                    {!!log.email_error && (
                      <AdminText secondary>{`Error Email: ${log.email_error}`}</AdminText>
                    )}
                    {!!log.push_error && (
                      <AdminText secondary>{`Error Push: ${log.push_error}`}</AdminText>
                    )}
                  </View>
                )}
              </AdminCard>
            );
          }}
        />
      )}

      {tab === 'upcoming' && (
        <AdminRecords
          key={`upcoming-${search}`}
          items={filteredUpcoming}
          keyFor={u => String(u.id)}
          emptyLabel="No hay usuarios próximos a cumplir las 72h en este momento."
          render={u => {
            const seg = SEGMENT_META[u.segment || 'no_setup'] || SEGMENT_META.no_setup;
            const pct = u.progressPercent ?? Math.min(99, Math.max(5, Math.round((u.inactiveHours / 72) * 100)));
            const displayName = u.username || u.name || `Usuario #${u.id}`;

            return (
              <AdminCard>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <SocialUserAvatar user={u} size={40} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AdminText strong numberOfLines={1}>{displayName}</AdminText>
                    {!!u.email && <AdminText secondary numberOfLines={1}>{u.email}</AdminText>}
                  </View>
                </View>
                <View style={adminStyles.actions}>
                  <AdminBadge tone={u.isEarlyCohort ? 'warning' : 'neutral'}>
                    {u.isEarlyCohort ? `Nuevo (${u.accountAgeDays ?? 0}d)` : `Veterano (${u.accountAgeDays ?? 0}d)`}
                  </AdminBadge>
                  <AdminBadge tone="blue">
                    {`Cumple 72h en ${u.hoursRemaining ?? 0}h (lleva ${u.inactiveHours}h)`}
                  </AdminBadge>
                  <AdminBadge tone={seg.tone}>{seg.label}</AdminBadge>
                </View>

                <View style={{ gap: 5 }}>
                  <View style={adminStyles.toggle}>
                    <AdminText secondary>Progreso hacia umbral (72h)</AdminText>
                    <AdminText strong>{`${u.inactiveHours}h / 72h (${pct}%)`}</AdminText>
                  </View>
                  <AdminMeter label="Progreso hacia rescate 72h" value={pct} color="#3b82f6" />
                </View>

                {!!u.estimatedAutoSendAt && (
                  <AdminText secondary>
                    {`Siguiente aviso automático: ${formatEstimatedAt(u.estimatedAutoSendAt, u.timezone)} (${u.timezone || 'Europe/Madrid'})`}
                  </AdminText>
                )}

                <AdminBadge tone={u.emailWillSend ? 'positive' : 'warning'}>
                  {u.emailWillSend
                    ? 'Correo autorizado al procesar'
                    : u.emailSkipReason === 'email_unverified_or_invalid'
                    ? 'Correo se omitirá: sin verificar'
                    : 'Correo se omitirá: sin consentimiento válido'}
                </AdminBadge>

                {!!(u.previewTitle || u.previewMessage) && (
                  <View style={[localStyles.previewBox, { borderColor: colors.border }]}>
                    {!!u.contextLabel && <AdminText secondary>{u.contextLabel}</AdminText>}
                    {!!u.previewTitle && <AdminText strong>{u.previewTitle}</AdminText>}
                    {!!u.previewMessage && <AdminText>{`“${u.previewMessage}”`}</AdminText>}
                  </View>
                )}

                <AdminButton
                  icon={Send}
                  label="Adelantar envío"
                  disabled={busy}
                  onPress={() =>
                    triggerSend(
                      { userId: u.id },
                      'Adelantar envío de rescate',
                      `Se procesará el aviso adelantado para ${u.username || u.name || `Usuario #${u.id}`}.`
                    )
                  }
                />
              </AdminCard>
            );
          }}
        />
      )}

      {tab === 'channels' && (
        <AdminRecords
          key={`channels-${channelFilter}-${search}`}
          items={filteredChannels}
          keyFor={ch => ch.key}
          emptyLabel="No hay canales que coincidan con ese filtro."
          render={ch => (
            <AdminCard title={ch.label}>
              <View style={adminStyles.toggle}>
                <View style={{ flex: 1 }}>
                  <AdminText secondary>{`${ch.scheduleLabel} · ${ch.windowLabel}`}</AdminText>
                </View>
                <AdminBadge tone={ch.recoveryRate >= 35 ? 'positive' : ch.recoveryRate > 0 ? 'blue' : 'neutral'}>
                  {`${ch.recoveryRate}% vuelta`}
                </AdminBadge>
              </View>

              {!!ch.platforms?.length && (
                <View style={adminStyles.actions}>
                  {ch.platforms.map(plat => (
                    <AdminBadge key={plat} tone="neutral">
                      {formatPlatformLabel(plat)}
                    </AdminBadge>
                  ))}
                </View>
              )}

              <AdminMeter
                label="Tasa de recuperación"
                value={ch.recoveryRate}
                color={ch.recoveryRate >= 35 ? '#22c55e' : '#3b82f6'}
              />
              <AdminMetrics
                entries={[
                  ['Toques', ch.sentCount],
                  ['Usuarios', ch.uniqueUsers],
                  ['Vuelven', ch.recoveredUsers],
                ]}
              />
              {!!ch.detailText && <AdminText secondary>{ch.detailText}</AdminText>}
            </AdminCard>
          )}
        />
      )}
    </>
  );
}

const localStyles = StyleSheet.create({
  previewBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 10,
    gap: 4,
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
});

export default AdminRetention;
