/* mobile/src/components/modals/MonthlyRecapModal.tsx */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { FontAwesome5 } from '@expo/vector-icons';
import {
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Quote,
  Share2,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react-native';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { UserRoleAvatarRing } from '@/components/social/SocialUserAvatar';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import apiClient, { BACKEND_BASE_URL } from '@/services/apiClient';
import { getContrastTextColor } from '@/utils/colorUtils';
import { getFunWeightComparison, getRandomQuote } from '@/utils/funStatsUtils';
import { getThemeSurfaceMode } from '@/constants/theme';

interface MonthlyRecapModalProps {
  visible: boolean;
  onClose: () => void;
}

const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const parseMonthKey = (key?: string) => {
  const [yStr, mStr] = String(key || '').split('-');
  const year = parseInt(yStr, 10) || new Date().getFullYear();
  const monthIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));
  return { year, monthIdx, short: SHORT_MONTHS[monthIdx] };
};

const formatDuration = (seconds = 0) => {
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
};

export function MonthlyRecapModal({ visible, onClose }: MonthlyRecapModalProps) {
  const { width: windowWidth } = useWindowDimensions();
  const colors = useAppColors();
  const theme = useAppStore((state: any) => state.theme) || 'oled';
  const userProfile = useAppStore((state: any) => state.userProfile || state.user);
  const isDark = getThemeSurfaceMode(theme) !== 'light';
  const contrastText = getContrastTextColor(colors.tint);

  const cardRef = useRef<any>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [showMonthGrid, setShowMonthGrid] = useState(false);
  const [recap, setRecap] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const cardWidth = Math.min(windowWidth - 40, 380);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    setErrorMsg('');
    const qs = selectedMonth ? `?month=${encodeURIComponent(selectedMonth)}` : '';
    apiClient(`/gamification/monthly-recap${qs}`)
      .then((res: any) => {
        if (!active) return;
        setRecap(res);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg('No pudimos cargar tu resumen mensual ahora mismo.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, selectedMonth]);

  const rawImage = userProfile?.profile_image_url || userProfile?.profile_image;
  const avatarUrl = rawImage
    ? rawImage.startsWith('http')
      ? rawImage
      : `${BACKEND_BASE_URL}${rawImage}`
    : null;
  const username = userProfile?.username || 'Atleta';

  const weightComp = useMemo(
    () => (recap?.totalVolume > 0 ? getFunWeightComparison(recap.totalVolume) : null),
    [recap?.totalVolume]
  );
  const quote = useMemo(() => getRandomQuote(), [recap?.monthKey, visible]);

  const handleShare = async () => {
    if (!cardRef.current || sharing || !recap) return;
    setSharing(true);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: `Wrapped ${recap.monthLabel}`,
        });
      } else {
        Alert.alert('Compartir no disponible', 'Tu dispositivo no soporta compartir imágenes directamente.');
      }
    } catch {
      Alert.alert('Error', 'No se pudo generar la imagen para compartir.');
    } finally {
      setSharing(false);
    }
  };

  const months: Array<{ key: string; label: string }> = Array.isArray(recap?.availableMonths)
    ? recap.availableMonths
    : [];

  const activeMonthKey = selectedMonth || recap?.monthKey || months[0]?.key;
  const activeMonthIdx = Math.max(0, months.findIndex((m) => m.key === activeMonthKey));
  const activeMonth = months[activeMonthIdx] || months[0];
  const canGoPrev = activeMonthIdx < months.length - 1;
  const canGoNext = activeMonthIdx > 0;

  const groupedByYear = useMemo(() => {
    const map = new Map<number, Array<{ key: string; label: string; monthIdx: number; short: string }>>();
    for (const m of months) {
      const { year, monthIdx, short } = parseMonthKey(m.key);
      if (!map.has(year)) map.set(year, []);
      map.get(year)!.push({ ...m, monthIdx, short });
    }
    return [...map.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, items]) => ({
        year,
        items: items.sort((a, b) => a.monthIdx - b.monthIdx),
      }));
  }, [months]);

  return (
    <SwipeableBottomSheet
      visible={visible}
      onClose={onClose}
      scrollable
      maxHeight="92%"
      isDark={isDark}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.headerIcon, { backgroundColor: colors.tint + '1c' }]}>
            <FontAwesome5 name="chart-bar" size={17} color={colors.tint} solid />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Wrapped Mensual</Text>
            <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
              {recap?.monthLabel || 'Tu progreso del mes listo para compartir'}
            </Text>
          </View>
        </View>
        <LiquidCloseButton
          accessibilityLabel="Cerrar"
          onPress={onClose}
          iconColor={colors.text}
          style={styles.closeBtn}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {months.length > 1 && activeMonth && (
          <View style={{ width: cardWidth, marginBottom: 14, gap: 10 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 4,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
              }}
            >
              <TouchableOpacity
                disabled={!canGoPrev}
                onPress={() => {
                  const target = months[activeMonthIdx + 1];
                  if (target) setSelectedMonth(target.key);
                }}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: canGoPrev ? 1 : 0.3,
                }}
              >
                <ChevronLeft size={18} color={colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setShowMonthGrid((v) => !v)}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  height: 34,
                  paddingHorizontal: 10,
                }}
              >
                <CalendarDays size={14} color={colors.tint} />
                <Text numberOfLines={1} style={{ color: colors.text, fontSize: 12.5, fontWeight: '800', letterSpacing: 0.4 }}>
                  {activeMonth.label}
                </Text>
                <ChevronDown
                  size={15}
                  color={colors.textSecondary}
                  style={{ transform: [{ rotate: showMonthGrid ? '180deg' : '0deg' }] }}
                />
              </TouchableOpacity>

              <TouchableOpacity
                disabled={!canGoNext}
                onPress={() => {
                  const target = months[activeMonthIdx - 1];
                  if (target) setSelectedMonth(target.key);
                }}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: canGoNext ? 1 : 0.3,
                }}
              >
                <ChevronRight size={18} color={colors.text} />
              </TouchableOpacity>
            </View>

            {showMonthGrid && (
              <View
                style={{
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                  padding: 12,
                  gap: 10,
                }}
              >
                {groupedByYear.map(({ year, items }) => (
                  <View key={year} style={{ gap: 6 }}>
                    <Text style={{ color: colors.textSecondary, fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>
                      {year}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {items.map((m) => {
                        const active = m.key === activeMonthKey;
                        return (
                          <TouchableOpacity
                            key={m.key}
                            onPress={() => {
                              setSelectedMonth(m.key);
                              setShowMonthGrid(false);
                            }}
                            style={{
                              width: '23%',
                              paddingVertical: 8,
                              borderRadius: 10,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: active
                                ? colors.tint
                                : isDark
                                ? 'rgba(255,255,255,0.08)'
                                : 'rgba(0,0,0,0.05)',
                            }}
                          >
                            <Text style={{ color: active ? contrastText : colors.text, fontSize: 12, fontWeight: '800' }}>
                              {m.short}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {loading && !recap ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.tint} />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>
              Preparando tu resumen mensual...
            </Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateBox}>
            <Text style={[styles.stateText, { color: '#ef4444' }]}>{errorMsg}</Text>
          </View>
        ) : recap ? (
          <>
            <View
              ref={cardRef}
              collapsable={false}
              style={[styles.wrappedCard, { width: cardWidth }]}
            >
              <LinearGradient
                colors={['#11152c', '#070812', '#0b1e1b']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />

              <View style={styles.cardTop}>
                <View style={styles.brandBlock}>
                  <Text style={styles.brandName}>Pro Fitness Glass</Text>
                  <Text style={styles.brandTag}>WRAPPED MENSUAL</Text>
                </View>
                <View style={styles.monthBadge}>
                  <Text style={styles.monthBadgeText}>{recap.monthLabel}</Text>
                </View>
              </View>

              <View style={styles.athleteRow}>
                {avatarUrl ? (
                  <UserRoleAvatarRing user={userProfile} size={46}>
                    <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
                  </UserRoleAvatarRing>
                ) : (
                  <View style={styles.avatarFallback}>
                    <User size={22} color="#e2e8f0" />
                  </View>
                )}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.athleteCaption}>TU MES EN NÚMEROS</Text>
                  <Text numberOfLines={1} style={styles.athleteName}>
                    {`@${username}`}
                  </Text>
                </View>
              </View>

              <View style={styles.volumeHero}>
                <Text style={styles.volumeEyebrow}>VOLUMEN TOTAL MOVIDO</Text>
                <Text style={styles.volumeValue}>
                  {`${Number(recap.totalVolume || 0).toLocaleString('es-ES')} `}
                  <Text style={styles.volumeUnit}>kg</Text>
                </Text>
                {weightComp && (
                  <Text style={styles.volumeComp}>
                    {typeof weightComp === 'string' ? weightComp : weightComp.text}
                  </Text>
                )}
              </View>

              <View style={styles.metricsGrid}>
                <View style={styles.metricTile}>
                  <Dumbbell size={14} color="#a5b4fc" />
                  <Text style={styles.metricVal}>{recap.totalWorkouts}</Text>
                  <Text style={styles.metricLbl}>{`${recap.activeDays} días activos`}</Text>
                </View>
                <View style={styles.metricTile}>
                  <CalendarCheck size={14} color="#6ee7b7" />
                  <Text style={styles.metricVal}>{`${recap.consistencyPct}%`}</Text>
                  <Text style={styles.metricLbl}>constancia</Text>
                </View>
                <View style={styles.metricTile}>
                  <Clock size={14} color="#7dd3fc" />
                  <Text style={styles.metricValSmall}>{formatDuration(recap.totalDuration)}</Text>
                  <Text style={styles.metricLbl}>tiempo activo</Text>
                </View>
                <View style={styles.metricTile}>
                  <Flame size={14} color="#fdba74" />
                  <Text style={styles.metricValSmall}>
                    {Number(recap.totalCalories || 0).toLocaleString('es-ES')}
                  </Text>
                  <Text style={styles.metricLbl}>kcal quemadas</Text>
                </View>
              </View>

              {recap.topImproved && (
                <View style={styles.highlightGreen}>
                  <TrendingUp size={16} color="#6ee7b7" />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.highlightGreenEyebrow}>MAYOR PROGRESIÓN</Text>
                    <Text numberOfLines={1} style={styles.highlightTitle}>
                      {recap.topImproved.exerciseName}
                    </Text>
                  </View>
                  <View style={styles.deltaChipGreen}>
                    <Text style={styles.deltaChipText}>{recap.topImproved.deltaLabel}</Text>
                  </View>
                </View>
              )}

              {recap.bestPr && (
                <View style={styles.highlightAmber}>
                  <Trophy size={16} color="#fcd34d" />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.highlightAmberEyebrow}>MEJOR MARCA DEL MES</Text>
                    <Text numberOfLines={1} style={styles.highlightTitle}>
                      {recap.bestPr.exerciseName}
                    </Text>
                  </View>
                  <View style={styles.deltaChipAmber}>
                    <Text style={styles.deltaChipText}>{recap.bestPr.weightLabel}</Text>
                  </View>
                </View>
              )}

              <View style={styles.cardFooter}>
                <Quote size={13} color="#818cf8" />
                <Text style={styles.quoteText} numberOfLines={2}>
                  {quote}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              disabled={sharing || recap.totalWorkouts === 0}
              onPress={handleShare}
              style={[
                styles.shareBtn,
                {
                  width: cardWidth,
                  backgroundColor: colors.tint,
                  opacity: sharing || recap.totalWorkouts === 0 ? 0.55 : 1,
                },
              ]}
            >
              {sharing ? (
                <ActivityIndicator size="small" color={contrastText} />
              ) : (
                <>
                  <Share2 size={16} color={contrastText} />
                  <Text style={[styles.shareBtnText, { color: contrastText }]}>
                    {recap.totalWorkouts === 0
                      ? 'Entrena este mes para compartir'
                      : 'Compartir Wrapped Mensual'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </>
        ) : null}
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    minWidth: 0,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 14,
  },
  monthStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  monthChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  monthChipText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  stateBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  stateText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  wrappedCard: {
    borderRadius: 26,
    overflow: 'hidden',
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandBlock: {
    gap: 1,
  },
  brandName: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '900',
  },
  brandTag: {
    color: '#a5b4fc',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  monthBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.11)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  monthBadgeText: {
    color: '#f8fafc',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  athleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarImg: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  avatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  athleteCaption: {
    color: 'rgba(255,255,255,0.58)',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  athleteName: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
  },
  volumeHero: {
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 15,
    gap: 4,
  },
  volumeEyebrow: {
    color: '#6ee7b7',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  volumeValue: {
    color: '#ffffff',
    fontSize: 34,
    fontWeight: '900',
    lineHeight: 38,
  },
  volumeUnit: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '800',
  },
  volumeComp: {
    color: '#c7d2fe',
    fontSize: 11.5,
    fontWeight: '700',
    lineHeight: 16,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  metricTile: {
    width: '48.6%',
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    padding: 11,
    gap: 2,
  },
  metricVal: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 2,
  },
  metricValSmall: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 2,
  },
  metricLbl: {
    color: 'rgba(255,255,255,0.58)',
    fontSize: 10.5,
    fontWeight: '600',
  },
  highlightGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(16,185,129,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(110,231,183,0.32)',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  highlightGreenEyebrow: {
    color: '#6ee7b7',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  highlightAmber: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(245,158,11,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.32)',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  highlightAmberEyebrow: {
    color: '#fcd34d',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  highlightTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  deltaChipGreen: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    backgroundColor: '#34d399',
  },
  deltaChipAmber: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    backgroundColor: '#fbbf24',
  },
  deltaChipText: {
    color: '#0f172a',
    fontSize: 10.5,
    fontWeight: '900',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.10)',
  },
  quoteText: {
    flex: 1,
    color: 'rgba(255,255,255,0.68)',
    fontSize: 10.5,
    fontStyle: 'italic',
    lineHeight: 14,
  },
  shareBtn: {
    minHeight: 48,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '900',
  },
});

export default MonthlyRecapModal;
