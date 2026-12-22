import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassView } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  CheckCircle2,
  Target,
  ChevronRight,
  Sparkles,
  Copy,
  Coffee,
} from 'lucide-react-native';

import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { getContrastTextColor } from '@/utils/colorUtils';
import GlobalHeader from '@/components/GlobalHeader';
import { AndroidHeaderBlurTarget } from '@/components/AndroidHeaderBlur';
import { TourTarget } from '@/components/tutorials/TourTarget';
import { useRegisterTourScroll } from '@/components/tutorials/tourRegistry';

// Subcomponents
import { DateNavigator } from '@/components/nutrition/DateNavigator';
import { DailySummary } from '@/components/nutrition/DailySummary';
import { WaterTrackerCard } from '@/components/nutrition/WaterTrackerCard';
import { CreatineTrackerCard } from '@/components/nutrition/CreatineTrackerCard';
import { MealSection, FoodLogItem } from '@/components/nutrition/MealSection';
import { QuickHabitsBar } from '@/components/nutrition/QuickHabitsBar';
import { PromoBanner } from '@/components/nutrition/PromoBanner';

// Modals
import { WaterLogModal } from '@/components/nutrition/WaterLogModal';
import { CreatineTrackerModal } from '@/components/nutrition/CreatineTrackerModal';
import { CaffeineGuideModal } from '@/components/nutrition/CaffeineGuideModal';
import { SugarTargetModal } from '@/components/nutrition/SugarTargetModal';
import { FoodDetailModal } from '@/components/nutrition/FoodDetailModal';
import { NutritionLogModal } from '@/components/nutrition/NutritionLogModal';
import { ConfirmationModal } from '@/components/social/ConfirmationModal';
import { SmartNutritionCoachModal } from '@/components/nutrition/SmartNutritionCoachModal';
import { MealCopyModal } from '@/components/nutrition/MealCopyModal';
import { MealTextAIModal } from '@/components/modals/MealTextAIModal';
import { FontAwesome5 } from '@expo/vector-icons';

// Services & Utils
import * as nutritionService from '@/services/nutritionService';
import { trackRetentionEvent } from '@/services/notificationService';
import { generateSmartNutritionCoachPlan } from '@/utils/smartNutritionCoach';

