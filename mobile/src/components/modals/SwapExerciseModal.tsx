/* mobile/src/components/modals/SwapExerciseModal.tsx */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AlertCircle, ArrowLeft, Dumbbell, Info, Repeat, Search, Zap } from 'lucide-react-native';
import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { getContrastTextColor } from '@/utils/colorUtils';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { LiquidGlassSlidingTabs } from '@/components/ui/LiquidGlassSlidingTabs';
import { swapExerciseWithAI } from '@/services/aiService';
import { BACKEND_BASE_URL } from '@/services/apiClient';

interface SwapExerciseModalProps {
  visible: boolean;
  exercise: any;
  onClose: () => void;
  onSelectAlternative: (alt: any) => void;
  onOpenManualSearch: () => void;
}

const EQUIPMENT_ITEMS = [
  { key: 'any', label: 'Cualquiera' },
  { key: 'dumbbells', label: 'Mancuernas' },
  { key: 'bodyweight', label: 'Corporal' },
];

const resolveMedia = (raw?: string | null) => {
  if (!raw) return null;
  if (raw.startsWith('http') || raw.startsWith('data:')) return raw;
  const host = (BACKEND_BASE_URL || 'https://api.profitnessglass.es').replace(/\/+$/, '');
  return `${host}${raw.startsWith('/') ? '' : '/'}${raw}`;
};

