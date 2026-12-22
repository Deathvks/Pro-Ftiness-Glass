/* mobile/src/components/nutrition/QuickHabitsBar.tsx */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GlassView } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { Check, Flame, Plus, Zap } from 'lucide-react-native';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import apiClient from '@/services/apiClient';
import { getAppleCardSurfaceStyle, isAtmosphericTheme, shouldUseContentGlass } from '@/constants/theme';

const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Desayuno',
  lunch: 'Almuerzo',
  dinner: 'Cena',
  snack: 'Snacks',
};

let _mobileHabitsCache: { key: string | null; ts: number; data: any } = {
  key: null,
  ts: 0,
  data: null,
};

interface QuickHabitsBarProps {
  userId?: number | string;
  nutritionLog: any[];
  favoriteMeals?: any[];
  recentMeals?: any[];
  targetCalories?: number;
  targetProtein?: number;
  currentCalories?: number;
  currentProtein?: number;
  onQuickAdd: (payload: Record<string, any>, mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack') => Promise<void>;
}

export function QuickHabitsBar({
  userId,
  nutritionLog = [],
  favoriteMeals = [],
  recentMeals = [],
  targetCalories = 0,
  targetProtein = 0,
  currentCalories = 0,
  currentProtein = 0,
  onQuickAdd,
}: QuickHabitsBarProps) {
  const colors = useAppColors();
  const theme = useAppStore((state: any) => state.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const hasThemedSurface = isAtmosphericTheme(theme);
  const useGlass = shouldUseContentGlass(theme);
  const cardSurface = getAppleCardSurfaceStyle(theme, 24);

  const cacheKey = `${userId || ''}|${nutritionLog.length}`;
  const [habitsData, setHabitsData] = useState<any>(() =>
    _mobileHabitsCache.key === cacheKey ? _mobileHabitsCache.data : null
  );
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [justAddedKey, setJustAddedKey] = useState<string | null>(null);
  const lockRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const now = Date.now();
    if (_mobileHabitsCache.key === cacheKey && now - _mobileHabitsCache.ts < 30000 && _mobileHabitsCache.data) {
      setHabitsData(_mobileHabitsCache.data);
      return;
    }

    apiClient('/nutrition/habits')
      .then((res: any) => {
        if (!active || !res) return;
        _mobileHabitsCache = { key: cacheKey, ts: Date.now(), data: res };
        setHabitsData(res);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [userId, cacheKey]);

  const items = useMemo(() => {
    const serverList = Array.isArray(habitsData?.habituals) ? habitsData.habituals : [];
    if (serverList.length > 0) return serverList;

    const merged: any[] = [];
    const seen = new Set<string>();
    const pushClean = (raw: any, idx: number, prefix: string) => {
      const desc = String(raw?.description || '').trim();
      if (!desc) return;
      const mealType = ['breakfast', 'lunch', 'dinner', 'snack'].includes(raw?.meal_type)
        ? raw.meal_type
        : habitsData?.suggestedMealType || 'snack';
      const dedupeKey = `${desc.toLowerCase()}__${mealType}`;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);
      merged.push({
        key: `${prefix}-${idx}-${dedupeKey}`,
        description: desc,
        meal_type: mealType,
        calories: Math.round((parseFloat(raw?.calories) || 0) * 10) / 10,
        protein_g: Math.round((parseFloat(raw?.protein_g) || 0) * 10) / 10,
        carbs_g: Math.round((parseFloat(raw?.carbs_g) || 0) * 10) / 10,
        fats_g: Math.round((parseFloat(raw?.fats_g) || 0) * 10) / 10,
        sugars_g: Math.round((parseFloat(raw?.sugars_g) || 0) * 10) / 10,
        weight_g: raw?.weight_g ? parseFloat(raw.weight_g) : null,
        calories_per_100g: raw?.calories_per_100g ?? null,
        protein_per_100g: raw?.protein_per_100g ?? null,
        carbs_per_100g: raw?.carbs_per_100g ?? null,
        fat_per_100g: raw?.fat_per_100g ?? null,
        sugars_per_100g: raw?.sugars_per_100g ?? null,
        micronutrients: raw?.micronutrients ?? null,
      });
    };

    favoriteMeals.forEach((m, i) => pushClean(m, i, 'fav'));
    recentMeals.forEach((m, i) => pushClean(m, i, 'rec'));
    return merged.slice(0, 6);
  }, [habitsData, favoriteMeals, recentMeals]);

  if (items.length === 0) return null;

  const streak = Number(habitsData?.nutritionStreak) || 0;
  const hasCalTarget = targetCalories > 0;
  const hasProtTarget = targetProtein > 0;
  const calPct = hasCalTarget ? Math.min(100, Math.round((currentCalories / targetCalories) * 100)) : 0;
  const protPct = hasProtTarget ? Math.min(100, Math.round((currentProtein / targetProtein) * 100)) : 0;
  const calLeft = hasCalTarget ? Math.max(0, Math.round(targetCalories - currentCalories)) : 0;
  const protLeft = hasProtTarget ? Math.max(0, Math.round(targetProtein - currentProtein)) : 0;
  const dayClosed =
    (hasCalTarget || hasProtTarget) &&
    (!hasCalTarget || currentCalories >= targetCalories * 0.9) &&
    (!hasProtTarget || currentProtein >= targetProtein * 0.9);

  const handleTap = async (item: any) => {
    if (lockRef.current.has(item.key)) return;
    lockRef.current.add(item.key);
    setAddingKey(item.key);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const mealType = (['breakfast', 'lunch', 'dinner', 'snack'].includes(item.meal_type)
        ? item.meal_type
        : 'snack') as 'breakfast' | 'lunch' | 'dinner' | 'snack';

      const payload = {
        description: item.description,
        meal_type: mealType,
        calories: item.calories,
        protein_g: item.protein_g,
        carbs_g: item.carbs_g,
        fats_g: item.fats_g,
        sugars_g: item.sugars_g || 0,
        weight_g: item.weight_g || null,
        calories_per_100g: item.calories_per_100g ?? null,
        protein_per_100g: item.protein_per_100g ?? null,
        carbs_per_100g: item.carbs_per_100g ?? null,
        fat_per_100g: item.fat_per_100g ?? null,
        sugars_per_100g: item.sugars_per_100g ?? null,
        micronutrients: item.micronutrients ?? null,
      };
      await onQuickAdd(payload, mealType);
      setJustAddedKey(item.key);
      setTimeout(() => {
        setJustAddedKey((prev) => (prev === item.key ? null : prev));
      }, 1500);
    } finally {
      lockRef.current.delete(item.key);
      setAddingKey((prev) => (prev === item.key ? null : prev));
    }
  };

  return (
    <View
      style={[
        styles.card,
        cardSurface,
        {
          borderColor: colors.border,
          backgroundColor: hasThemedSurface ? colors.card : colors.card,
        },
      ]}
    >
      {useGlass && (
        <GlassView
          glassEffectStyle="regular"
          colorScheme={isDark ? 'dark' : 'light'}
          style={[StyleSheet.absoluteFill, { borderRadius: 24 }]}
        />
      )}

      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <View style={[styles.iconWrap, { backgroundColor: colors.tint + '1c' }]}>
            <Zap size={15} color={colors.tint} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.titleLine}>
              <Text style={[styles.title, { color: colors.text }]}>
                Tus habituales · 1 toque
              </Text>
              {streak > 0 && (
                <View style={styles.streakPill}>
                  <Flame size={10} color="#f97316" fill="#f97316" />
                  <Text style={styles.streakPillText}>{`${streak} d`}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Pulsa para añadirlo al instante a su comida habitual.
            </Text>
          </View>
        </View>
      </View>

      {(hasCalTarget || hasProtTarget) && (
        <View style={styles.progressSection}>
          <View style={styles.closingLine}>
            {dayClosed ? (
              <View style={styles.closedBadge}>
                <Check size={11} color="#10b981" strokeWidth={3} />
                <Text style={styles.closedBadgeText}>¡Día encaminado!</Text>
              </View>
            ) : (
              <Text style={[styles.remainingText, { color: colors.textSecondary }]}>
                {[
                  hasCalTarget ? `${calLeft.toLocaleString('es-ES')} kcal` : null,
                  hasProtTarget ? `${protLeft}g P restantes` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            )}
          </View>
          <View style={styles.barsRow}>
            {hasCalTarget && (
              <View style={{ flex: 1 }}>
                <View style={styles.barLabelRow}>
                  <Text style={[styles.barLabel, { color: colors.textSecondary }]}>Calorías</Text>
                  <Text style={[styles.barPct, { color: colors.text }]}>{`${calPct}%`}</Text>
                </View>
                <View
                  style={[
                    styles.barTrack,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)' },
                  ]}
                >
                  <View style={[styles.barFill, { width: `${calPct}%`, backgroundColor: colors.tint }]} />
                </View>
              </View>
            )}
            {hasProtTarget && (
              <View style={{ flex: 1 }}>
                <View style={styles.barLabelRow}>
                  <Text style={[styles.barLabel, { color: colors.textSecondary }]}>Proteína</Text>
                  <Text style={[styles.barPct, { color: colors.text }]}>{`${protPct}%`}</Text>
                </View>
                <View
                  style={[
                    styles.barTrack,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)' },
                  ]}
                >
                  <View style={[styles.barFill, { width: `${protPct}%`, backgroundColor: '#10b981' }]} />
                </View>
              </View>
            )}
          </View>
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        {items.map((item: any) => {
          const isAdding = addingKey === item.key;
          const isDone = justAddedKey === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.8}
              disabled={isAdding}
              onPress={() => handleTap(item)}
              style={[
                styles.chip,
                {
                  borderColor: isDone ? 'rgba(16,185,129,0.4)' : colors.border,
                  backgroundColor: isDone
                    ? 'rgba(16,185,129,0.14)'
                    : isDark
                    ? 'rgba(255,255,255,0.05)'
                    : 'rgba(0,0,0,0.03)',
                },
              ]}
            >
              <View
                style={[
                  styles.chipIcon,
                  { backgroundColor: isDone ? '#10b981' : colors.tint + '22' },
                ]}
              >
                {isAdding ? (
                  <ActivityIndicator size="small" color={colors.tint} />
                ) : isDone ? (
                  <Check size={12} color="#fff" strokeWidth={3} />
                ) : (
                  <Plus size={13} color={colors.tint} strokeWidth={2.5} />
                )}
              </View>
              <View style={{ maxWidth: 165 }}>
                <Text numberOfLines={1} style={[styles.chipTitle, { color: colors.text }]}>
                  {item.description}
                </Text>
                <Text numberOfLines={1} style={[styles.chipSub, { color: colors.textSecondary }]}>
                  {`${Math.round(item.calories)} kcal · ${Math.round(item.protein_g)}g P · ${MEAL_LABELS[item.meal_type] || 'Comida'}`}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 14,
    gap: 11,
    marginBottom: 16,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(249,115,22,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(249,115,22,0.28)',
  },
  streakPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#f97316',
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  progressSection: {
    gap: 7,
  },
  closingLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  closedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(16,185,129,0.14)',
  },
  closedBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#10b981',
  },
  remainingText: {
    fontSize: 11,
    fontWeight: '700',
  },
  barsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  barPct: {
    fontSize: 10,
    fontWeight: '900',
  },
  barTrack: {
    width: '100%',
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  chipsScroll: {
    gap: 8,
    paddingRight: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  chipSub: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
});

export default QuickHabitsBar;