export default function NutritionScreen() {
  const router = useRouter();
  const theme = useAppStore(state => state.theme) || 'oled';
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef<any>(null);
  const scrollOffsetRef = useRef(0);
  const androidBlurTarget = useRef<React.ComponentRef<typeof View>>(null);
  useRegisterTourScroll('/(tabs)/nutrition', scrollViewRef, useCallback(() => scrollOffsetRef.current, []));
  const isDark = !['light', 'ocean', 'desert'].includes(theme);

  // Store State
  const userProfile = useAppStore(state => state.userProfile);
  const nutritionLog = useAppStore(state => state.nutritionLog) || [];
  const [optimisticNutritionLogs, setOptimisticNutritionLogs] = useState<any[]>([]);
  const waterLog = useAppStore(state => state.waterLog) || { quantity_ml: 0 };
  const todaysCreatineLog = useAppStore(state => state.todaysCreatineLog) || [];
  const selectedDate = useAppStore(state => state.selectedDate) || new Date().toISOString().split('T')[0];
  const fetchDataForDate = useAppStore(state => state.fetchDataForDate);
  const isLoading = useAppStore(state => state.isLoading);
  const bodyWeightLog = useAppStore(state => state.bodyWeightLog) || [];
  const favoriteMeals = useAppStore(state => state.favoriteMeals) || [];
  const addFavoriteMeal = useAppStore(state => state.addFavoriteMeal);
  const fetchNotifications = useAppStore(state => state.fetchNotifications);
  const fetchInitialData = useAppStore(state => state.fetchInitialData);
  const addGamificationEvents = useAppStore(state => state.addGamificationEvents);

  // Modal States
  const [modal, setModal] = useState<{
    type: 'water' | 'food' | 'sugar' | null;
    data?: any;
  }>({ type: null, data: null });

  const [showCreatineModal, setShowCreatineModal] = useState(false);
  const [showMealTextAI, setShowMealTextAI] = useState(false);
  const [mealTextAIMode, setMealTextAIMode] = useState<'parse' | 'suggest'>('parse');
  const [showCaffeineGuide, setShowCaffeineGuide] = useState(false);
  const [showNutritionCoachModal, setShowNutritionCoachModal] = useState(false);
  const [mealCopy, setMealCopy] = useState<{
    destinationMealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  } | null>(null);

  const [viewingLog, setViewingLog] = useState<FoodLogItem | null>(null);
  const [logToDelete, setLogToDelete] = useState<FoodLogItem | null>(null);
  const [mealGroupToDelete, setMealGroupToDelete] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const foodSaveLock = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [yesterdayLogs, setYesterdayLogs] = useState<FoodLogItem[]>([]);
  const [isRepeatingYesterday, setIsRepeatingYesterday] = useState(false);
  const repeatYesterdayLock = useRef(false);

  const previousDateStr = useMemo(() => {
    const parsed = new Date(`${selectedDate}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return null;
    parsed.setDate(parsed.getDate() - 1);
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [selectedDate]);

  useEffect(() => {
    if (!previousDateStr) {
      setYesterdayLogs([]);
      return undefined;
    }
    let cancelled = false;
    nutritionService
      .getNutritionLogsByDate(previousDateStr)
      .then((res: any) => {
        if (cancelled) return;
        setYesterdayLogs(Array.isArray(res?.nutrition) ? res.nutrition : []);
      })
      .catch(() => {
        if (!cancelled) setYesterdayLogs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [previousDateStr]);

  const yesterdaySummary = useMemo(() => {
    const byMeal: Record<'breakfast' | 'lunch' | 'dinner' | 'snack', FoodLogItem[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    let calories = 0;
    let protein = 0;
    yesterdayLogs.forEach((log: any) => {
      if (byMeal[log.meal_type as keyof typeof byMeal]) {
        byMeal[log.meal_type as keyof typeof byMeal].push(log);
      }
      calories += Number(log.calories) || 0;
      protein += Number(log.protein_g) || 0;
    });
    return { byMeal, calories, protein };
  }, [yesterdayLogs]);

  const visibleNutritionLog = useMemo(() => {
    const storedKeys = new Set(nutritionLog.flatMap((log: any) => [
      log.id != null ? `id:${log.id}` : null,
      log.client_request_id ? `request:${log.client_request_id}` : null,
    ].filter(Boolean)));
    const optimisticForDate = optimisticNutritionLogs.filter((log: any) =>
      log.log_date === selectedDate &&
      !storedKeys.has(`id:${log.id}`) &&
      !storedKeys.has(`request:${log.client_request_id}`)
    );
    return [...nutritionLog, ...optimisticForDate];
  }, [nutritionLog, optimisticNutritionLogs, selectedDate]);

  const appendNutritionLogsImmediately = (logs: any[] = []) => {
    if (!logs.length) return;
    useAppStore.setState((state: any) => {
      const current = state.nutritionLog || [];
      const existingIds = new Set(current.map((log: any) => String(log.id)));
      const additions = logs.filter((log: any) => !existingIds.has(String(log.id)));
      return additions.length ? { nutritionLog: [...current, ...additions] } : {};
    });
  };

  const handleQuickRepeatYesterday = async (mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack' | null = null) => {
    const sourceLogs = mealType ? (yesterdaySummary.byMeal[mealType] || []) : yesterdayLogs;
    if (sourceLogs.length === 0 || repeatYesterdayLock.current) return;
    repeatYesterdayLock.current = true;
    setIsRepeatingYesterday(true);
    const requestId = () => Crypto.randomUUID();
    const copiedLogs = sourceLogs.map((log: any) => {
      const clientRequestId = requestId();
      return {
        client_request_id: clientRequestId,
        description: log.description,
        calories: log.calories,
        protein_g: log.protein_g,
        carbs_g: log.carbs_g,
        fats_g: log.fats_g,
        sugars_g: log.sugars_g ?? log.sugar_g,
        weight_g: log.weight_g,
        image_url: log.image_url,
        calories_per_100g: log.calories_per_100g,
        protein_per_100g: log.protein_per_100g,
        carbs_per_100g: log.carbs_per_100g,
        fat_per_100g: log.fat_per_100g,
        sugars_per_100g: log.sugars_per_100g,
        log_date: selectedDate,
        meal_type: mealType || log.meal_type,
      };
    });
    const optimisticLogs = copiedLogs.map((log: any) => ({
      ...log,
      id: `pending-${log.client_request_id}`,
      pendingSync: true,
    }));
    const requestIds = new Set(copiedLogs.map((log: any) => log.client_request_id));
    setOptimisticNutritionLogs(current => [...current.filter((log: any) => !requestIds.has(log.client_request_id)), ...optimisticLogs]);
    try {
      const request = await nutritionService.addFoodLogsBulk(copiedLogs);
      const copiedCount = request?.nutrition?.length || 0;
      if (copiedCount > 0) {
        appendNutritionLogsImmediately(request.nutrition);
        await fetchDataForDate(selectedDate);
        appendNutritionLogsImmediately(request.nutrition);
        setOptimisticNutritionLogs(current => current.filter((log: any) => !requestIds.has(log.client_request_id)));
        const label = mealType ? mealLabels[mealType].toLowerCase() : 'el día completo';
        useAppStore.getState().showToast?.(`Copiados ${copiedCount} alimentos de ayer a ${label}.`);
        void trackRetentionEvent({
          channel: 'hook_repeat_yesterday',
          action: 'completed',
          platform: 'native',
          detail: `${mealType || 'full_day'}:${copiedCount}`,
        });
      } else {
        Alert.alert('Error', 'No se pudieron copiar los alimentos de ayer.');
      }
    } catch (e: any) {
      if (e?.isQueued) {
        const label = mealType ? mealLabels[mealType].toLowerCase() : 'el día completo';
        useAppStore.getState().showToast?.(`Repetición de ayer guardada en este móvil; se sincronizará al recuperar conexión (${sourceLogs.length} alimentos, ${label}).`);
      } else {
        setOptimisticNutritionLogs(current => current.filter((log: any) => !requestIds.has(log.client_request_id)));
        Alert.alert('Error', e.message || 'No se pudo repetir el registro de ayer.');
      }
    } finally {
      repeatYesterdayLock.current = false;
      setIsRepeatingYesterday(false);
    }
  };

  // Initial Load & On Date change
  useEffect(() => {
    fetchDataForDate(selectedDate);
  }, [selectedDate]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDataForDate(selectedDate);
    setRefreshing(false);
  }, [selectedDate]);

  // Dynamic Targets Formulas (matching frontend)
  const latestWeight = useMemo(() => {
    if (!bodyWeightLog || bodyWeightLog.length === 0) return userProfile?.weight || 70;
    const sorted = [...bodyWeightLog].sort(
      (a: any, b: any) => new Date(b.log_date).getTime() - new Date(a.log_date).getTime()
    );
    return parseFloat(sorted[0].weight_kg) || userProfile?.weight || 70;
  }, [bodyWeightLog, userProfile]);

  const targets = useMemo(() => {
    const weight = latestWeight;
    const height = userProfile?.height || 175;
    const age = userProfile?.age || 25;
    const gender = userProfile?.gender || 'male';
    const activity_level = userProfile?.activity_level || 1.2;
    const goal = userProfile?.goal || 'maintain';

    let bmr = 10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161);
    let calTarget = bmr * activity_level;
    if (goal === 'lose') calTarget -= 500;
    if (goal === 'gain') calTarget += 500;
    const finalCalTarget = Math.max(1200, Math.round(calTarget));

    const multiplier = goal === 'gain' ? 2.0 : goal === 'lose' ? 1.8 : 1.6;
    const proteinTarget = Math.round(weight * multiplier);
    const fatsTarget = Math.round((finalCalTarget * 0.25) / 9);
    const carbsTarget = Math.round(Math.max(0, finalCalTarget - proteinTarget * 4 - fatsTarget * 9) / 4);
    const sugarTarget = Math.round((finalCalTarget * 0.1) / 4);

    return {
      calories: finalCalTarget,
      protein: proteinTarget,
      carbs: carbsTarget,
      fats: fatsTarget,
      sugar: sugarTarget,
    };
  }, [userProfile, latestWeight]);

  const waterTarget = useMemo(() => {
    return Math.round(latestWeight * 35);
  }, [latestWeight]);

  const creatineTarget = useMemo(() => {
    const target = latestWeight * 0.05;
    return Math.max(3, parseFloat(target.toFixed(1)));
  }, [latestWeight]);

  // Totals Sum
  const totals = useMemo(() => {
    const res = { calories: 0, protein: 0, carbs: 0, fats: 0, sugar: 0 };
    (visibleNutritionLog || []).forEach((log: any) => {
      res.calories += log.calories || 0;
      res.protein += parseFloat(log.protein_g) || 0;
      res.carbs += parseFloat(log.carbs_g) || 0;
      res.fats += parseFloat(log.fats_g) || 0;
      res.sugar += parseFloat(log.sugars_g || log.sugar_g) || 0;
    });
    return res;
  }, [visibleNutritionLog]);

  // Meals Division
  const meals = useMemo(() => {
    const data: Record<'breakfast' | 'lunch' | 'dinner' | 'snack', FoodLogItem[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    (visibleNutritionLog || []).forEach((log: any) => {
      if (data[log.meal_type as keyof typeof data]) {
        data[log.meal_type as keyof typeof data].push(log);
      }
    });
    return data;
  }, [visibleNutritionLog]);

  const mealTotals = useMemo(() => {
    const totalsMap: Record<string, number> = {
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      snack: 0,
    };
    (visibleNutritionLog || []).forEach((log: any) => {
      if (totalsMap[log.meal_type] !== undefined) {
        totalsMap[log.meal_type] += log.calories || 0;
      }
    });
    return totalsMap;
  }, [visibleNutritionLog]);

  // Smart Nutrition Coach Plan calculation (Matching frontend 1:1)
  const nutritionPlan = useMemo(() => {
    if (!visibleNutritionLog || visibleNutritionLog.length === 0) return null;
    return generateSmartNutritionCoachPlan({
      userProfile,
      totals,
      targets: {
        calorieTarget: targets.calories,
        proteinTarget: targets.protein,
        carbsTarget: targets.carbs,
        fatsTarget: targets.fats,
        sugarTarget: targets.sugar,
        waterTarget,
        creatineTarget,
      },
      waterLog,
      todaysCreatineLog,
      meals,
      nutritionLog: visibleNutritionLog,
      selectedDate,
      latestWeight,
    });
  }, [
    userProfile,
    totals,
    targets,
    waterTarget,
    creatineTarget,
    waterLog,
    todaysCreatineLog,
    meals,
    visibleNutritionLog,
    selectedDate,
    latestWeight,
  ]);

  // Handlers
  const handleSaveWater = async (quantity_ml: number) => {
    setIsSubmitting(true);
    try {
      const res = await nutritionService.upsertWaterLog({
        log_date: selectedDate,
        quantity_ml,
      });
      const events = res?.gamification || res?.gamificationEvents;
      if (Array.isArray(events) && events.length > 0 && addGamificationEvents) {
        addGamificationEvents(events);
      }
      await fetchDataForDate(selectedDate);
      if (fetchNotifications) fetchNotifications();
      if (fetchInitialData) fetchInitialData();
      setModal({ type: null, data: null });
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo registrar el agua.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveFood = async (foodData: any) => {
    if (foodSaveLock.current) return;
    foodSaveLock.current = true;
    setIsSubmitting(true);
    try {
      if (Array.isArray(foodData)) {
        for (const item of foodData) {
          if (item.isFavorite || item.saveAsFavorite) {
            const alreadyExists = favoriteMeals.some(
              (f: any) => f.name?.toLowerCase().trim() === (item.description || item.name)?.toLowerCase().trim()
            );
            if (!alreadyExists && addFavoriteMeal) {
              addFavoriteMeal({
                name: item.description || item.name,
                calories: item.calories,
                protein_g: item.protein_g,
                carbs_g: item.carbs_g,
                fats_g: item.fats_g,
                sugars_g: item.sugars_g,
                weight_g: item.weight_g,
                image_url: item.image_url,
              }).catch(console.warn);
            }
          }
        }
        const addedRes = await nutritionService.addFoodLogsBulk(foodData.map(({
            id: _oldId,
            created_at: _oldCreatedAt,
            updated_at: _oldUpdatedAt,
            user_id: _oldUserId,
            log_date: _oldLogDate,
            ...item
          }: any) => ({
            ...item,
            description: item.description || item.name,
            log_date: selectedDate,
            meal_type: modal.data?.mealType || item.meal_type,
          })));
        appendNutritionLogsImmediately(addedRes?.nutrition);
        const events = addedRes?.gamification || addedRes?.gamificationEvents;
        if (Array.isArray(events) && events.length > 0 && addGamificationEvents) addGamificationEvents(events);
      } else {
        // Background favorite saving if enabled
        if (foodData.saveAsFavorite || foodData.isFavorite) {
          const alreadyExists = favoriteMeals.some(
            (f: any) => f.name?.toLowerCase().trim() === (foodData.description || foodData.name)?.toLowerCase().trim()
          );
          if (!alreadyExists && addFavoriteMeal) {
            addFavoriteMeal({
              name: foodData.description || foodData.name,
              calories: foodData.calories,
              protein_g: foodData.protein_g,
              carbs_g: foodData.carbs_g,
              fats_g: foodData.fats_g,
              sugars_g: foodData.sugars_g,
              weight_g: foodData.weight_g,
              image_url: foodData.image_url,
            }).catch(console.warn);
          }
        }

        if (modal.data?.id) {
          // Update existing food
          const updatedRes = await nutritionService.updateFoodLog(modal.data.id, {
            ...foodData,
            description: foodData.description || foodData.name,
            meal_type: modal.data.mealType || foodData.meal_type,
          });
          const events = updatedRes?.gamification || updatedRes?.gamificationEvents;
          if (Array.isArray(events) && events.length > 0 && addGamificationEvents) {
            addGamificationEvents(events);
          }
        } else {
          // Add new food
          const {
            id: _oldId,
            created_at: _oldCreatedAt,
            updated_at: _oldUpdatedAt,
            user_id: _oldUserId,
            log_date: _oldLogDate,
            ...cleanFoodData
          } = foodData || {};
          const addedRes = await nutritionService.addFoodLog({
            ...cleanFoodData,
            description: cleanFoodData.description || cleanFoodData.name,
            log_date: selectedDate,
            meal_type: modal.data?.mealType || cleanFoodData.meal_type,
          });
          appendNutritionLogsImmediately(addedRes ? [addedRes] : []);
          const events = addedRes?.gamification || addedRes?.gamificationEvents;
          if (Array.isArray(events) && events.length > 0 && addGamificationEvents) {
            addGamificationEvents(events);
          }
        }
      }

      await fetchDataForDate(selectedDate);
      if (fetchNotifications) fetchNotifications();
      if (fetchInitialData) fetchInitialData();
      setModal({ type: null, data: null });
    } catch (e: any) {
      if (e?.isQueued) {
        useAppStore.getState().showToast?.('Comida guardada en este móvil; se sincronizará al recuperar conexión.');
        setModal({ type: null, data: null });
      } else {
        Alert.alert('Error', e.message || 'No se pudo guardar la comida.');
      }
    } finally {
      foodSaveLock.current = false;
      setIsSubmitting(false);
    }
  };

  const handleDeleteFood = async () => {
    if (!logToDelete) return;
    setIsSubmitting(true);
    try {
      await nutritionService.deleteFoodLog(logToDelete.id);
      await fetchDataForDate(selectedDate);
      if (fetchNotifications) fetchNotifications();
      if (fetchInitialData) fetchInitialData();
      setLogToDelete(null);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo eliminar el alimento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteMealGroup = async () => {
    if (!mealGroupToDelete) return;
    setIsSubmitting(true);
    try {
      const logsToDel = visibleNutritionLog.filter((log: any) => log.meal_type === mealGroupToDelete);
      await Promise.all(logsToDel.map((log: any) => nutritionService.deleteFoodLog(log.id)));
      await fetchDataForDate(selectedDate);
      if (fetchNotifications) fetchNotifications();
      if (fetchInitialData) fetchInitialData();
      setMealGroupToDelete(null);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudieron eliminar los registros.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const mealLabels: Record<string, string> = {
    breakfast: 'Desayuno',
    lunch: 'Almuerzo',
    dinner: 'Cena',
    snack: 'Snacks',
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AndroidHeaderBlurTarget target={androidBlurTarget}>
        <Animated.ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + 70,
              paddingBottom: insets.bottom + 100,
            },
          ]}
          showsVerticalScrollIndicator={false}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
            useNativeDriver: Platform.OS !== 'web',
            listener: (e: any) => {
              scrollOffsetRef.current = e?.nativeEvent?.contentOffset?.y || 0;
            },
          })}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.tint}
              colors={[colors.tint]}
            />
          }
        >
          {/* Promo Banner linking to Asesoría (Matching Frontend) */}
          <PromoBanner
            type="nutrition"
            onPress={() => router.push('/asesoria' as any)}
          />

          {/* Date Navigator */}
          <TourTarget id="#date-navigator">
            <DateNavigator
              selectedDate={selectedDate}
              onDateChange={fetchDataForDate}
            />
          </TourTarget>

          {/* Smart Nutrition Coach Diagnostic Banner (Matching frontend: only when foods exist) */}
          {visibleNutritionLog && visibleNutritionLog.length > 0 && nutritionPlan ? (
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => {
                try {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                } catch {}
                setShowNutritionCoachModal(true);
              }}
              style={[
                styles.coachBanner,
                {
                  backgroundColor: nutritionPlan.isWarning
                    ? 'rgba(245, 158, 11, 0.12)'
                    : nutritionPlan.isOptimal
                    ? 'rgba(16, 185, 129, 0.12)'
                    : colors.tint + '12',
                  borderColor: nutritionPlan.isWarning
                    ? 'rgba(245, 158, 11, 0.3)'
                    : nutritionPlan.isOptimal
                    ? 'rgba(16, 185, 129, 0.3)'
                    : colors.tint + '30',
                },
              ]}
            >
              <View
                style={[
                  styles.coachIconWrap,
                  {
                    backgroundColor: nutritionPlan.isWarning
                      ? 'rgba(245, 158, 11, 0.22)'
                      : nutritionPlan.isOptimal
                      ? 'rgba(16, 185, 129, 0.22)'
                      : colors.tint + '22',
                  },
                ]}
              >
                {nutritionPlan.isWarning ? (
                  <AlertTriangle size={20} color="#f59e0b" strokeWidth={2.5} />
                ) : nutritionPlan.isOptimal ? (
                  <CheckCircle2 size={20} color="#10b981" strokeWidth={2.5} />
                ) : (
                  <Target size={20} color={colors.tint} strokeWidth={2.5} />
                )}
              </View>

              <View style={styles.coachBannerInfo}>
                <View style={styles.coachTopTags}>
                  <View
                    style={[
                      styles.coachStatusBadge,
                      {
                        backgroundColor: nutritionPlan.isWarning
                          ? 'rgba(245, 158, 11, 0.2)'
                          : nutritionPlan.isOptimal
                          ? 'rgba(16, 185, 129, 0.2)'
                          : colors.tint + '20',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.coachStatusText,
                        {
                          color: nutritionPlan.isWarning
                            ? '#f59e0b'
                            : nutritionPlan.isOptimal
                            ? '#10b981'
                            : colors.tint,
                        },
                      ]}
                    >
                      {nutritionPlan.isWarning
                        ? `Aviso Nutricional (${nutritionPlan.warningsCount} ${
                            nutritionPlan.warningsCount === 1 ? 'alerta' : 'alertas'
                          }) !`
                        : nutritionPlan.isOptimal
                        ? '¡Día Nutricional en Racha! ✓'
                        : 'Objetivo Nutricional'}
                    </Text>
                  </View>

                  <Text style={[styles.coachGoalLabel, { color: colors.textMuted }]}>
                    Meta: {nutritionPlan.userGoal.label}
                  </Text>
                </View>

                <Text style={[styles.coachBannerDesc, { color: colors.text }]} numberOfLines={2}>
                  {nutritionPlan.isWarning
                    ? 'Ajustes recomendados para hoy: Revisa proteína, calorías o hidratación.'
                    : nutritionPlan.isOptimal
                    ? '¡Tus macros y calorías están perfectamente ajustados a tu meta!'
                    : 'Pautas recomendadas para completar tus objetivos de nutrición hoy.'}
                </Text>
              </View>

              <ChevronRight size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}

          {/* Daily Summary Card (Bento Grid vs SVG Donut Chart + Coach Pill) */}
          <DailySummary
            totals={totals}
            targets={targets}
            onOpenSugarModal={() => setModal({ type: 'sugar' })}
            nutritionPlan={nutritionPlan}
            onOpenNutritionCoach={() => setShowNutritionCoachModal(true)}
          />

          {/* Water Tracker Card */}
          <TourTarget id="#water-tracker">
            <WaterTrackerCard
              currentMl={waterLog?.quantity_ml || 0}
              targetMl={waterTarget}
              onPress={() => setModal({ type: 'water' })}
            />
          </TourTarget>

          {/* Creatine Tracker Card */}
          <CreatineTrackerCard
            creatineTarget={creatineTarget}
            dosesCount={todaysCreatineLog?.length || 0}
            onPress={() => setShowCreatineModal(true)}
          />

          {/* Caffeine Protocol Guide Card */}
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => {
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              setShowCaffeineGuide(true);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: 15,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: 'rgba(245, 158, 11, 0.3)',
              backgroundColor: colors.card,
              marginBottom: 16,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 14,
                  backgroundColor: 'rgba(245, 158, 11, 0.15)',
                  borderWidth: 1,
                  borderColor: 'rgba(245, 158, 11, 0.3)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Coffee size={20} color="#f59e0b" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontWeight: '900', color: '#f59e0b', textTransform: 'uppercase' }}>
                  Guía Científica · 7 días
                </Text>
                <Text style={{ fontSize: 15.5, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                  Protocolo de Cafeína
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 1 }} numberOfLines={1}>
                  Descarga -50% cada 3 días y calculadora
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color="#f59e0b" />
          </TouchableOpacity>

          {/* Banner Repetir Día de Ayer (Día 2 en 5 segundos) */}
          {visibleNutritionLog.length === 0 && yesterdayLogs.length > 0 && (
            <View
              style={{
                borderRadius: 22,
                borderWidth: 1,
                borderColor: colors.tint + '44',
                backgroundColor: colors.tint + '14',
                padding: 16,
                marginBottom: 16,
                gap: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    backgroundColor: colors.tint + '22',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Copy size={18} color={colors.tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 10, fontWeight: '900', color: colors.tint, letterSpacing: 0.5, marginBottom: 2 }}>
                    REGISTRO RÁPIDO EN 1 TOQUE
                  </Text>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                    Repite tus {yesterdayLogs.length} comidas de ayer
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                    {Math.round(yesterdaySummary.calories).toLocaleString('es-ES')} kcal · {Math.round(yesterdaySummary.protein)}g de proteína listos en segundos.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => handleQuickRepeatYesterday(null)}
                disabled={isRepeatingYesterday}
                activeOpacity={0.85}
                style={{
                  backgroundColor: colors.tint,
                  borderRadius: 14,
                  paddingVertical: 11,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  opacity: isRepeatingYesterday ? 0.6 : 1,
                }}
              >
                {isRepeatingYesterday ? (
                  <ActivityIndicator size="small" color={getContrastTextColor(colors.tint)} />
                ) : (
                  <Copy size={15} color={getContrastTextColor(colors.tint)} />
                )}
                <Text style={{ fontSize: 13, fontWeight: '800', color: getContrastTextColor(colors.tint) }}>
                  Repetir día de ayer
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Tarjeta Asistente de Comidas IA (Font Awesome) */}
          <View
            style={{
              backgroundColor: colors.card,
              borderColor: `${colors.tint}45`,
              borderWidth: 1,
              borderRadius: 22,
              padding: 15,
              marginBottom: 14,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 13,
                  backgroundColor: `${colors.tint}22`,
                  borderWidth: 1,
                  borderColor: `${colors.tint}45`,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FontAwesome5 name="utensils" size={16} color={colors.tint} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                    Asistente de comidas IA
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 999,
                      backgroundColor: `${colors.tint}1F`,
                      borderWidth: 1,
                      borderColor: `${colors.tint}40`,
                    }}
                  >
                    <Text style={{ fontSize: 9, fontWeight: '800', color: colors.tint }}>
                      5 USOS/DÍA
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 17 }}>
                  Describe tu plato en una frase o pide 3 ideas ajustadas a los kcal y macros que te faltan hoy.
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => {
                  setMealTextAIMode('parse');
                  setShowMealTextAI(true);
                }}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  paddingVertical: 11,
                  borderRadius: 14,
                  backgroundColor: colors.tint,
                }}
              >
                <FontAwesome5 name="utensils" size={12} color={getContrastTextColor(colors.tint)} />
                <Text style={{ fontSize: 12, fontWeight: '800', color: getContrastTextColor(colors.tint) }}>
                  Describir comida
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setMealTextAIMode('suggest');
                  setShowMealTextAI(true);
                }}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  paddingVertical: 11,
                  borderRadius: 14,
                  backgroundColor: colors.background,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <FontAwesome5 name="lightbulb" size={13} color={colors.tint} />
                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                  ¿Qué como hoy?
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <QuickHabitsBar
            userId={userProfile?.id}
            nutritionLog={visibleNutritionLog}
            favoriteMeals={favoriteMeals}
            targetCalories={targets.calories}
            targetProtein={targets.protein}
            currentCalories={totals.calories}
            currentProtein={totals.protein}
            onQuickAdd={async (payload, mealType) => {
              try {
                const res = await nutritionService.addFoodLog({
                  ...payload,
                  client_request_id: Crypto.randomUUID(),
                  log_date: selectedDate,
                  meal_type: mealType,
                });
                if (res?.gamification && typeof useAppStore.getState().addGamificationEvents === 'function') {
                  useAppStore.getState().addGamificationEvents(res.gamification);
                }
                useAppStore.getState().showToast?.(
                  `${payload.description} añadido a ${mealLabels[mealType] || 'comida'}.`
                );
                await fetchDataForDate(selectedDate, { force: true });
              } catch (err: any) {
                if (err?.isQueued) {
                  useAppStore.getState().showToast?.(
                    'Comida guardada en este móvil; se sincronizará al recuperar conexión.'
                  );
                } else {
                  Alert.alert('Error', err?.message || 'No se pudo añadir la comida.');
                }
              }
            }}
          />

          {/* 4 Meal Sections with Copy feature */}
          {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map(mealKey => (
            <MealSection
              key={mealKey}
              mealType={mealKey}
              title={mealLabels[mealKey]}
              totalCalories={mealTotals[mealKey] || 0}
              logs={meals[mealKey]}
              isTourTarget={mealKey === 'breakfast'}
              yesterdayCount={yesterdaySummary.byMeal[mealKey]?.length || 0}
              onRepeatYesterday={() => handleQuickRepeatYesterday(mealKey)}
              isRepeatingYesterday={isRepeatingYesterday}
              onAddFood={() => setModal({ type: 'food', data: { mealType: mealKey } })}
              onScanBarcode={() => setModal({ type: 'food', data: { mealType: mealKey, initialScan: true } })}
              onEditFood={item => setModal({ type: 'food', data: { ...item, mealType: mealKey } })}
              onDeleteFood={item => setLogToDelete(item)}
              onClearMeal={() => setMealGroupToDelete(mealKey)}
              onViewFood={item => setViewingLog(item)}
              onCopyMeal={() => setMealCopy({ destinationMealType: mealKey })}
            />
          ))}
        </Animated.ScrollView>
      </AndroidHeaderBlurTarget>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100 }} pointerEvents="box-none">
        <GlobalHeader title="Nutrición" scrollY={scrollY} androidBlurTarget={androidBlurTarget} />
      </View>

      {/* MODALS */}

      {/* 1. Smart Nutrition Coach Modal */}
      {showNutritionCoachModal && (
        <SmartNutritionCoachModal
          visible={true}
          plan={nutritionPlan}
          latestWeight={latestWeight}
          onClose={() => setShowNutritionCoachModal(false)}
          onNavigateAsesoria={() => router.push('/asesoria' as any)}
        />
      )}

      {/* 2. Meal Copy Modal */}
      {Boolean(mealCopy) && (
        <MealCopyModal
          visible={true}
          destinationMealType={mealCopy?.destinationMealType || 'breakfast'}
          destinationDate={selectedDate}
          currentDayLogs={visibleNutritionLog}
          onClose={() => setMealCopy(null)}
          onCopySuccess={async () => {
            await fetchDataForDate(selectedDate);
            if (fetchNotifications) fetchNotifications();
            if (fetchInitialData) fetchInitialData();
          }}
        />
      )}

      {/* 3. Water Log Modal */}
      {modal.type === 'water' && (
        <WaterLogModal
          visible={true}
          initialQuantity={waterLog?.quantity_ml || 0}
          isLoading={isSubmitting}
          onClose={() => setModal({ type: null, data: null })}
          onSave={handleSaveWater}
        />
      )}

      {/* 4. Creatine Tracker Modal */}
      {showCreatineModal && (
        <CreatineTrackerModal
          visible={true}
          selectedDate={selectedDate}
          creatineTarget={creatineTarget}
          onClose={() => setShowCreatineModal(false)}
          onRefresh={() => fetchDataForDate(selectedDate)}
        />
      )}

      {/* 4b. Caffeine Protocol Guide Modal */}
      {showCaffeineGuide && (
        <CaffeineGuideModal
          visible={true}
          onClose={() => setShowCaffeineGuide(false)}
          onOpenAllGuides={() => router.push('/guias' as any)}
          onOpenArticle={slug => router.push({ pathname: '/noticias/[slug]', params: { slug } } as any)}
        />
      )}

      {/* 5. Sugar Target Modal */}
      {modal.type === 'sugar' && (
        <SugarTargetModal
          visible={true}
          currentSugar={totals.sugar}
          maxSugar={targets.sugar}
          onClose={() => setModal({ type: null, data: null })}
        />
      )}

      {/* 6. Food Log Modal (Search, Recents, Favorites, Manual) */}
      {modal.type === 'food' && (
        <NutritionLogModal
          visible={true}
          mealType={modal.data?.mealType || 'breakfast'}
          logToEdit={modal.data?.id ? modal.data : null}
          initialScan={Boolean(modal.data?.initialScan)}
          isLoading={isSubmitting}
          onClose={() => setModal({ type: null, data: null })}
          onSave={handleSaveFood}
        />
      )}

      {/* 7. Food Detail View Modal */}
      {showMealTextAI && (
        <MealTextAIModal
          visible={showMealTextAI}
          onClose={() => setShowMealTextAI(false)}
          initialMode={mealTextAIMode}
          defaultMealType={(() => {
            const h = new Date().getHours();
            if (h < 11) return 'breakfast';
            if (h < 16) return 'lunch';
            if (h < 20) return 'snack';
            return 'dinner';
          })()}
          remainingMacros={{
            calories: Math.max(0, (targets?.calories || 0) - (totals?.calories || 0)),
            protein_g: Math.max(0, (targets?.protein || 0) - (totals?.protein || 0)),
            carbs_g: Math.max(0, (targets?.carbs || 0) - (totals?.carbs || 0)),
            fats_g: Math.max(0, (targets?.fats || 0) - (totals?.fats || 0)),
          }}
          onAddFoods={async (items, mealType) => {
            let added = 0;
            for (const item of items) {
              try {
                const res = await nutritionService.addFoodLog({
                  ...item,
                  description: item.description || item.name,
                  log_date: selectedDate,
                  meal_type: mealType,
                });
                if (res) appendNutritionLogsImmediately([res]);
                added += 1;
              } catch (err) {
                console.warn('Error añadiendo comida IA:', err);
              }
            }
            if (added > 0) {
              await fetchDataForDate(selectedDate);
              if (fetchNotifications) fetchNotifications();
              if (fetchInitialData) fetchInitialData();
              useAppStore.getState().showToast?.(
                `${added} ${added === 1 ? 'alimento añadido' : 'alimentos añadidos'}`
              );
            }
          }}
        />
      )}
      {Boolean(viewingLog) && (
        <FoodDetailModal
          visible={true}
          food={viewingLog}
          onClose={() => setViewingLog(null)}
        />
      )}

      {/* 8. Delete Food Confirmation */}
      <ConfirmationModal
        visible={Boolean(logToDelete)}
        title="Eliminar alimento"
        message={`¿Estás seguro de que deseas eliminar "${logToDelete?.description}"?`}
        confirmText="Eliminar"
        isDestructive={true}
        isLoading={isSubmitting}
        onConfirm={handleDeleteFood}
        onCancel={() => setLogToDelete(null)}
      />

      {/* 9. Clear Meal Group Confirmation */}
      <ConfirmationModal
        visible={Boolean(mealGroupToDelete)}
        title="Vaciar comida"
        message={`¿Estás seguro de que deseas eliminar todos los alimentos de ${
          mealGroupToDelete ? mealLabels[mealGroupToDelete] : ''
        }?`}
        confirmText="Eliminar Todo"
        isDestructive={true}
        isLoading={isSubmitting}
        onConfirm={handleDeleteMealGroup}
        onCancel={() => setMealGroupToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  coachBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  coachIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coachBannerInfo: {
    flex: 1,
  },
  coachTopTags: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  coachStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 12,
  },
  coachStatusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  coachGoalLabel: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  coachBannerDesc: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
});
