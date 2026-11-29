/* mobile/src/components/workout/WorkoutSummaryModal.tsx */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Share,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { captureRef } from 'react-native-view-shot';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Trophy,
  Clock,
  Flame,
  Dumbbell,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Share2,
  Target,
  Bell,
  Camera,
  Trash2,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { formatWorkoutTime } from '@/utils/workoutHelpers';
import { getContrastTextColor } from '@/utils/colorUtils';
import * as userService from '@/services/userService';
import { EMAIL_CONSENT_VERSION } from '@/config/emailConsent';
import { registerDeviceForPushNotifications } from '@/services/nativeNotifications';
import { trackRetentionEvent, updatePushPreferences } from '@/services/notificationService';
import { WorkoutShareCard } from '@/components/workout/WorkoutShareCard';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { ModalThemeBackground, getThemedModalBorderColor, getThemedModalSurfaceColor } from '@/components/ui/ModalThemeBackground';

interface WorkoutSummaryModalProps {
  visible: boolean;
  workoutData: any;
  onClose: () => void;
  isShareMode?: boolean;
}

export const WorkoutSummaryModal: React.FC<WorkoutSummaryModalProps> = ({
  visible,
  workoutData,
  onClose,
  isShareMode = false,
}) => {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const theme = useAppStore(state => state.theme) || 'oled';
  const userProfile = useAppStore(state => state.userProfile);
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const shareCardRef = useRef<React.ComponentRef<typeof View>>(null);
  const sessionKey = `${visible ? '1' : '0'}-${isShareMode ? '1' : '0'}-${workoutData?.workout_date || workoutData?.routineName || ''}`;
  const [storyViewState, setStoryViewState] = useState<{ key: string; value: boolean }>({
    key: sessionKey,
    value: isShareMode,
  });
  const isStoryView = storyViewState.key === sessionKey ? storyViewState.value : isShareMode;
  const setIsStoryView = (value: boolean) => setStoryViewState({ key: sessionKey, value });
  const [bgPhotoState, setBgPhotoState] = useState<{ key: string; uri: string | null }>({
    key: sessionKey,
    uri: null,
  });
  const customBgPhoto = bgPhotoState.key === sessionKey ? bgPhotoState.uri : null;
  const setCustomBgPhoto = (uri: string | null) => setBgPhotoState({ key: sessionKey, uri });
  const [isSharing, setIsSharing] = useState(false);
  const [showReminderOffer, setShowReminderOffer] = useState(false);
  const [selectedOfferHour, setSelectedOfferHour] = useState<number>(() =>
    Number(userProfile?.training_reminder_hour ?? 18)
  );
  const [savingReminderOffer, setSavingReminderOffer] = useState(false);

  const reminderEligible = Boolean(
    visible &&
      !isShareMode &&
      userProfile?.id &&
      !(userProfile.email_marketing_consent && userProfile.push_notifications)
  );

  const hasTrackedTargetRef = useRef(false);
  useEffect(() => {
    if (!visible || !workoutData) {
      hasTrackedTargetRef.current = false;
      return;
    }
    const detailsList = workoutData?.details || [];
    const hasCompletedReps = Array.isArray(detailsList) && detailsList.some((ex: any) =>
      Array.isArray(ex?.setsDone) && ex.setsDone.some((s: any) => (parseInt(s?.reps, 10) || 0) > 0)
    );
    if (!hasCompletedReps || hasTrackedTargetRef.current) return;
    hasTrackedTargetRef.current = true;
    void trackRetentionEvent({
      channel: 'hook_next_session_target',
      action: 'shown',
      platform: 'native',
      detail: workoutData?.routineName || 'next_session_target',
    });
  }, [visible, workoutData]);

  useEffect(() => {
    if (!reminderEligible || !userProfile?.id) return undefined;
    let cancelled = false;
    const cooldownKey = `pfg_notif_offer_dismiss_training_${userProfile.id}`;
    AsyncStorage.getItem(cooldownKey)
      .then(raw => {
        if (cancelled) return;
        const ts = Number(raw || '0');
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
        if (!ts || Date.now() - ts >= sevenDaysMs) {
          setShowReminderOffer(true);
        } else {
          setShowReminderOffer(false);
        }
      })
      .catch(() => {
        if (!cancelled) setShowReminderOffer(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reminderEligible, userProfile?.id]);

  const handleAcceptReminderOffer = async () => {
    if (savingReminderOffer || !userProfile) return;
    setSavingReminderOffer(true);
    try {
      const pushResult = await registerDeviceForPushNotifications(userProfile.id);
      if (pushResult.ok) {
        await updatePushPreferences('training', true, '2026-11-06').catch(() => {});
      }
      const payload = {
        email_marketing_consent: true,
        emailConsentVersion: EMAIL_CONSENT_VERSION,
        push_notifications: pushResult.ok,
        training_reminder_hour: selectedOfferHour,
      };
      await userService.updateUserProfile(payload);
      useAppStore.setState({ userProfile: { ...userProfile, ...payload } } as any);
      useAppStore.getState().showToast?.(
        `Recordatorios activados a las ${String(selectedOfferHour).padStart(2, '0')}:00`
      );
      setShowReminderOffer(false);
    } catch {
      Alert.alert('Error', 'No se pudieron activar los recordatorios.');
    } finally {
      setSavingReminderOffer(false);
    }
  };

  const handleDismissReminderOffer = () => {
    if (userProfile?.id) {
      AsyncStorage.setItem(`pfg_notif_offer_dismiss_training_${userProfile.id}`, String(Date.now())).catch(() => {});
    }
    setShowReminderOffer(false);
  };

  if (!visible || !workoutData) return null;

  // Cálculo de volumen total y series completadas
  let totalVolumeKg = 0;
  let totalSetsCount = 0;

  (workoutData.details || []).forEach((d: any) => {
    (d.setsDone || []).forEach((s: any) => {
      const w = parseFloat(s.weight_kg) || 0;
      const r = parseInt(s.reps, 10) || 0;
      totalVolumeKg += w * r;
      totalSetsCount += 1;
    });
  });

  const nextSessionTarget = (() => {
    let bestCandidate: { name: string; bestWeight: number; bestReps: number; score: number } | null = null;
    (workoutData.details || []).forEach((ex: any) => {
      const sets = Array.isArray(ex?.setsDone) ? ex.setsDone : [];
      const validSets = sets.filter(
        (s: any) => !(s?.is_warmup === true || s?.is_warmup === 'true') && (parseInt(s?.reps, 10) || 0) > 0
      );
      const effectiveSets = validSets.length > 0 ? validSets : sets.filter((s: any) => (parseInt(s?.reps, 10) || 0) > 0);
      if (effectiveSets.length === 0) return;

      let bestWeight = 0;
      let bestReps = 0;
      effectiveSets.forEach((s: any) => {
        const w = parseFloat(s.weight_kg) || 0;
        const r = parseInt(s.reps, 10) || 0;
        if (w > bestWeight || (w === bestWeight && r > bestReps)) {
          bestWeight = w;
          bestReps = r;
        }
      });

      const score = bestWeight > 0 ? bestWeight * 100 + bestReps : bestReps;
      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          name: ex.exerciseName || ex.name || 'Tu ejercicio principal',
          bestWeight: Math.round(bestWeight * 10) / 10,
          bestReps,
          score,
        };
      }
    });

    if (!bestCandidate) return null;
    const picked = bestCandidate as { name: string; bestWeight: number; bestReps: number; score: number };

    if (picked.bestWeight > 0 && picked.bestReps >= 12) {
      const nextWeight = Math.round((picked.bestWeight + 2.5) * 10) / 10;
      return {
        headline: `${picked.name}: sube a ${nextWeight} kg`,
        detail: `Hoy completaste ${picked.bestWeight} kg × ${picked.bestReps} reps. En tu próxima sesión busca ${nextWeight} kg × ${Math.max(8, picked.bestReps - 2)}-${picked.bestReps} reps.`,
      };
    }

    if (picked.bestWeight > 0) {
      return {
        headline: `${picked.name}: busca ${picked.bestWeight} kg × ${picked.bestReps + 1} reps`,
        detail: `Tu marca base hoy quedó en ${picked.bestWeight} kg × ${picked.bestReps} reps. Sumar +1 rep la próxima vez ya es progreso real.`,
      };
    }

    return {
      headline: `${picked.name}: apunta a ${picked.bestReps + 1} reps`,
      detail: `Hoy cerraste con ${picked.bestReps} repeticiones. Intenta sumar al menos +1 rep en tu siguiente sesión.`,
    };
  })();

  const handleFinish = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
    onClose();
  };

  const handlePickPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permisos', 'Necesitamos acceso a tu galería para elegir una foto de fondo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [9, 16],
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setCustomBgPhoto(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Error', 'No se pudo cargar la foto seleccionada.');
    }
  };

  const handleShareWorkout = async () => {
    if (!shareCardRef.current || isSharing) return;
    setIsSharing(true);
    try {
      const uri = await captureRef(shareCardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'Compartir Entrenamiento',
          UTI: 'public.png',
        });
      } else {
        Alert.alert('Compartir', 'No disponible en este dispositivo.');
      }
    } catch {
      Alert.alert('Error', 'No se pudo generar la tarjeta para compartir.');
    } finally {
      setIsSharing(false);
    }
  };

  const newPRs = Array.isArray(workoutData?.newPRs) ? workoutData.newPRs : [];
  const rawWorkoutDate = workoutData?.workout_date || workoutData?.date;
  const parsedWorkoutDate = rawWorkoutDate ? new Date(rawWorkoutDate) : null;
  const sessionDateLabel =
    parsedWorkoutDate && !isNaN(parsedWorkoutDate.getTime())
      ? parsedWorkoutDate.toLocaleDateString('es-ES', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => {
        if (isStoryView && !isShareMode) setIsStoryView(false);
        else onClose();
      }}
    >
      {isStoryView ? (
        <View
          style={[
            styles.storyOverlay,
            {
              paddingTop: Math.max(insets.top, 14) + 8,
              paddingBottom: Math.max(insets.bottom, 14) + 8,
            },
          ]}
        >
          {/* Cabecera Story Studio */}
          <View style={styles.storyHeader}>
            <View style={styles.storyBrandRow}>
              <LinearGradient colors={['#f09433', '#dc2743', '#bc1888']} style={styles.storyBrandIcon}>
                <FontAwesome5 name="instagram" size={16} color="#ffffff" />
              </LinearGradient>
              <View>
                <Text style={styles.storyBrandTitle}>STORY STUDIO</Text>
                <Text style={styles.storyBrandSub}>Formato 9:16 • Último entrenamiento</Text>
              </View>
            </View>

            <View style={styles.storyHeaderActions}>
              {customBgPhoto ? (
                <TouchableOpacity
                  onPress={() => setCustomBgPhoto(null)}
                  activeOpacity={0.8}
                  style={styles.storyRemovePhotoBtn}
                >
                  <Trash2 size={12} color="#f87171" />
                  <Text style={styles.storyRemovePhotoText}>Quitar</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() => void handlePickPhoto()}
                  activeOpacity={0.8}
                  style={styles.storyAddPhotoBtn}
                >
                  <Camera size={13} color="#fbbf24" />
                  <Text style={styles.storyAddPhotoText}>+ Foto</Text>
                </TouchableOpacity>
              )}

              <LiquidCloseButton
                onPress={() => (isShareMode ? onClose() : setIsStoryView(false))}
                size={36}
                iconSize={18}
                iconColor="#ffffff"
                color="rgba(255,255,255,0.12)"
              />
            </View>
          </View>

          {/* Vista previa de la tarjeta compartible */}
          <ScrollView
            style={{ flex: 1, width: '100%' }}
            contentContainerStyle={styles.storyCardScroll}
            showsVerticalScrollIndicator={false}
          >
            <WorkoutShareCard
              ref={shareCardRef}
              workoutData={workoutData}
              userName={userProfile?.name || userProfile?.username}
              userAvatar={userProfile?.profile_image_url}
              accentColor={colors.tint}
              customBgPhoto={customBgPhoto}
              newPRs={newPRs}
            />
          </ScrollView>

          {/* Barra inferior de acciones Story Studio */}
          <View style={styles.storyFooter}>
            <TouchableOpacity
              onPress={() => void handleShareWorkout()}
              disabled={isSharing}
              activeOpacity={0.85}
              style={{ width: '100%', borderRadius: 20, overflow: 'hidden' }}
            >
              <LinearGradient
                colors={['#f09433', '#dc2743', '#bc1888']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.storyShareBtn}
              >
                {isSharing ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Share2 size={18} color="#ffffff" />
                    <Text style={styles.storyShareBtnText}>Compartir en Stories y Redes</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setIsStoryView(false)}
              activeOpacity={0.75}
              style={styles.storyBackLink}
            >
              <ArrowLeft size={13} color="rgba(255,255,255,0.72)" />
              <Text style={styles.storyBackLinkText}>
                {isShareMode ? 'Ver desglose de ejercicios' : 'Volver al resumen'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={[styles.overlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.45)' }]}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: getThemedModalSurfaceColor(theme),
                borderColor: getThemedModalBorderColor(theme),
              },
            ]}
          >
            <ModalThemeBackground theme={theme} />

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Header */}
              <View style={styles.trophyWrapper}>
                {!isShareMode && (
                  <View
                    style={[
                      styles.trophyCircle,
                      {
                        backgroundColor: colors.tint + '20',
                        borderColor: colors.tint + '40',
                      },
                    ]}
                  >
                    <Trophy size={42} color={colors.tint} />
                  </View>
                )}

                <Text style={[styles.title, { color: colors.text }]}>
                  {isShareMode ? 'Detalle de Sesión' : '¡Entrenamiento Completado!'}
                </Text>
                <Text style={[styles.routineName, { color: colors.tint }]}>
                  {workoutData.routineName || 'Sesión de Entrenamiento'}
                </Text>
                {isShareMode && sessionDateLabel && (
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4, fontWeight: '600' }}>
                    {sessionDateLabel}
                  </Text>
                )}
              </View>

              {/* Stats Grid Liquid Glass */}
              <View style={styles.statsGrid}>
                {/* Tiempo */}
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)',
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.06)',
                    },
                  ]}
                >
                  <Clock size={18} color="#3b82f6" style={{ marginBottom: 6 }} />
                  <Text style={[styles.statVal, { color: colors.text }]}>
                    {formatWorkoutTime(workoutData.duration_seconds || 0)}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>TIEMPO</Text>
                </View>

                {/* Calorías */}
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)',
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.06)',
                    },
                  ]}
                >
                  <Flame size={18} color="#f97316" style={{ marginBottom: 6 }} />
                  <Text style={[styles.statVal, { color: colors.text }]}>
                    {workoutData.calories_burned || 0}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>KCAL</Text>
                </View>

                {/* Volumen */}
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)',
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.06)',
                    },
                  ]}
                >
                  <Dumbbell size={18} color={colors.tint} style={{ marginBottom: 6 }} />
                  <Text style={[styles.statVal, { color: colors.text }]}>
                    {Math.round(totalVolumeKg)} kg
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>VOLUMEN</Text>
                </View>

                {/* Series */}
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)',
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.06)',
                    },
                  ]}
                >
                  <CheckCircle2 size={18} color="#22c55e" style={{ marginBottom: 6 }} />
                  <Text style={[styles.statVal, { color: colors.text }]}>
                    {totalSetsCount}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>SERIES</Text>
                </View>
              </View>

              {/* Desglose de ejercicios en modo compartir / detalle */}
              {isShareMode && Array.isArray(workoutData.details) && workoutData.details.length > 0 && (
                <View style={{ width: '100%', gap: 10, marginBottom: 18 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                    Detalle de Ejercicios
                  </Text>
                  {workoutData.details.map((ex: any, exIdx: number) => (
                    <View
                      key={`${ex.exerciseName || 'ex'}-${exIdx}`}
                      style={{
                        padding: 12,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                        gap: 8,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                        {ex.exerciseName || ex.name || 'Ejercicio'}
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {(Array.isArray(ex.setsDone) ? ex.setsDone : []).map((set: any, setIdx: number) => (
                          <View
                            key={setIdx}
                            style={{
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                              borderRadius: 8,
                              backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                            }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.textSecondary }}>
                              {`${set.weight_kg || 0} kg × ${set.reps || 0}${set.is_dropset ? ' (Drop)' : set.is_warmup ? ' (Calent.)' : ''}`}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ))}

                  {workoutData.notes ? (
                    <View
                      style={{
                        padding: 12,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                        gap: 4,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>Notas</Text>
                      <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>{workoutData.notes}</Text>
                    </View>
                  ) : null}
                </View>
              )}

              {/* Objetivo concreto para la próxima sesión (solo post-entreno) */}
              {!isShareMode && nextSessionTarget && (
                <View
                  style={{
                    width: '100%',
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: colors.tint + '44',
                    backgroundColor: colors.tint + '14',
                    padding: 14,
                    marginBottom: 16,
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 12,
                      backgroundColor: colors.tint + '24',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: 2,
                    }}
                  >
                    <Target size={18} color={colors.tint} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10, fontWeight: '900', color: colors.tint, letterSpacing: 0.6, marginBottom: 3 }}>
                      OBJETIVO PARA TU PRÓXIMA SESIÓN
                    </Text>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 3 }}>
                      {nextSessionTarget.headline}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 17 }}>
                      {nextSessionTarget.detail}
                    </Text>
                  </View>
                </View>
              )}

              {/* Oferta de recordatorio tras el entreno */}
              {reminderEligible && showReminderOffer && (
                <View
                  style={{
                    width: '100%',
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                    padding: 14,
                    marginBottom: 16,
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: colors.tint + '20',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Bell size={16} color={colors.tint} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                        ¿Te avisamos para tu próximo entreno?
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                        Elige hora y activa push + email (puedes cambiarlo luego).
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {[9, 12, 16, 18, 20, 21].map(hour => {
                      const active = selectedOfferHour === hour;
                      return (
                        <TouchableOpacity
                          key={hour}
                          onPress={() => setSelectedOfferHour(hour)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 10,
                            borderWidth: 1,
                            backgroundColor: active ? colors.tint : 'transparent',
                            borderColor: active ? colors.tint : colors.border,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '800',
                              color: active ? getContrastTextColor(colors.tint) : colors.text,
                            }}
                          >
                            {`${String(hour).padStart(2, '0')}:00`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={handleAcceptReminderOffer}
                      disabled={savingReminderOffer}
                      style={{
                        flex: 1,
                        backgroundColor: colors.tint,
                        borderRadius: 12,
                        paddingVertical: 9,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: getContrastTextColor(colors.tint) }}>
                        Activar avisos
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleDismissReminderOffer}
                      style={{
                        paddingHorizontal: 14,
                        borderRadius: 12,
                        paddingVertical: 9,
                        borderWidth: 1,
                        borderColor: colors.border,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                        Ahora no
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Invitación rápida post-entreno */}
              {!isShareMode && (
                <View
                  style={{
                    width: '100%',
                    borderRadius: 18,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                    padding: 13,
                    marginBottom: 14,
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: colors.tint + '22',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <FontAwesome5 name="gift" size={14} color={colors.tint} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>
                        ¿Invitas a alguien a entrenar contigo?
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textSecondary, lineHeight: 16 }}>
                        Ganad +1.000 XP cada uno y desbloquea los temas Galaxia, Desierto y Océano.
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      const code = userProfile?.referral_code || '';
                      const link = `https://profitnessglass.es/register?ref=${code}`;
                      void Share.share({
                        title: 'Únete a Pro Fitness Glass',
                        message: `¡Acabo de completar mi entrenamiento en Pro Fitness Glass! Regístrate gratis con mi enlace: ${link}`,
                        url: link,
                      }).catch(() => {});
                    }}
                    activeOpacity={0.8}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 7,
                      backgroundColor: colors.tint,
                      borderRadius: 12,
                      paddingVertical: 9,
                      paddingHorizontal: 12,
                    }}
                  >
                    <FontAwesome5 name="share-alt" size={12} color={getContrastTextColor(colors.tint)} />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: getContrastTextColor(colors.tint) }}>
                      Invitar (+1.000 XP)
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Botón Abrir Story Studio para compartir */}
              <TouchableOpacity
                onPress={() => setIsStoryView(true)}
                activeOpacity={0.85}
                style={{ width: '100%', borderRadius: 22, overflow: 'hidden', marginBottom: 10 }}
              >
                <LinearGradient
                  colors={['#f09433', '#dc2743', '#bc1888']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.finishBtn}
                >
                  <Share2 size={17} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={styles.finishBtnText}>Compartir en Redes Sociales</Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Botón Finalizar / Cerrar */}
              <TouchableOpacity
                onPress={handleFinish}
                style={[
                  styles.finishBtn,
                  isShareMode
                    ? {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                        borderWidth: 1,
                        borderColor: colors.border,
                      }
                    : {
                        backgroundColor: colors.tint,
                        shadowColor: colors.tint,
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.4,
                        shadowRadius: 10,
                        elevation: 6,
                      },
                ]}
                activeOpacity={0.82}
              >
                <Text
                  style={[
                    styles.finishBtnText,
                    { color: isShareMode ? colors.textSecondary : getContrastTextColor(colors.tint) },
                  ]}
                >
                  {isShareMode ? 'Cerrar' : 'Volver a Rutinas'}
                </Text>
                {!isShareMode && (
                  <ArrowRight size={18} color={getContrastTextColor(colors.tint)} style={{ marginLeft: 6 }} />
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  storyOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  storyHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  storyBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  storyBrandIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyBrandTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  storyBrandSub: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 10.5,
    fontWeight: '600',
  },
  storyHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storyAddPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  storyAddPhotoText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  storyRemovePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(239,68,68,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.4)',
  },
  storyRemovePhotoText: {
    color: '#f87171',
    fontSize: 12,
    fontWeight: '800',
  },
  storyCardScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  storyFooter: {
    width: '100%',
    gap: 10,
    paddingTop: 8,
    alignItems: 'center',
  },
  storyShareBtn: {
    width: '100%',
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  storyShareBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
  storyBackLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  storyBackLinkText: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12.5,
    fontWeight: '700',
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '85%',
    borderRadius: 36,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  scrollContent: {
    padding: 24,
    alignItems: 'center',
  },
  trophyWrapper: {
    alignItems: 'center',
    marginBottom: 20,
  },
  trophyCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 4,
    letterSpacing: -0.4,
  },
  routineName: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
    marginBottom: 24,
  },
  statCard: {
    width: '48%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  finishBtn: {
    width: '100%',
    height: 52,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fff',
  },
});
