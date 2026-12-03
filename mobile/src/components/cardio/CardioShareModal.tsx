import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Share2 } from 'lucide-react-native';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { getContrastTextColor } from '@/utils/routineHelpers';
import {
  formatDurationShort,
  formatSpeedKmh,
  type NormalizedCardioSession,
} from '@/utils/cardioAnalytics';

function buildSvgRouteGeometry(path: [number, number][], width = 280, height = 140, padding = 16) {
  if (!Array.isArray(path) || path.length < 2) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  path.forEach(([lat, lng]) => {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  });
  const latSpan = Math.max(0.0002, maxLat - minLat);
  const lngSpan = Math.max(0.0002, maxLng - minLng);
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;
  const scale = Math.min(innerW / lngSpan, innerH / latSpan);
  const offsetX = padding + (innerW - lngSpan * scale) / 2;
  const offsetY = padding + (innerH - latSpan * scale) / 2;

  const coords = path.map(([lat, lng]) => {
    const x = offsetX + (lng - minLng) * scale;
    const y = offsetY + (maxLat - lat) * scale;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });

  return {
    points: coords.map(([x, y]) => `${x},${y}`).join(' '),
    start: coords[0],
    end: coords[coords.length - 1],
  };
}

export function CardioShareModal({
  session,
  onClose,
}: {
  session: NormalizedCardioSession | null;
  onClose: () => void;
}) {
  const cardRef = useRef<any>(null);
  const [busy, setBusy] = useState(false);
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const userProfile = useAppStore(state => state.userProfile);
  const primaryText = getContrastTextColor(colors.tint);

  const routeSvg = useMemo(() => (session ? buildSvgRouteGeometry(session.path) : null), [session]);

  if (!session) return null;

  const username = userProfile?.username ? `@${userProfile.username}` : userProfile?.name || 'Atleta';
  const dateText = session.date
    ? session.date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
    : '';

  const primaryLabel =
    session.discipline === 'mind' || session.discipline === 'hiit'
      ? 'Duración'
      : session.distanceMeters > 0
      ? 'Distancia'
      : 'Duración';
  const primaryVal =
    session.discipline === 'mind' || session.discipline === 'hiit'
      ? formatDurationShort(session.durationSeconds)
      : session.distanceLabel;

  const secondaryLabel =
    session.discipline === 'cycling' && session.avgSpeedKmh > 0
      ? 'Vel. media'
      : session.discipline === 'swimming'
      ? 'Ritmo /100m'
      : session.paceSecPerKm > 0
      ? 'Ritmo'
      : session.boxingRounds > 0
      ? 'Asaltos'
      : session.intervalRounds > 0
      ? 'Rondas'
      : session.sessionFocus
      ? 'Enfoque'
      : session.rpe > 0
      ? 'Esfuerzo'
      : 'Calorías';

  const secondaryVal =
    session.discipline === 'cycling' && session.avgSpeedKmh > 0
      ? formatSpeedKmh(session.avgSpeedKmh)
      : session.discipline === 'swimming'
      ? session.swimPaceLabel || '—'
      : session.paceSecPerKm > 0
      ? session.paceLabel
      : session.boxingRounds > 0
      ? `${session.boxingRounds}×${session.boxingRoundMin || 3}m`
      : session.intervalRounds > 0
      ? `${session.intervalRounds} r.`
      : session.sessionFocus
      ? session.sessionFocus
      : session.rpe > 0
      ? `${session.rpe}/10`
      : `${session.calories} kcal`;

  const thirdLabel = primaryLabel === 'Duración' ? 'Calorías' : 'Tiempo';
  const thirdVal =
    primaryLabel === 'Duración'
      ? `${session.calories} kcal`
      : formatDurationShort(session.durationSeconds);

  const handleShare = async () => {
    if (!cardRef.current || busy) return;
    setBusy(true);
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'Compartir sesión cardio',
          UTI: 'public.png',
        });
      } else {
        Alert.alert('Compartir', 'No disponible en este dispositivo.');
      }
    } catch {
      Alert.alert('Error', 'No se pudo generar la tarjeta para compartir.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SwipeableBottomSheet visible onClose={onClose} scrollable isDark={isDark} backgroundColor={colors.card}>
      <View style={styles.sheet}>
        <View style={styles.topRow}>
          <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={1}>
            Compartir sesión
          </Text>
          <LiquidCloseButton onPress={onClose} accessibilityLabel="Cerrar" iconColor={colors.textSecondary} style={styles.closeBtn} />
        </View>

        <View ref={cardRef} collapsable={false} style={styles.card}>
          <LinearGradient
            colors={['#0b1220', '#111827', '#090d16']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.cardHeader}>
            <Text style={styles.brand}>PRO FITNESS GLASS</Text>
            <Text style={styles.date}>{dateText}</Text>
          </View>

          <Text style={[styles.handle, { color: colors.tint }]} numberOfLines={1}>
            {username}
          </Text>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {session.name}
          </Text>

          {routeSvg ? (
            <View style={styles.mapBox}>
              <Svg width="100%" height={140} viewBox="0 0 280 140">
                <Polyline
                  points={routeSvg.points}
                  fill="none"
                  stroke={colors.tint}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Circle cx={routeSvg.start[0]} cy={routeSvg.start[1]} r={5} fill="#38bdf8" />
                <Circle cx={routeSvg.end[0]} cy={routeSvg.end[1]} r={5.5} fill={colors.tint} stroke="#fff" strokeWidth={2} />
              </Svg>
            </View>
          ) : (
            <View style={styles.heroStatBox}>
              {session.sessionContextLabel ? (
                <Text style={{ fontSize: 10, fontWeight: '900', color: colors.tint, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 }} numberOfLines={1}>
                  {session.sessionContextLabel} · {primaryLabel.toUpperCase()}
                </Text>
              ) : (
                <Text style={styles.heroStatLabel} numberOfLines={1}>{primaryLabel.toUpperCase()}</Text>
              )}
              <Text style={[styles.heroStatVal, { color: colors.tint }]} numberOfLines={1}>{primaryVal}</Text>
              {session.summaryBadges?.length > 0 ? (
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, paddingHorizontal: 10, flexWrap: 'nowrap', overflow: 'hidden' }}>
                  {session.summaryBadges.slice(0, 3).map((b, i) => (
                    <View key={i} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' }}>
                      <Text style={{ fontSize: 9.5, fontWeight: '800', color: 'rgba(255,255,255,0.85)' }} numberOfLines={1}>{b}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {session.userNote ? (
                <Text style={{ fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.72)', marginTop: 6, paddingHorizontal: 14 }} numberOfLines={1}>
                  “{session.userNote}”
                </Text>
              ) : null}
            </View>
          )}

          <View style={styles.metricsRow}>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel} numberOfLines={1}>
                {primaryLabel}
              </Text>
              <Text style={styles.metricVal} numberOfLines={1}>
                {primaryVal}
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel} numberOfLines={1}>
                {secondaryLabel}
              </Text>
              <Text style={[styles.metricVal, { color: colors.tint }]} numberOfLines={1}>
                {secondaryVal}
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel} numberOfLines={1}>
                {thirdLabel}
              </Text>
              <Text style={styles.metricVal} numberOfLines={1}>
                {thirdVal}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => void handleShare()}
          disabled={busy}
          activeOpacity={0.82}
          style={[styles.shareBtn, { backgroundColor: colors.tint, opacity: busy ? 0.65 : 1 }]}
        >
          {busy ? <ActivityIndicator color={primaryText} /> : <Share2 size={17} color={primaryText} />}
          <Text style={[styles.shareBtnText, { color: primaryText }]}>Compartir tarjeta</Text>
        </TouchableOpacity>
      </View>
    </SwipeableBottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { width: '100%', paddingHorizontal: 18, paddingBottom: 14, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', flex: 1 },
  closeBtn: { width: 36, height: 36 },
  card: {
    borderRadius: 26,
    padding: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  brand: { fontSize: 10.5, fontWeight: '900', letterSpacing: 1, color: 'rgba(255,255,255,0.75)' },
  date: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.55)' },
  handle: { fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase' },
  sessionTitle: { fontSize: 20, fontWeight: '900', color: '#fff', marginTop: 2 },
  mapBox: {
    marginVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: 6,
  },
  heroStatBox: {
    marginVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 20,
    alignItems: 'center',
  },
  heroStatLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1, color: 'rgba(255,255,255,0.55)' },
  heroStatVal: { fontSize: 32, fontWeight: '900', marginTop: 4 },
  metricsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  metricCell: { flex: 1, alignItems: 'center', minWidth: 0 },
  metricLabel: { fontSize: 9.5, fontWeight: '700', textTransform: 'uppercase', color: 'rgba(255,255,255,0.58)' },
  metricVal: { fontSize: 13, fontWeight: '900', color: '#fff', marginTop: 2 },
  shareBtn: {
    minHeight: 50,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareBtnText: { fontSize: 15, fontWeight: '800' },
});