export function SwapExerciseModal({
  visible,
  exercise,
  onClose,
  onSelectAlternative,
  onOpenManualSearch,
}: SwapExerciseModalProps) {
  const theme = useAppStore((state: any) => state.theme) || 'oled';
  const colors = useAppColors();
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const contrastText = getContrastTextColor(colors.tint);

  const [equipment, setEquipment] = useState('any');
  const [showInfo, setShowInfo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alternatives, setAlternatives] = useState<any[]>([]);
  const [cached, setCached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setShowInfo(false);
      setEquipment('any');
    }
  }, [visible, exercise?.id, exercise?.name]);

  useEffect(() => {
    if (!visible || !exercise) return undefined;
    let active = true;
    setLoading(true);
    setError(null);
    setAlternatives([]);

    swapExerciseWithAI({
      exerciseId: exercise.exercise_list_id || exercise.id || null,
      exerciseName: exercise.name || '',
      muscleGroup: exercise.muscle_group || exercise.target || '',
      equipment,
    })
      .then((res: any) => {
        if (!active) return;
        setAlternatives(Array.isArray(res?.alternatives) ? res.alternatives : []);
        setCached(Boolean(res?.cached));
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err?.response?.data?.error || err?.message || 'No se pudieron obtener alternativas.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [visible, exercise, equipment]);

  const surfaceSubtle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)';
  const borderColor = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.10)';

  return (
    <SwipeableBottomSheet
      scrollable
      visible={visible && Boolean(exercise)}
      onClose={onClose}
      isDark={isDark}
      backgroundColor={colors.card}
      maxHeight="88%"
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: borderColor }]}>
        <View style={styles.headerLeft}>
          {showInfo ? (
            <TouchableOpacity
              onPress={() => setShowInfo(false)}
              style={[styles.iconBadge, { backgroundColor: surfaceSubtle, borderColor, borderWidth: 1 }]}
            >
              <ArrowLeft size={18} color={colors.text} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.iconBadge, { backgroundColor: colors.tint }]}>
              <Repeat size={17} color={contrastText} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {showInfo ? 'Sustitutos con IA' : 'Sustituir ejercicio'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
              {showInfo ? 'Caché inteligente y alternativas reales' : exercise?.name || ''}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {!showInfo && (
            <TouchableOpacity
              onPress={() => setShowInfo(true)}
              style={[styles.roundBtn, { backgroundColor: surfaceSubtle, borderColor }]}
            >
              <Info size={17} color={colors.text} />
            </TouchableOpacity>
          )}
          <LiquidCloseButton onPress={onClose} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.body, { paddingBottom: Platform.OS === 'ios' ? 32 : 24 }]}
      >
        {showInfo ? (
          <View style={{ gap: 12 }}>
            <View style={[styles.infoCard, { backgroundColor: surfaceSubtle, borderColor }]}>
              <Dumbbell size={16} color={colors.tint} style={{ marginTop: 2 }} />
              <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                La IA propone <Text style={{ color: colors.text, fontWeight: '700' }}>3 ejercicios reales del catálogo</Text> (con imagen y vídeo) que trabajan el mismo músculo y patrón.
              </Text>
            </View>
            <View style={[styles.infoCard, { backgroundColor: surfaceSubtle, borderColor }]}>
              <Zap size={16} color="#10b981" style={{ marginTop: 2 }} />
              <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Caché 24 h: </Text>
                si esa combinación ya se consultó hace poco, sale al instante y <Text style={{ color: colors.text, fontWeight: '700' }}>no gasta tu cupo diario</Text>.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowInfo(false)}
              style={[styles.manualBtn, { backgroundColor: colors.tint, borderColor: colors.tint }]}
            >
              <Text style={{ fontSize: 14, fontWeight: '800', color: contrastText }}>Entendido</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <View style={{ gap: 6 }}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>EQUIPO DISPONIBLE</Text>
              <LiquidGlassSlidingTabs
                items={EQUIPMENT_ITEMS}
                selectedKey={equipment}
                onSelect={setEquipment}
                height={38}
              />
            </View>

            {cached && !loading && alternatives.length > 0 && (
              <View style={styles.cachedPill}>
                <Zap size={12} color="#10b981" />
                <Text style={styles.cachedText}>Al instante (caché 24 h · sin gastar cupo)</Text>
              </View>
            )}

            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.tint} />
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  Buscando alternativas equivalentes…
                </Text>
              </View>
            ) : error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={16} color="#ef4444" style={{ marginTop: 1 }} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : alternatives.length === 0 ? (
              <View style={styles.centerBox}>
                <Dumbbell size={28} color={colors.textSecondary} style={{ opacity: 0.5 }} />
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  No hay alternativas sugeridas para este filtro.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {alternatives.map((alt, idx) => {
                  const thumb = resolveMedia(alt.image_url_start || alt.image_url);
                  return (
                    <Pressable
                      key={`${alt.id || alt.exercise_list_id || alt.name}-${idx}`}
                      onPress={() => onSelectAlternative(alt)}
                      style={[styles.altCard, { backgroundColor: surfaceSubtle, borderColor }]}
                    >
                      <View style={[styles.thumbBox, { backgroundColor: colors.background, borderColor }]}>
                        {thumb ? (
                          <Image source={{ uri: thumb }} style={styles.thumbImg} resizeMode="cover" />
                        ) : (
                          <Dumbbell size={18} color={colors.textSecondary} />
                        )}
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={[styles.altName, { color: colors.text }]} numberOfLines={2}>
                          {alt.name}
                        </Text>
                        <Text style={[styles.altMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                          {[alt.muscle_group, alt.equipment].filter(Boolean).join(' · ') || 'Alternativa equivalente'}
                        </Text>
                        {!!alt.reason && (
                          <Text style={[styles.altReason, { color: colors.tint }]} numberOfLines={2}>
                            {alt.reason}
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              onPress={onOpenManualSearch}
              style={[styles.manualBtn, { backgroundColor: surfaceSubtle, borderColor }]}
            >
              <Search size={15} color={colors.text} />
              <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                Buscar manualmente en el catálogo
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  body: {
    padding: 18,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  cachedPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.3)',
  },
  cachedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10b981',
  },
  centerBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 10,
  },
  mutedText: {
    fontSize: 13,
    textAlign: 'center',
  },
  altCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  thumbBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  altName: {
    fontSize: 14,
    fontWeight: '800',
  },
  altMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  altReason: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
  },
  infoCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  manualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 4,
  },
  errorBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.28)',
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#ef4444',
    lineHeight: 17,
  },
});

export default SwapExerciseModal;
