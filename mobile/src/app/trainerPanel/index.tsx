import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  AlertTriangle,
  ChevronRight,
  HelpCircle,
  Link,
  Pencil,
  RefreshCw,
  Unlink,
  UserCheck,
  UserPlus,
} from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AdminBadge, AdminIconButton, AdminSegments, AdminSelect } from '@/components/admin/AdminControls';
import {
  AdminButton,
  AdminCard,
  AdminInput,
  AdminLoad,
  AdminRecords,
  AdminScreen,
  AdminText,
  adminSearch,
  confirmAdmin,
  styles,
  useAdminAction,
} from '@/components/admin/AdminUI';
import { getThemeSurfaceMode } from '@/constants/theme';
import AdminExercises from '@/components/admin/AdminExercises';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import { TrainerChats } from '@/components/trainer/TrainerChats';
import { TrainerGuideSheet } from '@/components/trainer/TrainerGuideSheet';
import { TrainerRoutines } from '@/components/trainer/TrainerRoutines';
import { BugReportModal } from '@/components/modals/BugReportModal';
import { useAppColors } from '@/hooks/useAppColors';
import { TRAINING_DAYS, changeTrainerClient, trainerClients, type TrainerClient } from '@/services/trainerService';
import useAppStore from '@/store/useAppStore';
import { TourTarget } from '@/components/tutorials/TourTarget';

type TrainerTab = 'active' | 'chats' | 'past' | 'exercises' | 'routines';
type AdherenceFilter = 'all' | 'alerts' | 'critical' | 'warning' | 'on_track' | 'trained_today' | 'anamnesis_pending';
type SortOption = 'priority' | 'recent' | 'name';

const DATES = [
  ['all', 'Cualquier fecha'],
  ['today', 'Hoy'],
  ['week', 'Última semana'],
  ['month', 'Último mes'],
] as const;

const SORT_OPTIONS = [
  ['priority', 'Alertas primero'],
  ['recent', 'Más recientes'],
  ['name', 'Nombre A–Z'],
] as const;

type LockedTrainerSection = 'clients' | 'chats' | 'routines' | 'exercises';

