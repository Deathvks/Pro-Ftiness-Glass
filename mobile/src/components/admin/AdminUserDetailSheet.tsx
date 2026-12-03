import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Activity,
  Dumbbell,
  Pencil,
  RefreshCw,
  User as UserIcon,
  Utensils,
} from 'lucide-react-native';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { SocialUserAvatar } from '@/components/social/SocialUserAvatar';
import { useAppColors } from '@/hooks/useAppColors';
import { getThemeSurfaceMode, getUnselectedControlColors } from '@/constants/theme';
import useAppStore from '@/store/useAppStore';
import { getUserDetail } from '@/services/adminService';
import { AdminBadge, AdminIconButton } from './AdminControls';
import { AdminButton, AdminCard, AdminText, adminDate, styles as adminStyles } from './AdminUI';
import { getContrastTextColor } from '@/utils/colorUtils';

export type UserDetailTabId = 'profile' | 'routines' | 'workouts' | 'nutrition';

const GOAL_LABELS: Record<string, string> = {
  lose: 'Perder grasa',
  lose_weight: 'Perder peso',
  cut: 'Definición',
  maintain: 'Mantenerse',
  gain: 'Ganar músculo',
  gain_muscle: 'Ganar músculo',
  bulk: 'Volumen',
  recomp: 'Recomposición',
};

const GENDER_LABELS: Record<string, string> = {
  male: 'Hombre',
  female: 'Mujer',
  other: 'Otro',
};

const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Desayuno',
  lunch: 'Comida',
  dinner: 'Cena',
  snack: 'Snack',
};

const VISIBILITY_LABELS: Record<string, string> = {
  public: 'Pública',
  friends: 'Solo amigos',
  private: 'Privada',
};

const CONTEXT_LABELS: Record<string, string> = {
  coach: 'Con profesor',
  solo: 'Por mi cuenta',
  watch: 'Con reloj',
};

const OAUTH_PROVIDERS = [
  ['google_id', 'Google'],
  ['discord_id', 'Discord'],
  ['x_id', 'X'],
  ['github_id', 'GitHub'],
  ['spotify_id', 'Spotify'],
  ['facebook_id', 'Facebook'],
] as const;

