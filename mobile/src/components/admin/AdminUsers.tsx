import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { DeviceEventEmitter, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import { Activity, Bell, Camera, Check, ChevronDown, ChevronUp, Clock, Droplets, Dumbbell, Globe, HelpCircle, Layers, Lock, Mail, Pencil, Plus, RefreshCw, Smartphone, Snowflake, Sparkles, Sun, Trash2, TrendingUp, Users, X } from 'lucide-react-native';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import { adminWrite, createUser, deleteUser, getAllUsers, getUserAnalytics, updateUser } from '@/services/adminService';
import useAppStore from '@/store/useAppStore';
import { AdminButton, AdminCard, AdminChoices, AdminEditor, AdminInput, AdminLoad, AdminRecords, AdminText, AdminToggle, adminDate, adminSearch, confirmAdmin, styles, useAdminAction } from './AdminUI';
import { AdminBadge, AdminIconButton, AdminMeter, AdminSegments, AdminSelect, AdminTiles } from './AdminControls';
import { AdminSystemBar } from './AdminSystemBar';
import { AdminUserDetailSheet, type UserDetailTabId } from './AdminUserDetailSheet';
import { useAppColors } from '@/hooks/useAppColors';
import { getContrastTextColor } from '@/utils/colorUtils';

type AdminUser = {
  id: number; username: string; name?: string; email: string; role: string; is_verified?: boolean; level?: number;
  lastSeen?: string; createdAt?: string; referralCount?: number; latest_device?: string;
  latest_app_version?: string | null; latest_app_channel?: string | null; latest_app_os?: string | null;
  app_versions?: string[] | null;
  beta_version?: string | null; is_beta?: boolean;
  sessionCount?: number; sessionMinutes?: number; workoutMinutes?: number; appMinutes?: number;
  isTrainingNow?: boolean; activeWorkoutName?: string | null;
  goal?: string; height?: number; age?: number; routineCount?: number; workoutCount?: number; nutritionCount?: number; aiCount?: number;
  profile_image_url?: string;
  hasChristmasBadge?: boolean; hasChristmasTheme?: boolean; hasChristmasMission?: boolean;
  hasVoluntaryPush?: boolean; hasVoluntaryEmail?: boolean; hasTrainingEmail?: boolean; onlyMandatoryNotifications?: boolean; pushSubCount?: number;
  google_id?: string; discord_id?: string; x_id?: string; github_id?: string; spotify_id?: string; facebook_id?: string;
};
const roles = [['user', 'Usuario'], ['trainer', 'Entrenador'], ['admin', 'Administrador']] as const;
const roleLabel = (role: string) => roles.find(([value]) => value === role)?.[1] ?? role;
const dateValue = (value?: string) => Date.parse(value ?? '') || 0;
const getName = (user: AdminUser) => user.username || user.name || 'Usuario';
const hasChristmasTheme = (user: AdminUser) =>
  Boolean(user.hasChristmasTheme) || user.role === 'admin' || (user.referralCount ?? 0) >= 1;
const unlocks = [
  { label: 'Galaxia', count: 3, icon: Sparkles, color: '#a855f7' },
  { label: 'Desierto', count: 5, icon: Sun, color: '#f59e0b' },
  { label: 'Océano', count: 7, icon: Droplets, color: '#0ea5e9' },
] as const;
const providers = [['google_id', 'Google'], ['discord_id', 'Discord'], ['x_id', 'X'], ['github_id', 'GitHub'], ['spotify_id', 'Spotify'], ['facebook_id', 'Facebook']] as const;
const formatOsLabel = (os?: string | null, device?: string | null) => {
  if (os === 'android') return 'Android';
  if (os === 'ios') return 'iOS';
  if (os === 'web') return device === 'pwa' ? 'PWA' : 'Web';
  if (device === 'app') return 'App';
  if (device === 'pwa') return 'PWA';
  return null;
};
const getPlatformVisual = (device?: string | null) => {
  if (device === 'app') return { bg: '#22c55e', label: 'App Android Nativa', Icon: Smartphone };
  if (device === 'pwa') return { bg: '#a855f7', label: 'Web App (PWA)', Icon: Smartphone };
  if (device === 'mobile' || device === 'tablet') return { bg: '#334155', label: 'Web (Móvil)', Icon: Globe };
  return { bg: '#3b82f6', label: 'Web (Desktop)', Icon: Globe };
};
const formatAccurateOfflineDistance = (lastSeen?: string, nowMs = Date.now()) => {
  if (!lastSeen) return 'Sin actividad';
  const parsed = Date.parse(lastSeen);
  if (!parsed) return 'Sin actividad';
  const diffMs = Math.max(0, nowMs - parsed);
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 60) return `hace ${Math.max(1, totalMinutes)} min`;
  const totalHours = Math.floor(diffMs / 3600000);
  if (totalHours < 24) return `hace ${totalHours} h`;
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (totalHours < 72) return remHours > 0 ? `hace ${days}d ${remHours}h` : `hace ${days} días`;
  return `hace ${days} días`;
};
const filterField = { flexBasis: '46%' as const, flexGrow: 1 };

type AnalyticsBucket = { label: string; newUsers: number; activeUsers: number; sessions: number; workouts: number; appMinutes: number; weekKey?: string; date?: string };
type LiveWorkoutEntry = {
  userId: number;
  routineName?: string | null;
  startedAt?: string | number | null;
  updatedAt?: number | null;
  isPaused?: boolean;
  inBackground?: boolean;
};

const formatLiveElapsed = (startedAt?: string | number | null, nowMs = Date.now()) => {
  if (!startedAt) return 'Recién empezado';
  const startMs = typeof startedAt === 'number' ? startedAt : Date.parse(startedAt);
  if (!Number.isFinite(startMs) || startMs <= 0) return 'Recién empezado';
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  if (totalSec < 60) return `Hace ${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins < 60) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${String(remMins).padStart(2, '0')}m`;
};
type AnalyticsData = {
  summary: {
    totalUsers: number; regularUsers: number; verifiedUsers: number; verificationRate: number;
    onlineNow: number; trainingNow?: number; active24h: number; active7d: number; active30d: number; activeSessions: number;
    totalAppMinutes: number; totalWorkoutMinutes: number; avgAppMinutesPerActiveUser: number;
  };
  liveWorkouts?: LiveWorkoutEntry[];
  weeklyVolume: AnalyticsBucket[];
  dailyVolume: AnalyticsBucket[];
  platforms: { platform: string; label: string; users: number; sessions: number; appMinutes: number }[];
};
type UsersPayload = { users: AdminUser[]; analytics: AnalyticsData | null };
const loadUsersPayload = async (): Promise<UsersPayload> => {
  const [users, analytics] = await Promise.all([
    getAllUsers(),
    getUserAnalytics().catch(() => null),
  ]);
  return { users: Array.isArray(users) ? users : [], analytics };
};
const formatDurationShort = (minutes?: number) => {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h >= 100 ? `${h}h` : m > 0 ? `${h}h ${m}m` : `${h}h`;
};

export default function AdminUsers() {
  return <>
    <AdminSystemBar />
    <AdminLoad<UsersPayload> load={loadUsersPayload} refreshMs={30000} realtimeEvent="admin-users-updated">
      {(payload, reload) => <UserDirectory users={payload.users} analytics={payload.analytics} reload={reload} />}
    </AdminLoad>
  </>;
}