export function TrainerWorkspaceContent({
  lockedSection,
  embedded = false,
}: {
  lockedSection?: LockedTrainerSection;
  embedded?: boolean;
}) {
  const router = useRouter();
  const colors = useAppColors();
  const [tab, setTab] = useState<TrainerTab>(() => {
    if (lockedSection === 'clients') return 'active';
    if (lockedSection) return lockedSection;
    return 'active';
  });
  const effectiveTab: TrainerTab =
    lockedSection && lockedSection !== 'clients'
      ? lockedSection
      : lockedSection === 'clients' && tab !== 'active' && tab !== 'past'
      ? 'active'
      : tab;
  const [search, setSearch] = useState('');
  const [date, setDate] = useState<(typeof DATES)[number][0]>('all');
  const [adherenceFilter, setAdherenceFilter] = useState<AdherenceFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('priority');
  const [showGuide, setShowGuide] = useState(false);
  const [showBugModal, setShowBugModal] = useState(false);
  const [focus, setFocus] = useState(0);
  const unread = Number(useAppStore(state => state.unreadChats) || 0);
  const isAdmin = useAppStore(state => state.userProfile?.role === 'admin');
  const clientTab = effectiveTab === 'active' || effectiveTab === 'past';

  useFocusEffect(
    useCallback(() => {
      setFocus(value => value + 1);
    }, [])
  );

  const screenTitle =
    lockedSection === 'chats'
      ? 'Asesorías y Chats'
      : lockedSection === 'routines'
      ? 'Rutinas Coach'
      : lockedSection === 'exercises'
      ? 'Librería Ejercicios'
      : lockedSection === 'clients'
      ? 'Mis Clientes'
      : 'Panel de Entrenador';

  return (
    <AdminScreen title={screenTitle} fallback="/(tabs)/hub" embedded={embedded}>
      <TourTarget id="#tutorial-trainer-panel" style={styles.stack}>
        {(!lockedSection || lockedSection === 'clients') && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <AdminButton
                icon={UserPlus}
                label="Añadir nuevo cliente"
                variant="primary"
                onPress={() => router.push('/trainerPanel/alta')}
              />
            </View>
            <AdminIconButton
              icon={HelpCircle}
              label="Guía del Panel de Entrenador"
              onPress={() => setShowGuide(true)}
            />
          </View>
        )}

        {isAdmin && (!lockedSection || lockedSection === 'clients') && (
          <AdminButton
            icon={UserCheck}
            label="Ver paneles de otros entrenadores (Admin)"
            onPress={() => router.push({ pathname: '/admin/[section]', params: { section: 'trainers' } })}
          />
        )}

        {(!lockedSection || lockedSection === 'clients') && (
          <AdminSegments<TrainerTab>
            value={effectiveTab}
            onChange={setTab}
            options={
              lockedSection === 'clients'
                ? [
                    ['active', 'Activos'],
                    ['past', 'Antiguos clientes'],
                  ]
                : [
                    ['active', 'Activos'],
                    ['chats', unread ? 'Asesorías (' + unread + ')' : 'Asesorías'],
                    ['past', 'Antiguos clientes'],
                    ['exercises', 'Librería de ejercicios'],
                    ['routines', 'Mis rutinas'],
                  ]
            }
          />
        )}

        {(clientTab || effectiveTab === 'chats') && (
          <View style={styles.stack}>
            <AdminInput search label="Buscar por nombre o usuario" value={search} onChangeText={setSearch} />
            <AdminSelect label="Fecha de alta" options={DATES} value={date} onChange={setDate} />
          </View>
        )}

        {effectiveTab === 'exercises' && <AdminExercises trainerMode />}
        {effectiveTab === 'chats' && <TrainerChats focus={focus} search={search} matchesDate={value => matchesDate(value, date)} />}
        {effectiveTab === 'routines' && <TrainerRoutines focus={focus} />}

        {clientTab && (
          <AdminLoad query={String(focus)} load={trainerClients}>
            {(clients, reload) => {
              const activeOnly = clients.filter(c => c.isActive);
              const criticalCount = activeOnly.filter(c => c.adherenceStatus === 'critical').length;
              const warningCount = activeOnly.filter(c => c.adherenceStatus === 'warning').length;
              const pendingAnamnesisCount = activeOnly.filter(c => !c.isAnamnesisComplete).length;
              const trainedTodayCount = activeOnly.filter(c => c.trainedToday).length;
              const onTrackCount = activeOnly.filter(c => (c.alerts?.length || 0) === 0).length;
              const anyAlertCount = activeOnly.filter(c => (c.alerts?.length || 0) > 0).length;

              const filtered = clients
                .filter(client => {
                  if (client.isActive !== (effectiveTab === 'active')) return false;
                  if (!adminSearch(search, client.name, client.username)) return false;
                  if (!matchesDate(client.createdAt, date)) return false;

                  if (effectiveTab === 'active' && adherenceFilter !== 'all') {
                    if (adherenceFilter === 'alerts') return (client.alerts?.length || 0) > 0;
                    if (adherenceFilter === 'critical') return client.adherenceStatus === 'critical';
                    if (adherenceFilter === 'warning') return client.adherenceStatus === 'warning';
                    if (adherenceFilter === 'on_track') return (client.alerts?.length || 0) === 0;
                    if (adherenceFilter === 'trained_today') return Boolean(client.trainedToday);
                    if (adherenceFilter === 'anamnesis_pending') return !client.isAnamnesisComplete;
                  }
                  return true;
                })
                .sort((a, b) => {
                  if (effectiveTab !== 'active') return 0;
                  if (sortBy === 'priority') {
                    const rank = { critical: 2, warning: 1, on_track: 0 } as const;
                    const diffRank = (rank[b.adherenceStatus || 'on_track'] || 0) - (rank[a.adherenceStatus || 'on_track'] || 0);
                    if (diffRank !== 0) return diffRank;
                    const diffDays = (b.daysSinceLastWorkout ?? 999) - (a.daysSinceLastWorkout ?? 999);
                    if (diffDays !== 0) return diffDays;
                  } else if (sortBy === 'name') {
                    return (a.name || '').localeCompare(b.name || '', 'es');
                  } else if (sortBy === 'recent') {
                    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
                  }
                  return 0;
                });

              const filterChips: { id: AdherenceFilter; label: string }[] = [
                { id: 'all', label: `Todos (${activeOnly.length})` },
                { id: 'alerts', label: `Alertas (${anyAlertCount})` },
                { id: 'critical', label: `+7d (${criticalCount})` },
                { id: 'warning', label: `Aviso (${warningCount})` },
                { id: 'on_track', label: `Al día (${onTrackCount})` },
                { id: 'trained_today', label: `Hoy (${trainedTodayCount})` },
              ];

              return (
                <>
                  {effectiveTab === 'active' && activeOnly.length > 0 && (
                    <View style={{ gap: 10 }}>
                      {anyAlertCount > 0 && (
                        <AdminCard>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <AlertTriangle size={15} color="#f59e0b" />
                            <AdminText strong>Resumen de alertas</AdminText>
                          </View>
                          <View style={styles.actions}>
                            {criticalCount > 0 && (
                              <Pressable
                                onPress={() => setAdherenceFilter(f => (f === 'critical' ? 'all' : 'critical'))}
                              >
                                <AdminBadge tone="danger">{criticalCount} inactivos (+7d)</AdminBadge>
                              </Pressable>
                            )}
                            {warningCount > 0 && (
                              <Pressable
                                onPress={() => setAdherenceFilter(f => (f === 'warning' ? 'all' : 'warning'))}
                              >
                                <AdminBadge tone="warning">{warningCount} en aviso</AdminBadge>
                              </Pressable>
                            )}
                            {pendingAnamnesisCount > 0 && (
                              <Pressable
                                onPress={() =>
                                  setAdherenceFilter(f => (f === 'anamnesis_pending' ? 'all' : 'anamnesis_pending'))
                                }
                              >
                                <AdminBadge tone="neutral">{pendingAnamnesisCount} sin anamnesis</AdminBadge>
                              </Pressable>
                            )}
                          </View>
                        </AdminCard>
                      )}

                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
                      >
                        {filterChips.map(chip => {
                          const selected = adherenceFilter === chip.id;
                          return (
                            <Pressable
                              key={chip.id}
                              onPress={() => setAdherenceFilter(chip.id)}
                              style={{
                                paddingHorizontal: 12,
                                paddingVertical: 7,
                                borderRadius: 999,
                                borderWidth: 1,
                                borderColor: selected ? colors.tint : colors.border,
                                backgroundColor: selected ? colors.tint : colors.card,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: '700',
                                  color: selected ? '#fff' : colors.textSecondary,
                                }}
                              >
                                {chip.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>

                      <AdminSelect label="Ordenar clientes" options={SORT_OPTIONS} value={sortBy} onChange={setSortBy} />
                    </View>
                  )}

                  <View style={styles.toggle}>
                    <View style={styles.actions}>
                      <AdminText strong>{effectiveTab === 'active' ? 'Mis clientes' : 'Antiguos clientes'}</AdminText>
                      <AdminBadge tone="accent">{filtered.length}</AdminBadge>
                    </View>
                    <AdminIconButton icon={RefreshCw} label="Actualizar clientes" onPress={reload} />
                  </View>

                  <AdminRecords
                    key={JSON.stringify([effectiveTab, search, date, adherenceFilter, sortBy])}
                    items={filtered}
                    keyFor={client => String(client.id)}
                    emptyLabel="No se encontraron clientes con esos filtros."
                    render={client => <ClientCard client={client} reload={reload} />}
                  />
                </>
              );
            }}
          </AdminLoad>
        )}

        {showGuide && (
          <TrainerGuideSheet
            onClose={() => setShowGuide(false)}
            onNavigateTab={next => {
              if (lockedSection && next === 'routines') {
                router.navigate('/(tabs)/trainer-routines' as any);
              } else {
                setTab(next);
              }
            }}
            onFilterAlerts={() => {
              setTab('active');
              setAdherenceFilter('alerts');
            }}
            onOpenAddClient={() => router.push('/trainerPanel/alta')}
            onOpenBugReport={() => setTimeout(() => setShowBugModal(true), 180)}
          />
        )}
        <BugReportModal visible={showBugModal} onClose={() => setShowBugModal(false)} />
      </TourTarget>
    </AdminScreen>
  );
}

export default function TrainerPanel() {
  return <TrainerWorkspaceContent />;
}

function matchesDate(value: string | undefined, filter: (typeof DATES)[number][0]) {
  if (filter === 'all' || !value) return true;
  const today = new Date();
  const date = new Date(value);
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const difference = (day(today) - day(date)) / 86400000;
  return difference >= 0 && difference <= { today: 0, week: 7, month: 30 }[filter];
}

const WEEK_ORDER = ['1', '2', '3', '4', '5', '6', '0'];
const DAY_SHORT: Record<string, string> = { '1': 'L', '2': 'M', '3': 'X', '4': 'J', '5': 'V', '6': 'S', '0': 'D' };

function ClientCard({ client, reload }: { client: TrainerClient; reload: () => void }) {
  const router = useRouter();
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme);
  const isLight = getThemeSurfaceMode(theme) === 'light';
  const { busy, run } = useAdminAction();
  const path = '/trainerPanel/cliente/[id]' as const;
  const id = String(client.id);
  const days = Array.isArray(client.anamnesisData?.trainingDays) ? client.anamnesisData.trainingDays.map(String) : [];
  const today = String(new Date().getDay());
  const trainedTodayUnplanned = client.trainedToday && !days.includes(today);
  const daysToDisplay = [...new Set([...days, ...(trainedTodayUnplanned ? [today] : [])])].sort(
    (a, b) => WEEK_ORDER.indexOf(a) - WEEK_ORDER.indexOf(b)
  );

  const lastLabel = client.trainedToday
    ? 'Entrenó hoy'
    : client.daysSinceLastWorkout == null
    ? 'Sin entrenos aún'
    : client.daysSinceLastWorkout === 1
    ? 'Último: ayer'
    : `Hace ${client.daysSinceLastWorkout} días`;

  const lastTone = client.trainedToday
    ? 'positive'
    : client.adherenceStatus === 'critical'
    ? 'danger'
    : client.adherenceStatus === 'warning'
    ? 'warning'
    : 'neutral';

  const actions = {
    unlink: { title: 'Dar de baja', message: 'pasará a Antiguos clientes', success: 'Cliente dado de baja.' },
    link: { title: 'Revincular', message: 'volverá a tus clientes activos', success: 'Cliente revinculado.' },
  };
  function change(action: keyof typeof actions) {
    const { title, message, success } = actions[action];
    confirmAdmin(
      title + ' cliente',
      client.name + ' ' + message + '.',
      () => void run(() => changeTrainerClient(client.id, action), success, reload),
      title
    );
  }

  return (
    <AdminCard>
      <Pressable
        accessibilityRole={client.isActive ? 'button' : undefined}
        disabled={!client.isActive}
        onPress={() => router.push({ pathname: path, params: { id } })}
        style={panelStyles.identity}
      >
        <SocialUserAvatar user={client} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AdminText strong numberOfLines={1}>
            {client.name}
          </AdminText>
          <AdminText secondary numberOfLines={1}>
            @{client.username}
          </AdminText>
        </View>
        {client.isActive && <ChevronRight size={17} color={colors.textSecondary} />}
      </Pressable>

      <View style={styles.actions}>
        {client.isActive && <AdminBadge tone={lastTone}>{lastLabel}</AdminBadge>}
        {client.isActive && (client.plannedDaysPerWeek || 0) > 0 && (
          <AdminBadge tone="accent">
            {client.workoutsLast7d ?? 0}/{client.plannedDaysPerWeek} sem
          </AdminBadge>
        )}
        <AdminBadge tone={client.isAnamnesisComplete ? 'positive' : 'warning'}>
          {client.isAnamnesisComplete ? 'Anamnesis OK' : 'Falta anamnesis'}
        </AdminBadge>
      </View>

      {client.isActive && (client.alerts?.length || 0) > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <AlertTriangle size={13} color="#f59e0b" />
          <Text style={{ fontSize: 12, fontWeight: '700', color: isLight ? '#b45309' : '#fbbf24' }}>
            {client.alerts?.[0]}
          </Text>
        </View>
      )}

      {client.isActive && daysToDisplay.length > 0 && (
        <View style={styles.actions}>
          {daysToDisplay.map(day => {
            const label = TRAINING_DAYS.find(([d]) => d === day)?.[1] ?? day;
            const isExtra = trainedTodayUnplanned && day === today;
            return (
              <View
                key={day}
                accessible
                accessibilityLabel={label + (isExtra ? ', entrenamiento extra hoy' : ', día planificado')}
              >
                <AdminBadge tone={isExtra || (day === today && client.trainedToday) ? 'positive' : 'accent'}>
                  {DAY_SHORT[day] ?? day}
                  {isExtra ? ' 🔥' : ''}
                </AdminBadge>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.toggle}>
        <View style={{ flex: 1 }}>
          <AdminText secondary>
            {(() => {
              const raw = client.createdAt || (client as { created_at?: string }).created_at;
              if (!raw) return 'Alta · Desconocida';
              const dt = new Date(raw);
              return Number.isNaN(dt.getTime()) ? 'Alta · Desconocida' : 'Alta · ' + dt.toLocaleDateString('es-ES');
            })()}
          </AdminText>
        </View>
        {client.isActive ? (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Editar Anamnesis"
              disabled={busy}
              onPress={() => router.push({ pathname: path, params: { id, mode: 'edit' } })}
              style={({ pressed }) => [
                panelStyles.actionPill,
                { borderColor: colors.border, backgroundColor: colors.card, opacity: busy ? 0.45 : pressed ? 0.65 : 1 },
              ]}
            >
              <Pencil size={13} color={colors.textSecondary} />
              <Text style={[panelStyles.actionPillText, { color: colors.text }]}>Anamnesis</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dar de baja"
              disabled={busy}
              onPress={() => change('unlink')}
              style={({ pressed }) => [
                panelStyles.actionPill,
                { borderColor: colors.border, backgroundColor: colors.card, opacity: busy ? 0.45 : pressed ? 0.65 : 1 },
              ]}
            >
              <Unlink size={13} color={isLight ? '#c2410c' : '#fb923c'} />
              <Text style={[panelStyles.actionPillText, { color: isLight ? '#c2410c' : '#fb923c' }]}>Baja</Text>
            </Pressable>
          </View>
        ) : (
          <AdminButton icon={Link} label="Revincular" disabled={busy} onPress={() => change('link')} />
        )}
      </View>
    </AdminCard>
  );
}

const panelStyles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    minHeight: 36,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