const formatDateShort = (raw?: string | null) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.getTime())
    ? String(raw)
    : d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatDuration = (seconds?: number | null) => {
  const s = Math.max(0, Number(seconds) || 0);
  if (!s) return '—';
  const mins = Math.round(s / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
};

export function AdminUserDetailSheet({
  user,
  initialTab = 'profile',
  onClose,
  onEditUser,
}: {
  user: any;
  initialTab?: UserDetailTabId;
  onClose: () => void;
  onEditUser?: (u: any) => void;
}) {
  const colors = useAppColors();
  const theme = useAppStore((s) => s.theme);
  const isDark = getThemeSurfaceMode(theme) !== 'light';
  const controlColors = getUnselectedControlColors(theme);
  const contrastText = getContrastTextColor(colors.tint);

  const [activeTab, setActiveTab] = useState<UserDetailTabId>(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [user?.id, initialTab]);

  useEffect(() => {
    if (!user?.id) return undefined;
    let cancelled = false;
    setLoading(true);
    setError(null);

    getUserDetail(user.id)
      .then((res: any) => {
        if (!cancelled) {
          setDetail(res);
          setLoading(false);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err?.message || 'No se pudo cargar la ficha del usuario.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, reloadTick]);

  const mergedUser = detail?.user || user;
  const counts = {
    routines: detail?.counts?.routines ?? Number(user?.routineCount || 0),
    workouts: detail?.counts?.workouts ?? Number(user?.workoutCount || 0),
    nutrition: detail?.counts?.nutrition ?? Number(user?.nutritionCount || 0),
  };

  const nutritionByDate = useMemo(() => {
    const logs = detail?.nutritionLogs || [];
    const groups = new Map<string, any>();
    for (const item of logs) {
      const key = item.log_date || 'Sin fecha';
      if (!groups.has(key)) {
        groups.set(key, {
          date: key,
          calories: 0,
          protein: 0,
          carbs: 0,
          fats: 0,
          items: [],
        });
      }
      const g = groups.get(key);
      g.calories += Number(item.calories) || 0;
      g.protein += Number(item.protein_g) || 0;
      g.carbs += Number(item.carbs_g) || 0;
      g.fats += Number(item.fats_g) || 0;
      g.items.push(item);
    }
    const waterMap = new Map<string, number>(
      (detail?.waterLogs || []).map((w: any) => [w.log_date, Number(w.quantity_ml) || 0])
    );
    return Array.from(groups.values()).map((g) => ({
      ...g,
      waterMl: waterMap.get(g.date) ?? null,
    }));
  }, [detail]);

  if (!user) return null;

  const tabs: { id: UserDetailTabId; label: string; icon: any }[] = [
    { id: 'profile', label: 'Perfil', icon: UserIcon },
    { id: 'routines', label: `Rutinas (${counts.routines})`, icon: Dumbbell },
    { id: 'workouts', label: `Entrenos (${counts.workouts})`, icon: Activity },
    { id: 'nutrition', label: `Nutrición (${counts.nutrition})`, icon: Utensils },
  ];

  const linkedProviders = OAUTH_PROVIDERS.filter(([field]) => Boolean(mergedUser?.[field])).map(
    ([, label]) => label
  );

  return (
    <SwipeableBottomSheet
      visible
      onClose={onClose}
      scrollable
      maxHeight="92%"
      isDark={isDark}
      backgroundColor={colors.background === 'transparent' ? colors.card : colors.background}
    >
      <View style={[sheetStyles.header, { borderBottomColor: colors.border }]}>
        <View style={sheetStyles.topRow}>
          <SocialUserAvatar user={mergedUser} size={46} openStoryOnPress={false} />
          <View style={sheetStyles.identity}>
            <View style={sheetStyles.nameRow}>
              <Text numberOfLines={1} style={[sheetStyles.name, { color: colors.text }]}>
                {mergedUser?.username || mergedUser?.name || 'Usuario'}
              </Text>
              <AdminBadge tone="accent">{mergedUser?.role || 'user'}</AdminBadge>
              <AdminBadge>Lvl {mergedUser?.level || 1}</AdminBadge>
            </View>
            <Text numberOfLines={1} style={[sheetStyles.email, { color: colors.textSecondary }]}>
              {mergedUser?.email}
            </Text>
          </View>
          <View style={sheetStyles.headerActions}>
            {typeof onEditUser === 'function' && (
              <AdminIconButton icon={Pencil} label="Editar usuario" onPress={() => onEditUser(mergedUser)} />
            )}
            <LiquidCloseButton
              accessibilityLabel="Cerrar ficha"
              onPress={onClose}
              iconColor={colors.text}
              style={{ width: 40, height: 40 }}
            />
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={sheetStyles.tabsRow}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.78}
                onPress={() => setActiveTab(tab.id)}
                style={[
                  sheetStyles.tabChip,
                  {
                    backgroundColor: active ? colors.tint : controlColors.backgroundColor,
                    borderColor: active ? colors.tint : colors.border,
                  },
                ]}
              >
                <Icon size={13} color={active ? contrastText : colors.textSecondary} />
                <Text
                  numberOfLines={1}
                  style={[sheetStyles.tabText, { color: active ? contrastText : colors.text }]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={sheetStyles.body} nestedScrollEnabled>
        {loading ? (
          <View style={sheetStyles.centerBox}>
            <ActivityIndicator color={colors.tint} size="large" />
            <AdminText secondary>Cargando ficha del usuario...</AdminText>
          </View>
        ) : error ? (
          <AdminCard>
            <AdminText>{error}</AdminText>
            <AdminButton
              icon={RefreshCw}
              label="Reintentar"
              variant="primary"
              onPress={() => setReloadTick((v) => v + 1)}
            />
          </AdminCard>
        ) : activeTab === 'profile' ? (
          <View style={adminStyles.stack}>
            <AdminCard title="Perfil físico y actividad">
              <View style={sheetStyles.grid}>
                <View style={[sheetStyles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[sheetStyles.statLabel, { color: colors.textSecondary }]}>OBJETIVO</Text>
                  <Text style={[sheetStyles.statValue, { color: colors.text }]}>
                    {GOAL_LABELS[mergedUser?.goal] || mergedUser?.goal || 'Sin definir'}
                  </Text>
                </View>
                <View style={[sheetStyles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[sheetStyles.statLabel, { color: colors.textSecondary }]}>EDAD / GÉNERO</Text>
                  <Text style={[sheetStyles.statValue, { color: colors.text }]}>
                    {mergedUser?.age ? `${mergedUser.age} años` : '—'} ·{' '}
                    {GENDER_LABELS[mergedUser?.gender] || mergedUser?.gender || '—'}
                  </Text>
                </View>
                <View style={[sheetStyles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[sheetStyles.statLabel, { color: colors.textSecondary }]}>ALTURA / PESO</Text>
                  <Text style={[sheetStyles.statValue, { color: colors.text }]}>
                    {mergedUser?.height ? `${mergedUser.height} cm` : '—'} ·{' '}
                    {mergedUser?.latestWeightKg != null ? `${mergedUser.latestWeightKg} kg` : '—'}
                  </Text>
                </View>
                <View style={[sheetStyles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[sheetStyles.statLabel, { color: colors.textSecondary }]}>META KCAL / PROT</Text>
                  <Text style={[sheetStyles.statValue, { color: colors.text }]}>
                    {mergedUser?.target_calories ? `${mergedUser.target_calories} kcal` : '—'} ·{' '}
                    {mergedUser?.target_protein ? `${mergedUser.target_protein}g P` : '—'}
                  </Text>
                </View>
                <View style={[sheetStyles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[sheetStyles.statLabel, { color: colors.textSecondary }]}>RACHA / XP</Text>
                  <Text style={[sheetStyles.statValue, { color: colors.text }]}>
                    {mergedUser?.streak || 0} días · {mergedUser?.xp || 0} XP
                  </Text>
                </View>
                <View style={[sheetStyles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[sheetStyles.statLabel, { color: colors.textSecondary }]}>INVITACIONES</Text>
                  <Text style={[sheetStyles.statValue, { color: colors.text }]}>
                    {mergedUser?.referralCount || 0}
                    {mergedUser?.referral_code ? ` (${mergedUser.referral_code})` : ''}
                  </Text>
                </View>
              </View>
            </AdminCard>

            <AdminCard title="Cuenta y avisos">
              <View style={sheetStyles.badgesWrap}>
                <AdminBadge tone={mergedUser?.is_verified ? 'positive' : 'danger'}>
                  {mergedUser?.is_verified ? 'Email verificado ✓' : 'Sin verificar'}
                </AdminBadge>
                <AdminBadge tone={mergedUser?.two_factor_enabled ? 'positive' : 'neutral'}>
                  2FA {mergedUser?.two_factor_enabled ? 'Activo' : 'Off'}
                </AdminBadge>
                <AdminBadge tone={mergedUser?.is_public_profile ? 'blue' : 'neutral'}>
                  Perfil {mergedUser?.is_public_profile ? 'Público' : 'Privado'}
                </AdminBadge>
                <AdminBadge tone={mergedUser?.email_activity_notifications ? 'blue' : 'neutral'}>
                  Email actividad {mergedUser?.email_activity_notifications ? '✓' : 'No'}
                </AdminBadge>
                <AdminBadge tone={mergedUser?.email_marketing_consent ? 'warning' : 'neutral'}>
                  Email entreno {mergedUser?.email_marketing_consent ? '✓' : 'No'}
                </AdminBadge>
              </View>
              <AdminText secondary>Alta: {adminDate(mergedUser?.createdAt)}</AdminText>
              <AdminText secondary>Última vez: {adminDate(mergedUser?.lastSeen)}</AdminText>
              <AdminText secondary>
                Zona horaria: {mergedUser?.timezone || 'Europe/Madrid'}
                {mergedUser?.training_reminder_hour != null
                  ? ` · Recordatorio ${String(mergedUser.training_reminder_hour).padStart(2, '0')}:00`
                  : ''}
              </AdminText>
              {mergedUser?.trainer && (
                <AdminText secondary>
                  {mergedUser.trainer.relationship === 'assigned' ? 'Entrenador: ' : 'Consulta (lead): '}@
                  {mergedUser.trainer.username || mergedUser.trainer.name}
                </AdminText>
              )}
              {linkedProviders.length > 0 && (
                <AdminText secondary>OAuth vinculado: {linkedProviders.join(', ')}</AdminText>
              )}
            </AdminCard>

            {Array.isArray(detail?.sessions) && detail.sessions.length > 0 && (
              <AdminCard title="Dispositivos recientes">
                {detail.sessions.map((s: any, idx: number) => (
                  <View
                    key={`${s.device_type}-${s.app_version}-${idx}`}
                    style={[sheetStyles.rowItem, { borderColor: colors.border, backgroundColor: colors.card }]}
                  >
                    <View style={sheetStyles.rowLeft}>
                      <AdminText strong>{String(s.device_type || 'web').toUpperCase()}</AdminText>
                      {!!s.app_os && <AdminText secondary>{s.app_os}</AdminText>}
                      {!!s.app_version && <AdminBadge tone="accent">v{s.app_version}</AdminBadge>}
                    </View>
                    <AdminText secondary>{adminDate(s.last_active)}</AdminText>
                  </View>
                ))}
              </AdminCard>
            )}
          </View>
        ) : activeTab === 'routines' ? (
          <View style={adminStyles.stack}>
            {!detail?.routines?.length ? (
              <AdminCard>
                <AdminText secondary>Este usuario todavía no ha creado rutinas.</AdminText>
              </AdminCard>
            ) : (
              detail.routines.map((routine: any) => (
                <AdminCard key={routine.id}>
                  <View style={sheetStyles.cardTop}>
                    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                      <AdminText strong>{routine.name}</AdminText>
                      <View style={sheetStyles.badgesWrap}>
                        {!!routine.folder && <AdminBadge tone="blue">{routine.folder}</AdminBadge>}
                        {!!routine.is_trainer_template && <AdminBadge tone="warning">Plantilla Coach</AdminBadge>}
                        <AdminBadge>{VISIBILITY_LABELS[routine.visibility] || routine.visibility}</AdminBadge>
                      </View>
                      {!!routine.description && (
                        <AdminText secondary numberOfLines={2}>
                          {routine.description}
                        </AdminText>
                      )}
                    </View>
                  </View>
                  {routine.exercises?.length > 0 ? (
                    <View style={sheetStyles.subList}>
                      {routine.exercises.map((ex: any) => (
                        <View
                          key={ex.id}
                          style={[sheetStyles.rowItem, { borderColor: colors.border, backgroundColor: colors.card }]}
                        >
                          <Text numberOfLines={1} style={[sheetStyles.rowTitle, { color: colors.text }]}>
                            {ex.name}
                          </Text>
                          <Text style={[sheetStyles.rowMeta, { color: colors.textSecondary }]}>
                            {ex.sets} × {ex.reps}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <AdminText secondary>Sin ejercicios añadidos.</AdminText>
                  )}
                </AdminCard>
              ))
            )}
          </View>
        ) : activeTab === 'workouts' ? (
          <View style={adminStyles.stack}>
            {!detail?.workouts?.length ? (
              <AdminCard>
                <AdminText secondary>No hay entrenamientos registrados para este usuario.</AdminText>
              </AdminCard>
            ) : (
              detail.workouts.map((w: any) => {
                const summary = w.notesSummary;
                const isCardio = Boolean(summary?.isCardio);
                const distText =
                  summary?.distanceMeters >= 1000
                    ? `${(summary.distanceMeters / 1000).toFixed(2)} km`
                    : summary?.distanceMeters > 0
                    ? `${summary.distanceMeters} m`
                    : null;
                return (
                  <AdminCard key={w.id}>
                    <View style={sheetStyles.cardTop}>
                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <AdminText strong>{w.routine_name}</AdminText>
                        <AdminText secondary>
                          {adminDate(w.workout_date)} · {formatDuration(w.duration_seconds)}
                          {w.calories_burned ? ` · ${w.calories_burned} kcal` : ''}
                        </AdminText>
                      </View>
                      {isCardio && <AdminBadge tone="positive">Cardio</AdminBadge>}
                    </View>

                    {isCardio && (
                      <View style={sheetStyles.badgesWrap}>
                        {!!distText && <AdminBadge tone="blue">{distText}</AdminBadge>}
                        {summary?.laps > 0 && <AdminBadge tone="blue">{summary.laps} largos</AdminBadge>}
                        {!!summary?.sessionContext && (
                          <AdminBadge tone="accent">
                            {CONTEXT_LABELS[summary.sessionContext] || summary.sessionContext}
                          </AdminBadge>
                        )}
                        {summary?.rpe != null && <AdminBadge tone="warning">RPE {summary.rpe}/10</AdminBadge>}
                        {!!summary?.hasGpsRoute && <AdminBadge tone="positive">Ruta GPS</AdminBadge>}
                      </View>
                    )}

                    {!!summary?.note && <AdminText secondary>“{summary.note}”</AdminText>}
                    {!isCardio && !!summary?.text && <AdminText secondary>{summary.text}</AdminText>}

                    {w.details?.length > 0 && (
                      <View style={sheetStyles.subList}>
                        {w.details.map((det: any) => (
                          <View
                            key={det.id}
                            style={[sheetStyles.rowItem, { borderColor: colors.border, backgroundColor: colors.card }]}
                          >
                            <Text numberOfLines={1} style={[sheetStyles.rowTitle, { color: colors.text }]}>
                              {det.exercise_name}
                            </Text>
                            <Text style={[sheetStyles.rowMeta, { color: colors.textSecondary }]}>
                              {det.setsCount} ser.
                              {det.best_set_weight ? ` · ${Number(det.best_set_weight)}kg` : ''}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </AdminCard>
                );
              })
            )}
          </View>
        ) : (
          <View style={adminStyles.stack}>
            {nutritionByDate.length === 0 ? (
              <AdminCard>
                <AdminText secondary>Este usuario aún no ha registrado comidas.</AdminText>
              </AdminCard>
            ) : (
              nutritionByDate.map((day) => (
                <AdminCard key={day.date}>
                  <AdminText strong>{formatDateShort(day.date)}</AdminText>
                  <View style={sheetStyles.badgesWrap}>
                    <AdminBadge tone="warning">{Math.round(day.calories)} kcal</AdminBadge>
                    <AdminBadge tone="blue">P {Math.round(day.protein)}g</AdminBadge>
                    <AdminBadge tone="positive">C {Math.round(day.carbs)}g</AdminBadge>
                    <AdminBadge tone="violet">G {Math.round(day.fats)}g</AdminBadge>
                    {day.waterMl != null && day.waterMl > 0 && (
                      <AdminBadge tone="blue">{day.waterMl} ml</AdminBadge>
                    )}
                  </View>
                  <View style={sheetStyles.subList}>
                    {day.items.map((item: any) => (
                      <View
                        key={item.id}
                        style={[sheetStyles.rowItem, { borderColor: colors.border, backgroundColor: colors.card }]}
                      >
                        <Text numberOfLines={1} style={[sheetStyles.rowTitle, { color: colors.text }]}>
                          {(MEAL_LABELS[item.meal_type] || item.meal_type) + ': '}
                          {item.description}
                        </Text>
                        <Text style={[sheetStyles.rowMeta, { color: colors.textSecondary }]}>
                          {Math.round(Number(item.calories) || 0)} kcal
                        </Text>
                      </View>
                    ))}
                  </View>
                </AdminCard>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

const sheetStyles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 10, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  identity: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { fontSize: 17, fontWeight: '800', flexShrink: 1 },
  email: { fontSize: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2 },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tabText: { fontSize: 12, fontWeight: '800' },
  body: { padding: 16, paddingBottom: 32, gap: 12 },
  centerBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 36, gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    gap: 2,
  },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  statValue: { fontSize: 13, fontWeight: '800' },
  badgesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  subList: { gap: 6 },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 12.5, fontWeight: '700', flex: 1 },
  rowMeta: { fontSize: 11.5, fontWeight: '700', flexShrink: 0 },
});