function UserDirectory({ users, analytics, reload }: { users: AdminUser[]; analytics: AnalyticsData | null; reload: () => void }) {
  const colors = useAppColors();
  const currentUser = useAppStore(state => state.userProfile);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [role, setRole] = useState('all');
  const [device, setDevice] = useState('all');
  const [versionFilter, setVersionFilter] = useState('all');
  const [sort, setSort] = useState('activity');
  const [period, setPeriod] = useState<number>(30);
  const [now] = useState(Date.now);
  const [level, setLevel] = useState<number>(0);
  const [stage, setStage] = useState('all');
  const [consentFilter, setConsentFilter] = useState('all');
  const [christmasFilter, setChristmasFilter] = useState<'all' | 'has' | 'claimed' | 'none'>('all');
  const [verificationFilter, setVerificationFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [timeframe, setTimeframe] = useState<'weekly' | 'daily'>(() => {
    try {
      const saved = localStorage.getItem('pfg_admin_analytics_timeframe');
      return saved === 'daily' || saved === 'weekly' ? saved : 'weekly';
    } catch {
      return 'weekly';
    }
  });
  useEffect(() => {
    try { localStorage.setItem('pfg_admin_analytics_timeframe', timeframe); } catch {}
  }, [timeframe]);
  const [chartSelectedIdx, setChartSelectedIdx] = useState<number | null>(null);
  const [showFunnel, setShowFunnel] = useState(false);
  const [showConsents, setShowConsents] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showPlatforms, setShowPlatforms] = useState(false);
  const [showAnalyticsGuide, setShowAnalyticsGuide] = useState(false);
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());
  const [liveWorkoutsOverride, setLiveWorkoutsOverride] = useState<{ count: number; users: LiveWorkoutEntry[] } | null>(null);

  useEffect(() => {
    if (!showLiveModal) return;
    setLiveNowMs(Date.now());
    const t = setInterval(() => setLiveNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [showLiveModal]);
  const [editor, setEditor] = useState<{ user?: AdminUser; photo?: boolean } | null>(null);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('admin-live-workouts', (payload?: { count?: number; users?: LiveWorkoutEntry[] }) => {
      if (!payload || !Array.isArray(payload.users)) return;
      setLiveWorkoutsOverride({
        count: Number(payload.count ?? payload.users.length) || 0,
        users: payload.users,
      });
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (analytics?.liveWorkouts) {
      setLiveWorkoutsOverride(null);
    }
  }, [analytics?.liveWorkouts]);
  const [detailTarget, setDetailTarget] = useState<{ user: AdminUser; tab: UserDetailTabId } | null>(null);
  const { busy, run } = useAdminAction();
  const regularUsers = useMemo(
    () => users.filter(user => !['admin', 'trainer', 'entrenador'].includes(user.role)),
    [users]
  );
  const consentStats = useMemo(() => {
    const total = regularUsers.length;
    const voluntaryAny = regularUsers.filter(u => Boolean(u.hasVoluntaryPush) || Boolean(u.hasVoluntaryEmail)).length;
    const voluntaryPush = regularUsers.filter(u => Boolean(u.hasVoluntaryPush)).length;
    const voluntaryPushWithDevice = regularUsers.filter(u => Boolean(u.hasVoluntaryPush) && Number(u.pushSubCount || 0) > 0).length;
    const voluntaryEmail = regularUsers.filter(u => Boolean(u.hasVoluntaryEmail)).length;
    const voluntaryTrainingEmail = regularUsers.filter(u => Boolean(u.hasTrainingEmail)).length;
    const onlyMandatory = regularUsers.filter(u => !u.hasVoluntaryPush && !u.hasVoluntaryEmail).length;
    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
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
      onlyMandatory,
      onlyMandatoryPct: pct(onlyMandatory),
    };
  }, [regularUsers]);
  const funnel = useMemo(
    () => regularUsers.filter(user => !period || dateValue(user.createdAt) >= now - period * 86_400_000),
    [regularUsers, period, now]
  );
  const funnelUsers = useMemo(() => new Set(funnel.map(user => user.id)), [funnel]);
  const stages: Record<string, (user: AdminUser) => boolean> = useMemo(() => ({
    profile: user => !user.goal || !(user.height || user.age),
    routine: user => !user.routineCount,
    workout: user => !user.workoutCount,
    second: user => user.workoutCount === 1,
    nutrition: user => !user.nutritionCount,
  }), []);
  const steps = useMemo(() => [
    { id: 'profile', label: 'Perfil físico', detail: 'Completaron su perfil', color: '#0ea5e9', count: funnel.filter(user => !stages.profile(user)).length },
    { id: 'routine', label: '1ª rutina', detail: 'Crearon una rutina', color: '#a855f7', count: funnel.filter(user => !stages.routine(user)).length },
    { id: 'workout', label: '1er entreno', detail: 'Registraron un entrenamiento', color: '#f59e0b', count: funnel.filter(user => !stages.workout(user)).length },
    { id: 'second', label: '2º entreno', detail: 'Volvieron a entrenar', color: '#10b981', count: funnel.filter(user => (user.workoutCount ?? 0) >= 2).length },
    { id: 'nutrition', label: '1ª comida', detail: 'Usaron el diario nutricional', color: '#ec4899', count: funnel.filter(user => !stages.nutrition(user)).length },
  ], [funnel, stages]);
  const drop = useMemo(() => steps.slice(0, 4).map((step, index) => ({
    from: index ? steps[index - 1].label : 'Registro',
    to: step.label,
    count: Math.max(0, (index ? steps[index - 1].count : funnel.length) - step.count),
  })).sort((a, b) => b.count - a.count)[0], [steps, funnel.length]);
  const { betaCount, trackedCount, versionBreakdown } = useMemo(() => {
    const versionCounts = new Map<string, number>();
    let beta = 0;
    let tracked = 0;
    for (const user of users) {
      if (user.is_beta) beta += 1;
      const primaryVersion = user.is_beta ? (user.beta_version || user.latest_app_version) : user.latest_app_version;
      if (primaryVersion) {
        tracked += 1;
        versionCounts.set(primaryVersion, (versionCounts.get(primaryVersion) ?? 0) + 1);
      }
    }
    const breakdown = Array.from(versionCounts.entries())
      .map(([version, count]) => ({ version, count }))
      .sort((a, b) => b.count - a.count || b.version.localeCompare(a.version));
    return { betaCount: beta, trackedCount: tracked, versionBreakdown: breakdown };
  }, [users]);
  const { christmasUsersCount, christmasClaimedCount, unlockCounts } = useMemo(() => {
    let xmas = 0;
    let claimed = 0;
    for (const u of users) {
      if (hasChristmasTheme(u)) xmas += 1;
      if (u.hasChristmasBadge) claimed += 1;
    }
    const counts = unlocks.map(({ label, count, icon, color }) => ({
      label,
      icon,
      color,
      value: users.filter(user => user.role === 'admin' || (user.referralCount ?? 0) >= count).length,
    }));
    return { christmasUsersCount: xmas, christmasClaimedCount: claimed, unlockCounts: counts };
  }, [users]);

  const { verifiedUsersCount, unverifiedUsersCount } = useMemo(() => {
    let verified = 0;
    let unverified = 0;
    for (const u of users) {
      if (u.is_verified) verified += 1;
      else unverified += 1;
    }
    return { verifiedUsersCount: verified, unverifiedUsersCount: unverified };
  }, [users]);

  const filtered = useMemo(() => users.filter(user => {
    const platform = user.latest_device || 'web';
    const deviceGroup = ['app', 'pwa'].includes(platform) ? 'app' : platform === 'mobile' ? 'mobile' : 'web';
    const userLevel = user.level || 1;
    const userRole = user.role === 'entrenador' ? 'trainer' : user.role;
    const userVersions = Array.isArray(user.app_versions) ? user.app_versions.filter(Boolean) : [];
    const hasVersion = Boolean(user.latest_app_version || user.beta_version || userVersions.length > 0);
    const matchesVersion =
      versionFilter === 'all' ||
      (versionFilter === 'beta' && Boolean(user.is_beta)) ||
      (versionFilter === 'stable' && hasVersion && !user.is_beta) ||
      (versionFilter === 'unknown' && !hasVersion) ||
      (versionFilter.startsWith('ver:') && (() => {
        const targetVersion = versionFilter.slice(4);
        return (
          user.latest_app_version === targetVersion ||
          user.beta_version === targetVersion ||
          userVersions.includes(targetVersion)
        );
      })());
    const matchesConsent =
      consentFilter === 'all' ||
      (consentFilter === 'voluntary_any' && (Boolean(user.hasVoluntaryPush) || Boolean(user.hasVoluntaryEmail))) ||
      (consentFilter === 'voluntary_push' && Boolean(user.hasVoluntaryPush)) ||
      (consentFilter === 'voluntary_email' && Boolean(user.hasVoluntaryEmail)) ||
      (consentFilter === 'only_mandatory' && !user.hasVoluntaryPush && !user.hasVoluntaryEmail);
    const hasChristmas = hasChristmasTheme(user);
    const matchesChristmas =
      christmasFilter === 'all' ||
      (christmasFilter === 'has' && hasChristmas) ||
      (christmasFilter === 'claimed' && Boolean(user.hasChristmasBadge)) ||
      (christmasFilter === 'none' && !hasChristmas);
    const matchesVerification =
      verificationFilter === 'all' ||
      (verificationFilter === 'verified' && Boolean(user.is_verified)) ||
      (verificationFilter === 'unverified' && !user.is_verified);
    return (role === 'all' || userRole === role) && (device === 'all' || deviceGroup === device) &&
      matchesVersion &&
      (!level || (userLevel >= level && (level === 41 || userLevel < level + 10))) &&
      (stage === 'all' || (funnelUsers.has(user.id) && stages[stage](user))) &&
      matchesConsent &&
      matchesChristmas &&
      matchesVerification &&
      adminSearch(deferredSearch, user.username, user.name, user.email);
  }).sort((a, b) => {
    if (sort === 'name') return getName(a).localeCompare(getName(b), 'es');
    if (sort === 'date') return dateValue(b.createdAt) - dateValue(a.createdAt);
    const diff = dateValue(b.lastSeen) - dateValue(a.lastSeen);
    return diff !== 0 ? diff : dateValue(b.createdAt) - dateValue(a.createdAt);
  }), [users, role, device, versionFilter, level, stage, funnelUsers, stages, consentFilter, christmasFilter, verificationFilter, deferredSearch, sort]);

  const liveUsersList = liveWorkoutsOverride?.users ?? analytics?.liveWorkouts ?? [];
  const liveUserMap = useMemo(
    () => new Map(liveUsersList.map(item => [Number(item.userId), item])),
    [liveUsersList]
  );
  const recordsKey = useMemo(
    () => JSON.stringify([deferredSearch, role, device, versionFilter, level, stage, consentFilter, christmasFilter, verificationFilter, period, sort]),
    [deferredSearch, role, device, versionFilter, level, stage, consentFilter, christmasFilter, verificationFilter, period, sort]
  );
  const summary = useMemo(() => ({
    ...(analytics?.summary ?? {
      totalUsers: users.length,
      regularUsers: regularUsers.length,
      verifiedUsers: users.filter(u => u.is_verified).length,
      verificationRate: users.length ? Math.round((users.filter(u => u.is_verified).length / users.length) * 100) : 0,
      onlineNow: users.filter(u => u.lastSeen && now - dateValue(u.lastSeen) < 5 * 60_000).length,
      trainingNow: users.filter(u => u.isTrainingNow).length,
      active24h: users.filter(u => u.lastSeen && now - dateValue(u.lastSeen) < 86_400_000).length,
      active7d: users.filter(u => u.lastSeen && now - dateValue(u.lastSeen) < 7 * 86_400_000).length,
      active30d: users.filter(u => u.lastSeen && now - dateValue(u.lastSeen) < 30 * 86_400_000).length,
      activeSessions: users.reduce((sum, u) => sum + (Number(u.sessionCount) || 0), 0),
      totalAppMinutes: users.reduce((sum, u) => sum + (Number(u.appMinutes) || 0), 0),
      totalWorkoutMinutes: users.reduce((sum, u) => sum + (Number(u.workoutMinutes) || 0), 0),
      avgAppMinutesPerActiveUser: 0,
    }),
    ...(liveWorkoutsOverride ? { trainingNow: liveWorkoutsOverride.count } : {}),
  }), [analytics?.summary, users, regularUsers.length, now, liveWorkoutsOverride]);
  const seriesData = (timeframe === 'daily' ? analytics?.dailyVolume : analytics?.weeklyVolume) ?? [];
  const platformsData = analytics?.platforms ?? [];
  const activeBarIdx = chartSelectedIdx != null && seriesData[chartSelectedIdx] ? chartSelectedIdx : Math.max(0, seriesData.length - 1);
  const activeBucket = seriesData[activeBarIdx];
  const peakUsers = Math.max(1, ...seriesData.map(b => Math.max(b.activeUsers, b.newUsers)));
  const peakMinutes = Math.max(1, ...seriesData.map(b => b.appMinutes));

  return (
    <>
      {/* KPIs en una línea horizontal scrolleable (pulsa para abrir leyenda) */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={userCardStyles.kpiStrip}>
        {[
          { label: 'Registrados', value: String(summary.totalUsers), sub: `${summary.verificationRate}% verif.`, icon: Users, color: colors.tint },
          { label: 'En línea', value: String(summary.onlineNow), sub: `24h: ${summary.active24h}`, icon: Activity, color: '#22c55e' },
          { label: 'Entrenando', value: String(summary.trainingNow || 0), sub: liveUsersList.length === 1 ? (liveUsersList[0].routineName || 'En vivo') : ((summary.trainingNow || 0) > 0 ? 'En vivo' : 'Nadie ahora'), icon: Dumbbell, color: '#f97316' },
          { label: 'Activos 7d', value: String(summary.active7d), sub: `30d: ${summary.active30d}`, icon: TrendingUp, color: '#0ea5e9' },
          { label: 'Tiempo app', value: formatDurationShort(summary.totalAppMinutes), sub: `Med ${formatDurationShort(summary.avgAppMinutesPerActiveUser)}`, icon: Clock, color: '#8b5cf6' },
          { label: 'Sesiones', value: String(summary.activeSessions), sub: `Entr ${formatDurationShort(summary.totalWorkoutMinutes)}`, icon: Layers, color: '#f59e0b' },
        ].map(({ label, value, sub, icon: KpiIcon, color }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            onPress={() => (label === 'Entrenando' ? setShowLiveModal(true) : setShowAnalyticsGuide(true))}
            style={({ pressed }) => [userCardStyles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.72 : 1 }]}
          >
            <View style={userCardStyles.kpiTop}>
              <Text numberOfLines={1} style={[userCardStyles.kpiLabel, { color: colors.textSecondary }]}>{label}</Text>
              <View style={[userCardStyles.kpiIcon, { backgroundColor: color + '22' }]}>
                <KpiIcon size={12} color={color} />
              </View>
            </View>
            <View style={userCardStyles.kpiBottom}>
              <Text numberOfLines={1} style={[userCardStyles.kpiVal, { color: colors.text }]}>{value}</Text>
              <Text numberOfLines={1} style={[userCardStyles.kpiSub, { color: colors.textSecondary }]}>{sub}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {/* Gráfica de volumen semanal / diario y tiempo en la app */}
      <AdminCard>
        <View style={styles.toggle}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AdminText strong numberOfLines={1}>Volumen y tiempo en la app</AdminText>
            <AdminText secondary numberOfLines={1}>{timeframe === 'weekly' ? 'Últimas 8 semanas · En vivo' : 'Últimos 14 días · En vivo'}</AdminText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AdminSegments options={[['weekly', 'Semanal'], ['daily', 'Diario']]} value={timeframe} onChange={v => { setTimeframe(v); setChartSelectedIdx(null); }} />
            <AdminIconButton icon={HelpCircle} label="Qué significan las métricas y colores" onPress={() => setShowAnalyticsGuide(true)} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={userCardStyles.oneLineRow}>
          <View style={userCardStyles.legendDotRow}>
            <View style={[userCardStyles.colorDot, { backgroundColor: '#0ea5e9' }]} />
            <AdminText secondary>Activos: usuarios únicos</AdminText>
          </View>
          <View style={userCardStyles.legendDotRow}>
            <View style={[userCardStyles.colorDot, { backgroundColor: '#8b5cf6' }]} />
            <AdminText secondary>Tiempo app: sesión + entreno</AdminText>
          </View>
        </ScrollView>
        {seriesData.length > 0 ? (
          <>
            <Svg width="100%" height={118} viewBox="0 0 320 118" accessibilityLabel="Gráfico de volumen de usuarios y tiempo en la app">
              {[14, 58, 102].map(y => <Line key={y} x1={10} x2={310} y1={y} y2={y} stroke={colors.border} strokeDasharray="3,3" />)}
              {seriesData.map((row, idx) => {
                const slot = 300 / seriesData.length;
                const cx = 10 + idx * slot + slot / 2;
                const barW = Math.max(3, Math.min(11, slot * 0.28));
                const hAct = Math.max(row.activeUsers > 0 ? 4 : 0, (row.activeUsers / peakUsers) * 86);
                const hMin = Math.max(row.appMinutes > 0 ? 4 : 0, (row.appMinutes / peakMinutes) * 86);
                const sel = idx === activeBarIdx;
                return (
                  <React.Fragment key={row.weekKey || row.date || idx}>
                    {hAct > 0 && <Rect x={cx - barW - 1} y={102 - hAct} width={barW} height={hAct} rx={2} fill="#0ea5e9" opacity={sel ? 1 : 0.72} onPress={() => setChartSelectedIdx(idx)} />}
                    {hMin > 0 && <Rect x={cx + 1} y={102 - hMin} width={barW} height={hMin} rx={2} fill="#8b5cf6" opacity={sel ? 1 : 0.72} onPress={() => setChartSelectedIdx(idx)} />}
                  </React.Fragment>
                );
              })}
            </Svg>
            {!!activeBucket && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={userCardStyles.oneLineRow}>
                <AdminBadge tone="accent">{activeBucket.label}</AdminBadge>
                <AdminBadge tone="blue">{`Activos: ${activeBucket.activeUsers}`}</AdminBadge>
                <AdminBadge tone="positive">{`Nuevos: ${activeBucket.newUsers}`}</AdminBadge>
                <AdminBadge tone="violet">{`App: ${formatDurationShort(activeBucket.appMinutes)}`}</AdminBadge>
                <AdminBadge tone="warning">{`Entrenos: ${activeBucket.workouts}`}</AdminBadge>
              </ScrollView>
            )}
          </>
        ) : (
          <AdminText secondary>Sin datos históricos suficientes aún.</AdminText>
        )}
        {platformsData.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={userCardStyles.oneLineRow}>
            {platformsData.map(p => (
              <AdminBadge key={p.platform} tone="neutral" singleLine>
                {`${p.label}: ${p.users}u · ${formatDurationShort(p.appMinutes)}`}
              </AdminBadge>
            ))}
          </ScrollView>
        )}
      </AdminCard>

      {/* Secciones plegables en móvil para mantener el directorio accesible */}
      <AdminCard>
        <Pressable accessibilityRole="button" onPress={() => setShowFunnel(v => !v)} style={styles.toggle}>
          <View style={userCardStyles.accordionLeft}>
            <AdminText strong numberOfLines={1}>Embudo de activación</AdminText>
            <AdminBadge tone="accent">{funnel.length} eval.</AdminBadge>
          </View>
          {showFunnel ? <ChevronUp size={17} color={colors.textSecondary} /> : <ChevronDown size={17} color={colors.textSecondary} />}
        </Pressable>
        {showFunnel && (
          <View style={{ gap: 10 }}>
            <AdminSegments options={[[7, '7 días'], [30, '30 días'], [0, 'Todo']]} value={period} onChange={setPeriod} />
            {steps.map((step, index) => {
              const percent = funnel.length ? Math.round(step.count / funnel.length * 100) : 0;
              return <View key={step.id} style={{ gap: 6 }}>
                <View style={styles.toggle}><AdminText strong>{index + 1}. {step.label}</AdminText><AdminText strong>{percent}%</AdminText></View>
                <AdminMeter label={step.label} value={percent} color={step.color} />
                <View style={styles.toggle}>
                  <View style={{ flex: 1 }}><AdminText secondary>{step.detail} · {step.count}</AdminText></View>
                  <Pressable accessibilityRole="button" onPress={() => setStage(prev => prev === step.id ? 'all' : step.id)}>
                    <AdminBadge tone={stage === step.id ? 'accent' : 'neutral'}>{funnel.filter(stages[step.id]).length} pendientes</AdminBadge>
                  </Pressable>
                </View>
              </View>;
            })}
            {drop.count > 0 && <AdminBadge tone="warning">Mayor abandono · {drop.from} → {drop.to} · {drop.count}</AdminBadge>}
            <AdminSelect label="Filtrar por etapa" options={[[ 'all', 'Todas las etapas'], ...steps.map(step => [step.id, 'Pendientes · ' + step.label] as const)]} value={stage} onChange={setStage} />
          </View>
        )}
      </AdminCard>

      <AdminCard>
        <Pressable accessibilityRole="button" onPress={() => setShowConsents(v => !v)} style={styles.toggle}>
          <View style={userCardStyles.accordionLeft}>
            <AdminText strong numberOfLines={1}>Notificaciones ({consentStats.voluntaryAnyPct}% vol.)</AdminText>
            {consentFilter !== 'ALL' && consentFilter !== 'all' && <AdminBadge tone="accent">Filtrado</AdminBadge>}
          </View>
          {showConsents ? <ChevronUp size={17} color={colors.textSecondary} /> : <ChevronDown size={17} color={colors.textSecondary} />}
        </Pressable>
        {showConsents && (
          <View style={{ gap: 10 }}>
            <AdminTiles tiles={[
              {
                label: `Con voluntarias (${consentStats.voluntaryAnyPct}%)`,
                value: consentStats.voluntaryAny,
                icon: Bell,
                detail: 'Push o Email activado · Pulsa para filtrar',
                color: '#10b981',
                onPress: () => setConsentFilter(prev => prev === 'voluntary_any' ? 'all' : 'voluntary_any'),
              },
              {
                label: `Push voluntarias (${consentStats.voluntaryPushPct}%)`,
                value: consentStats.voluntaryPush,
                icon: Smartphone,
                detail: `${consentStats.voluntaryPushWithDevice} con dispositivo push activo`,
                color: '#6366f1',
                onPress: () => setConsentFilter(prev => prev === 'voluntary_push' ? 'all' : 'voluntary_push'),
              },
              {
                label: `Email voluntarias (${consentStats.voluntaryEmailPct}%)`,
                value: consentStats.voluntaryEmail,
                icon: Mail,
                detail: `${consentStats.voluntaryTrainingEmail} autorizados entreno (Retención)`,
                color: '#0ea5e9',
                onPress: () => setConsentFilter(prev => prev === 'voluntary_email' ? 'all' : 'voluntary_email'),
              },
              {
                label: `Solo obligatorias (${consentStats.onlyMandatoryPct}%)`,
                value: consentStats.onlyMandatory,
                icon: Lock,
                detail: 'Sin avisos voluntarios Push ni Email',
                color: '#f59e0b',
                onPress: () => setConsentFilter(prev => prev === 'only_mandatory' ? 'all' : 'only_mandatory'),
              },
            ]} />
            <AdminSelect
              label="Filtrar por avisos"
              options={[
                ['all', 'Todos los avisos'],
                ['voluntary_any', 'Con voluntarias (Push/Email)'],
                ['voluntary_push', 'Push activadas'],
                ['voluntary_email', 'Email voluntario'],
                ['only_mandatory', 'Solo obligatorias'],
              ]}
              value={consentFilter}
              onChange={setConsentFilter}
            />
          </View>
        )}
      </AdminCard>

      <AdminCard>
        <Pressable accessibilityRole="button" onPress={() => setShowThemes(v => !v)} style={styles.toggle}>
          <View style={userCardStyles.accordionLeft}>
            <AdminText strong numberOfLines={1}>Temas especiales</AdminText>
            <AdminBadge tone="danger">{`Navidad ${christmasUsersCount}`}</AdminBadge>
          </View>
          {showThemes ? <ChevronUp size={17} color={colors.textSecondary} /> : <ChevronDown size={17} color={colors.textSecondary} />}
        </Pressable>
        {showThemes && (
          <View style={{ gap: 10 }}>
            <AdminTiles tiles={[
              { label: 'Navidad', value: christmasUsersCount, detail: `${christmasClaimedCount} reclamados · Pulsa para filtrar`, icon: Snowflake, color: '#e11d48', onPress: () => setChristmasFilter(prev => prev === 'has' ? 'all' : 'has') },
              ...unlockCounts,
            ]} />
            <AdminSegments
              options={[
                ['all', 'Todos'],
                ['has', `Con Navidad (${christmasUsersCount})`],
                ['claimed', `Reclamados (${christmasClaimedCount})`],
                ['none', 'Sin Navidad'],
              ]}
              value={christmasFilter}
              onChange={setChristmasFilter}
            />
          </View>
        )}
      </AdminCard>

      <AdminCard>
        <Pressable accessibilityRole="button" onPress={() => setShowVersions(v => !v)} style={styles.toggle}>
          <View style={userCardStyles.accordionLeft}>
            <AdminText strong numberOfLines={1}>Versiones y canal Beta</AdminText>
            <AdminBadge tone="warning">{`${betaCount} beta`}</AdminBadge>
          </View>
          {showVersions ? <ChevronUp size={17} color={colors.textSecondary} /> : <ChevronDown size={17} color={colors.textSecondary} />}
        </Pressable>
        {showVersions && (
          <View style={{ gap: 8 }}>
            <AdminText secondary>
              Pulsa un chip para filtrar el directorio · En Beta: {betaCount} · Detectadas: {trackedCount} · Sin versión: {Math.max(0, users.length - trackedCount)}
            </AdminText>
            <View style={userCardStyles.tags}>
              <Pressable accessibilityRole="button" onPress={() => setVersionFilter(prev => prev === 'beta' ? 'all' : 'beta')}>
                <AdminBadge tone={versionFilter === 'beta' ? 'accent' : 'warning'}>En Beta · {betaCount}</AdminBadge>
              </Pressable>
              {versionBreakdown.map(item => {
                const key = `ver:${item.version}`;
                const active = versionFilter === key;
                const isBetaVer = /(?:^|[-.])(beta|alpha|rc)(?:[.-]|\d|$)/i.test(item.version);
                return (
                  <Pressable key={item.version} accessibilityRole="button" onPress={() => setVersionFilter(prev => prev === key ? 'all' : key)}>
                    <AdminBadge tone={active ? 'accent' : isBetaVer ? 'warning' : 'blue'}>
                      {isBetaVer ? `Beta · v${item.version}` : `v${item.version}`} · {item.count}
                    </AdminBadge>
                  </Pressable>
                );
              })}
              <Pressable accessibilityRole="button" onPress={() => setVersionFilter(prev => prev === 'unknown' ? 'all' : 'unknown')}>
                <AdminBadge tone={versionFilter === 'unknown' ? 'accent' : 'neutral'}>Sin versión · {Math.max(0, users.length - trackedCount)}</AdminBadge>
              </Pressable>
              {versionFilter !== 'all' && (
                <Pressable accessibilityRole="button" onPress={() => setVersionFilter('all')}>
                  <AdminBadge tone="danger">Quitar filtro</AdminBadge>
                </Pressable>
              )}
            </View>
          </View>
        )}
      </AdminCard>

      <AdminCard>
        <Pressable accessibilityRole="button" onPress={() => setShowPlatforms(v => !v)} style={styles.toggle}>
          <AdminText strong numberOfLines={1}>Origen de conexión</AdminText>
          {showPlatforms ? <ChevronUp size={17} color={colors.textSecondary} /> : <ChevronDown size={17} color={colors.textSecondary} />}
        </Pressable>
        {showPlatforms && (
          <View style={userCardStyles.tags}>
            {(['app', 'pwa', 'mobile', 'desktop'] as const).map(key => {
              const { bg, label, Icon } = getPlatformVisual(key);
              return (
                <Pressable key={key} accessibilityRole="button" onPress={() => setDevice(prev => prev === key ? 'all' : (key === 'desktop' ? 'web' : key))} style={userCardStyles.legendItem}>
                  <View style={[userCardStyles.platformDot, { backgroundColor: bg }]}><Icon size={10} color="#fff" /></View>
                  <AdminText secondary>{label}</AdminText>
                </Pressable>
              );
            })}
          </View>
        )}
      </AdminCard>
      <AdminCard title="Gestión de usuarios">
        <View style={styles.actions}>
          <AdminButton icon={Plus} label="Crear usuario" variant="primary" onPress={() => setEditor({})} />
          <AdminIconButton icon={RefreshCw} label="Actualizar usuarios" onPress={reload} />
        </View>
        <AdminInput search label="Buscar por nombre o correo" value={search} onChangeText={setSearch} autoCapitalize="none" />
        <View style={styles.actions}>
          <View style={filterField}><AdminSelect label="Rol" options={[[ 'all', 'Todos'], ...roles, ['trainee', 'Asesoría']]} value={role} onChange={setRole} /></View>
          <View style={filterField}><AdminSelect label="Plataforma" options={[[ 'all', 'Todas'], ['app', 'App / PWA'], ['mobile', 'Web móvil'], ['web', 'Escritorio']]} value={device} onChange={setDevice} /></View>
          <View style={filterField}>
            <AdminSelect
              label="Versión"
              options={[
                ['all', 'Todas'],
                ['beta', `En Beta (${betaCount})`],
                ['stable', 'Solo estable'],
                ['unknown', 'Sin versión'],
                ...versionBreakdown.map(item => [`ver:${item.version}`, `v${item.version} (${item.count})`] as const),
              ]}
              value={versionFilter}
              onChange={setVersionFilter}
            />
          </View>
          <View style={filterField}><AdminSelect label="Nivel" options={[[0, 'Todos'], [1, '1–10'], [11, '11–20'], [21, '21–30'], [31, '31–40'], [41, '41+']]} value={level} onChange={setLevel} /></View>
          <View style={filterField}><AdminSelect label="Verificación" options={[['all', 'Todos'], ['verified', `Verificados (${verifiedUsersCount})`], ['unverified', `No verificados (${unverifiedUsersCount})`]]} value={verificationFilter} onChange={setVerificationFilter} /></View>
          <View style={filterField}><AdminSelect label="Orden" options={[[ 'activity', 'Última actividad'], ['date', 'Registro'], ['name', 'Nombre']]} value={sort} onChange={setSort} /></View>
        </View>
        <AdminBadge>{filtered.length} resultados</AdminBadge>
      </AdminCard>
      <AdminRecords key={recordsKey} pageSize={25} items={filtered} keyFor={user => String(user.id)} render={user => (
        <UserSummaryCard
          user={{
            ...user,
            isTrainingNow: liveWorkoutsOverride ? liveUserMap.has(Number(user.id)) : user.isTrainingNow,
            activeWorkoutName: liveWorkoutsOverride ? (liveUserMap.get(Number(user.id))?.routineName ?? null) : user.activeWorkoutName,
          }}
          online={now - dateValue(user.lastSeen) < 5 * 60_000}
          profileComplete={!stages.profile(user)}
          onOpenDetail={tab => setDetailTarget({ user, tab })}
          onEdit={() => setEditor({ user })} onPhoto={() => setEditor({ user, photo: true })}
          deleteDisabled={busy || String(user.id) === String(currentUser?.id)}
          onDelete={() => confirmAdmin('Eliminar usuario', `Se eliminará la cuenta de ${getName(user)}.`, () => void run(() => deleteUser(user.id), 'Usuario eliminado.', reload), 'Eliminar')} />
      )} />
      <AdminCard title="Acciones globales">
        <AdminText secondary>Restablece las animaciones de nivel vistas de todos los usuarios.</AdminText>
        <AdminButton icon={Sparkles} label="Restablecer animaciones de nivel" variant="danger" disabled={busy}
          onPress={() => confirmAdmin('Restablecer animaciones de nivel', 'Se restablecerán las animaciones de nivel de todos los usuarios.', () => void run(() => adminWrite('/admin/reset-milestones', 'POST'), 'Animaciones restablecidas.'))} />
      </AdminCard>
      {detailTarget && (
        <AdminUserDetailSheet
          user={detailTarget.user}
          initialTab={detailTarget.tab}
          onClose={() => setDetailTarget(null)}
          onEditUser={u => {
            setDetailTarget(null);
            setEditor({ user: u });
          }}
        />
      )}
      {editor && <UserEditor user={editor.user} photoOnly={editor.photo} onClose={() => { setEditor(null); if (editor.photo) reload(); }} onSave={() => { setEditor(null); reload(); }} />}
      {showLiveModal && (
        <AdminEditor
          title={`Entrenando ahora (${liveUsersList.length})`}
          onClose={() => setShowLiveModal(false)}
        >
          <AdminText secondary>
            Sesiones activas en vivo (margen de 15 min si bloquean el móvil o cambian de app).
          </AdminText>
          {liveUsersList.length === 0 ? (
            <View style={{ paddingVertical: 28, alignItems: 'center', gap: 8 }}>
              <Dumbbell size={28} color={colors.textSecondary} />
              <AdminText strong>Nadie entrenando ahora</AdminText>
              <AdminText secondary>
                Cuando un usuario inicie una rutina o cardio aparecerá aquí al instante.
              </AdminText>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {liveUsersList.map((entry) => {
                const matched = users.find(u => Number(u.id) === Number(entry.userId));
                const username = matched ? getName(matched) : `Usuario #${entry.userId}`;
                const fullName = matched?.name && matched.name !== matched.username ? matched.name : null;
                const startDate = entry.startedAt ? new Date(entry.startedAt) : null;
                const startLabel = startDate && !Number.isNaN(startDate.getTime())
                  ? startDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
                  : null;
                return (
                  <Pressable
                    key={entry.userId}
                    accessibilityRole="button"
                    onPress={() => {
                      if (matched) {
                        setShowLiveModal(false);
                        setDetailTarget({ user: matched, tab: 'profile' });
                      }
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      padding: 12,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <SocialUserAvatar user={matched || { id: entry.userId, username }} size={44} />
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text numberOfLines={1} style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>
                        {`@${username}`}{fullName ? ` (${fullName})` : ''}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Dumbbell size={12} color="#f97316" />
                        <Text numberOfLines={1} style={{ color: '#f97316', fontSize: 12.5, fontWeight: '700', flex: 1 }}>
                          {entry.routineName || 'Entrenamiento'}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Clock size={11} color={colors.textSecondary} />
                          <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '600' }}>
                            {formatLiveElapsed(entry.startedAt || entry.updatedAt, liveNowMs)}
                            {startLabel ? ` · Desde ${startLabel}` : ''}
                          </Text>
                        </View>
                        {entry.isPaused && <AdminBadge tone="warning">En pausa</AdminBadge>}
                        {!entry.isPaused && entry.inBackground && <AdminBadge tone="blue">2.º plano</AdminBadge>}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </AdminEditor>
      )}
      {showAnalyticsGuide && (
        <AdminEditor title="Qué significa cada dato y color" onClose={() => setShowAnalyticsGuide(false)}>
          <AdminText strong>Tarjetas superiores (iconos)</AdminText>
          {[
            { label: 'Registrados', desc: 'Cuentas totales creadas y % con correo/OAuth verificado.', icon: Users, color: colors.tint },
            { label: 'En línea', desc: 'Usuarios activos en los últimos 5 min; 24h indica activos hoy.', icon: Activity, color: '#22c55e' },
            { label: 'Entrenando', desc: 'Usuarios con un entrenamiento activo abierto ahora mismo; desaparece en vivo al acabar o cancelar.', icon: Dumbbell, color: '#f97316' },
            { label: 'Activos 7d', desc: 'Usuarios distintos activos en 7 días y 30 días.', icon: TrendingUp, color: '#0ea5e9' },
            { label: 'Tiempo app', desc: 'Minutos acumulados en sesiones + entrenos; Med es la media por usuario activo.', icon: Clock, color: '#8b5cf6' },
            { label: 'Sesiones', desc: 'Sesiones activas últimos 30d; Entr es el tiempo total de entrenamientos.', icon: Layers, color: '#f59e0b' },
          ].map(({ label, desc, icon: GuideIcon, color }) => (
            <View key={label} style={userCardStyles.guideRow}>
              <View style={[userCardStyles.kpiIcon, { backgroundColor: color + '22', marginTop: 2 }]}>
                <GuideIcon size={13} color={color} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AdminText strong>{label}</AdminText>
                <AdminText secondary>{desc}</AdminText>
              </View>
            </View>
          ))}
          <AdminText strong>Activos vs Registros y Reloj ⏱</AdminText>
          {[
            { label: 'Azul · Activos', desc: 'Usuarios únicos (nuevos o veteranos) que entraron, usaron sesión o entrenaron en ese periodo.', color: '#0ea5e9' },
            { label: 'Verde · Registros', desc: 'Solo cuentas nuevas creadas esa semana o día.', color: '#22c55e' },
            { label: 'Morado · Tiempo app', desc: 'Minutos en sesiones activas más duración de entrenos. En cada usuario, ⏱ indica su tiempo acumulado.', color: '#8b5cf6' },
            { label: 'Ámbar · Entrenos', desc: 'Sesiones de entrenamiento completadas.', color: '#f59e0b' },
          ].map(item => (
            <View key={item.label} style={userCardStyles.guideRow}>
              <View style={[userCardStyles.colorDot, { backgroundColor: item.color, marginTop: 5 }]} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AdminText strong>{item.label}</AdminText>
                <AdminText secondary>{item.desc}</AdminText>
              </View>
            </View>
          ))}
          <AdminButton label="Cerrar" variant="primary" onPress={() => setShowAnalyticsGuide(false)} />
        </AdminEditor>
      )}
    </>
  );
}

function UserSummaryCard({ user, online, profileComplete, onOpenDetail, onEdit, onPhoto, onDelete, deleteDisabled }: {
  user: AdminUser; online: boolean; profileComplete: boolean;
  onOpenDetail: (tab: UserDetailTabId) => void;
  onEdit: () => void; onPhoto: () => void; onDelete: () => void; deleteDisabled: boolean;
}) {
  const colors = useAppColors();
  const trainer = ['trainer', 'entrenador'].includes(user.role);
  const provider = providers.find(([field]) => user[field])?.[1];
  const device = user.latest_device ?? 'web';
  const platform = getPlatformVisual(device);
  const PlatformIcon = platform.Icon;
  const osLabel = formatOsLabel(user.latest_app_os, device);
  const verificationColor = user.is_verified ? '#166534' : '#b91c1c';
  const Verification = user.is_verified ? Check : X;
  const divider = { borderTopColor: colors.border };
  const miniBackground = { backgroundColor: colors.card, borderColor: colors.border };
  return (
    <AdminCard style={userCardStyles.card}>
      <View style={userCardStyles.header}>
        <Pressable accessibilityRole={trainer ? 'button' : undefined} accessibilityLabel={trainer ? 'Cambiar foto del entrenador' : undefined}
          disabled={!trainer} onPress={trainer ? onPhoto : undefined} style={userCardStyles.avatar}>
          <SocialUserAvatar user={user} size={42} />
          {trainer && <View pointerEvents="none" style={userCardStyles.cameraMark}><Camera size={9} color="#fff" /></View>}
          <View style={userCardStyles.avatarMarks}>
            <View accessible accessibilityLabel={'Inicio de sesión con ' + (provider ?? 'correo')} style={[userCardStyles.miniMark, miniBackground]}>
              {provider ? <Text style={[userCardStyles.provider, { color: colors.text }]}>{provider[0]}</Text> : <Mail size={9} color={colors.textSecondary} />}
            </View>
            <View accessible accessibilityLabel={platform.label} style={[userCardStyles.platformDot, { backgroundColor: platform.bg, borderColor: colors.card, borderWidth: 1 }]}>
              <PlatformIcon size={9} color="#fff" />
            </View>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Ver ficha de ${getName(user)}`} onPress={() => onOpenDetail('profile')} style={userCardStyles.identity}>
          <Text numberOfLines={1} style={[userCardStyles.name, { color: colors.text }]}>{getName(user)}</Text>
          <Text numberOfLines={1} style={[userCardStyles.smallText, { color: colors.textSecondary }]}>{user.email}</Text>
        </Pressable>
        <View style={userCardStyles.actions}>
          <AdminIconButton icon={Pencil} label="Editar usuario" onPress={onEdit} />
          <AdminIconButton icon={Trash2} label="Eliminar usuario" danger disabled={deleteDisabled} onPress={onDelete} />
        </View>
      </View>

      <View style={[userCardStyles.band, divider]}>
        <View style={userCardStyles.tags}>
          <AdminBadge tone={user.role === 'admin' ? 'accent' : trainer ? 'warning' : 'neutral'}>{roleLabel(user.role)}</AdminBadge>
          <AdminBadge>Nivel {user.level ?? 1}</AdminBadge>
          {hasChristmasTheme(user) && (
            <AdminBadge tone="danger">{user.hasChristmasBadge ? 'Navidad ✓' : 'Navidad · Auto'}</AdminBadge>
          )}
          {(user.beta_version || user.latest_app_version) && (
            <AdminBadge tone={user.is_beta ? 'warning' : 'blue'}>
              {user.is_beta
                ? `Beta · v${user.beta_version || user.latest_app_version}${osLabel ? ` · ${osLabel}` : ''}`
                : `v${user.latest_app_version}${osLabel ? ` · ${osLabel}` : ''}`}
            </AdminBadge>
          )}
          {!!user.hasVoluntaryPush && <AdminBadge tone="accent">Push ✓</AdminBadge>}
          {!!user.hasVoluntaryEmail && <AdminBadge tone="blue">Email ✓</AdminBadge>}
          {(Boolean(user.onlyMandatoryNotifications) || (!user.hasVoluntaryPush && !user.hasVoluntaryEmail)) && (
            <AdminBadge tone="neutral">Solo oblig.</AdminBadge>
          )}
        </View>
        <View accessible accessibilityLabel={user.is_verified ? 'Cuenta verificada' : 'Cuenta sin verificar'}
          style={[userCardStyles.verification, { backgroundColor: user.is_verified ? '#dcfce7' : '#fee2e2' }]}>
          <Verification color={verificationColor} size={12} strokeWidth={2.8} />
        </View>
      </View>

      <View style={[userCardStyles.band, divider]}>
        <View style={userCardStyles.dates}>
          <Text numberOfLines={1} style={[userCardStyles.smallText, { color: colors.textSecondary }]}>Registro · {adminDate(user.createdAt)}</Text>
          <View style={userCardStyles.activity}>
            <View style={[userCardStyles.statusDot, { backgroundColor: online ? colors.success : colors.textMuted }]} />
            <Text numberOfLines={1} style={[userCardStyles.smallText, { color: colors.textSecondary }]}>
              {online ? 'Online' : formatAccurateOfflineDistance(user.lastSeen)}
              {Number(user.appMinutes || 0) > 0 ? ` · ⏱ ${formatDurationShort(user.appMinutes)}` : ''}
            </Text>
            {user.isTrainingNow && <AdminBadge tone="warning" singleLine>🏋️ Entrenando</AdminBadge>}
          </View>
        </View>
        <View style={userCardStyles.referrals}>
          <View accessible accessibilityLabel={`${user.referralCount ?? 0} referidos`} style={[userCardStyles.referralCount, { backgroundColor: colors.border }]}>
            <Text style={[userCardStyles.provider, { color: colors.text }]}>{user.referralCount ?? 0}</Text>
          </View>
          {hasChristmasTheme(user) && (
            <View
              accessible
              accessibilityLabel={user.hasChristmasBadge ? 'Navidad 2026 reclamado' : 'Navidad 2026 desbloqueado'}
              style={[userCardStyles.unlock, { backgroundColor: '#e11d48', borderColor: colors.card }]}
            >
              <Snowflake color="#fff" size={10} />
            </View>
          )}
          {unlocks.filter(item => user.role === 'admin' || (user.referralCount ?? 0) >= item.count).map(({ label, icon: Icon, color }) => (
            <View accessible accessibilityLabel={label} key={label} style={[userCardStyles.unlock, { backgroundColor: color, borderColor: colors.card }]}>
              <Icon color={getContrastTextColor(color)} size={10} />
            </View>
          ))}
        </View>
      </View>

      <View style={[userCardStyles.progress, divider]}>
        {[
          { tab: 'profile' as const, label: `Perfil ${profileComplete ? '✓' : '—'}`, active: profileComplete, tone: 'positive' as const },
          { tab: 'routines' as const, label: `Rut ${user.routineCount ?? 0}`, active: Boolean(user.routineCount), tone: 'blue' as const },
          { tab: 'workouts' as const, label: `Ent ${user.workoutCount ?? 0}`, active: Boolean(user.workoutCount), tone: 'violet' as const },
          { tab: 'nutrition' as const, label: `Com ${user.nutritionCount ?? 0}`, active: Boolean(user.nutritionCount), tone: 'warning' as const },
          { tab: 'ai' as const, label: `IA ${user.aiCount ?? 0}`, active: Boolean(user.aiCount), tone: 'violet' as const },
        ].map((chip) => (
          <Pressable
            key={chip.tab}
            accessibilityRole="button"
            onPress={() => onOpenDetail(chip.tab)}
            style={userCardStyles.progressChip}
          >
            <AdminBadge singleLine tone={chip.active ? chip.tone : 'neutral'} style={userCardStyles.progressBadge}>
              {chip.label}
            </AdminBadge>
          </Pressable>
        ))}
      </View>
    </AdminCard>
  );
}

const userCardStyles = StyleSheet.create({
  card: { padding: 12, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  identity: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  smallText: { fontSize: 11, flexShrink: 1 },
  avatar: { paddingBottom: 5, paddingRight: 3 },
  avatarMarks: { position: 'absolute', right: 0, bottom: 0, flexDirection: 'row', gap: 1 },
  cameraMark: { position: 'absolute', left: 0, top: 0, width: 16, height: 16, borderRadius: 8, backgroundColor: '#c2410c', alignItems: 'center', justifyContent: 'center' },
  miniMark: { borderRadius: 9, borderWidth: 1, width: 15, height: 15, alignItems: 'center', justifyContent: 'center' },
  platformDot: { borderRadius: 9, width: 17, height: 17, alignItems: 'center', justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2 },
  provider: { fontSize: 11, fontWeight: '800', includeFontPadding: false },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  band: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, flexShrink: 1 },
  verification: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dates: { flex: 1, minWidth: 0, gap: 3 },
  activity: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusDot: { width: 5, height: 5, borderRadius: 3 },
  referrals: { flexDirection: 'row', alignItems: 'center', paddingRight: 3 },
  referralCount: { minWidth: 23, height: 23, paddingHorizontal: 4, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 3 },
  unlock: { marginRight: -3, width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  progress: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: 4 },
  progressChip: { flex: 1, minWidth: 0 },
  progressBadge: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, width: '100%' },
  kpiStrip: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  kpiCard: { minWidth: 126, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, gap: 6 },
  kpiTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  kpiLabel: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4, flexShrink: 1 },
  kpiIcon: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  kpiBottom: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  kpiVal: { fontSize: 19, fontWeight: '900', fontVariant: ['tabular-nums'] },
  kpiSub: { fontSize: 10, fontWeight: '700', flexShrink: 1 },
  oneLineRow: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: 6 },
  accordionLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  legendDotRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  colorDot: { width: 9, height: 9, borderRadius: 5 },
  guideRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
});

function UserEditor({ user, photoOnly, onClose, onSave }: { user?: AdminUser; photoOnly?: boolean; onClose: () => void; onSave: () => void }) {
  const [username, setUsername] = useState(user ? getName(user) : '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(user?.role ?? 'user');
  const [level, setLevel] = useState(String(user?.level ?? 1));
  const [verified, setVerified] = useState(Boolean(user?.is_verified));
  const [photo, setPhoto] = useState(user?.profile_image_url);
  const { busy, run } = useAdminAction();
  const self = useAppStore(state => String(state.userProfile?.id) === String(user?.id));
  const valid = username.trim() && email.includes('@') && (user && !password || password.length >= 6) &&
    (!user || (/^\d+$/.test(level) && Number(level) >= 1));
  const photoRoute = `/admin/users/${user?.id}/profile-image`;

  function save() {
    const payload = {
      username: username.trim(), email: email.trim(), is_verified: verified,
      ...(!user || user.role !== role ? { role } : {}),
      ...(password ? { password } : {}),
      ...(user && Number(level) !== (user.level ?? 1) ? { level: Number(level) } : {}),
    };
    void run(() => user ? updateUser(user.id, payload) : createUser(payload), 'Usuario guardado.', result => {
      if (self) {
        const state = useAppStore.getState();
        if (state.userProfile?.id === user?.id) state.setUserProfile({ ...state.userProfile, ...result });
      }
      onSave();
    });
  }

  function changePhoto() {
    void run(async () => {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
      if (result.canceled) return;
      const asset = result.assets[0];
      const form = new FormData();
      if (asset.file) form.append('profileImage', asset.file);
      else form.append('profileImage', { uri: asset.uri, name: asset.fileName || 'profile.jpg', type: asset.mimeType || 'image/jpeg' } as unknown as Blob);
      const saved = await adminWrite(photoRoute, 'POST', form);
      setPhoto(saved.profile_image_url);
    });
  }

  return (
    <AdminEditor title={photoOnly ? 'Foto del entrenador' : user ? 'Editar usuario' : 'Crear usuario'} onClose={onClose} busy={busy}>
      {!photoOnly && <>
      <AdminInput label="Nombre de usuario" value={username} onChangeText={setUsername} autoCapitalize="none" />
      <AdminInput label="Correo electrónico" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <AdminInput label={user ? 'Nueva contraseña (opcional)' : 'Contraseña (mínimo 6 caracteres)'} value={password} onChangeText={setPassword} secureTextEntry />
      <AdminText strong>Rol</AdminText>
      {self ? <AdminText>{roleLabel(role)}</AdminText> : <AdminChoices options={roles} value={role} onChange={setRole} />}
      {user && <AdminInput label="Nivel" value={level} onChangeText={setLevel} keyboardType="number-pad" />}
      <AdminToggle label="Cuenta verificada" value={verified} onChange={setVerified} />
      </>}
      {user && ['trainer', 'entrenador'].includes(user.role) && <>
        {!!photo && <SocialUserAvatar user={{ ...user, profile_image_url: photo }} size={64} />}
        <View style={styles.actions}>
          <AdminButton label="Cambiar foto" disabled={busy} onPress={changePhoto} />
          {!!photo && <AdminButton label="Quitar foto" disabled={busy} onPress={() => confirmAdmin('Quitar foto', 'Se eliminará la foto del entrenador.', () => void run(() => adminWrite(photoRoute, 'DELETE'), 'Foto eliminada.', () => setPhoto(undefined)))} />}
        </View>
      </>}
      {photoOnly ? <AdminButton label="Cerrar" disabled={busy} onPress={onClose} /> : <View style={styles.actions}>
        <AdminButton label="Cancelar" disabled={busy} onPress={onClose} />
        <AdminButton label={busy ? 'Guardando…' : 'Guardar'} variant="primary" disabled={!valid || busy} onPress={save} />
      </View>}
    </AdminEditor>
  );
}
