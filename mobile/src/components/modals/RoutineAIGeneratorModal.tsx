/* mobile/src/components/modals/RoutineAIGeneratorModal.tsx */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Dumbbell,
  Info,
  PlayCircle,
  ShieldAlert,
  UserCheck,
  Wand2,
  Zap,
} from 'lucide-react-native';
import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { getContrastTextColor } from '@/utils/colorUtils';
import { GlassButton, LiquidCloseButton } from '@/components/ui/GlassButton';
import { generateRoutineWithAI } from '@/services/aiService';
import { SwipeableBottomSheet, getAppleSheetCardStyle } from '@/components/ui/SwipeableBottomSheet';
import { LiquidGlassSlidingTabs } from '@/components/ui/LiquidGlassSlidingTabs';

interface RoutineAIGeneratorModalProps {
  visible: boolean;
  onClose: () => void;
  onGenerate: (routine: any) => void;
}

const LEVEL_OPTIONS = [
  { key: 'principiante', label: 'Principiante' },
  { key: 'intermedio', label: 'Intermedio' },
  { key: 'avanzado', label: 'Avanzado' },
];

const EQUIPMENT_OPTIONS = [
  { key: 'gym', label: 'Gimnasio' },
  { key: 'dumbbells', label: 'Mancuernas' },
  { key: 'bodyweight', label: 'Corporal' },
];

const DURATION_OPTIONS = [
  { key: '30', label: '30 min' },
  { key: '45', label: '45 min' },
  { key: '60', label: '60 min' },
  { key: '75', label: '75 min' },
];

const FOCUS_OPTIONS = [
  'Full Body',
  'Pecho',
  'Espalda',
  'Pierna',
  'Hombros',
  'Brazos',
  'Glúteo',
  'Core',
];

export function RoutineAIGeneratorModal({
  visible,
  onClose,
  onGenerate,
}: RoutineAIGeneratorModalProps) {
  const theme = useAppStore((state: any) => state.theme) || 'oled';
  const userProfile = useAppStore((state: any) => state.userProfile);
  const isAdmin = userProfile?.role === 'admin';
  const colors = useAppColors();
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isIOS = Platform.OS === 'ios';

  const scrollRef = useRef<any>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [level, setLevel] = useState('intermedio');
  const [equipment, setEquipment] = useState('gym');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [focus, setFocus] = useState<string[]>([]);
  const [userPrompt, setUserPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gamification = useAppStore((state: any) => state.gamification) || {};
  const [remainingUses, setRemainingUses] = useState<number | null>(
    gamification.ai_queries_remaining ?? null
  );
  const dailyLimit = gamification.ai_queries_limit || 5;

  const isLimitReached = !isAdmin && remainingUses !== null && remainingUses <= 0;
  const canSubmit = !isLoading && !isLimitReached && (focus.length > 0 || userPrompt.trim().length >= 3);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [showInfo, visible]);

  const toggleFocus = (item: string) => {
    setFocus((prev) => {
      if (item === 'Full Body') {
        return prev.includes('Full Body') ? [] : ['Full Body'];
      }
      const withoutFull = prev.filter((x) => x !== 'Full Body');
      return withoutFull.includes(item)
        ? withoutFull.filter((x) => x !== item)
        : [...withoutFull, item];
    });
  };

  const handleClose = () => {
    if (isLoading) return;
    setShowInfo(false);
    onClose();
  };

  const handleGenerate = async () => {
    if (!canSubmit) return;
    setIsLoading(true);
    setError(null);

    try {
      const res: any = await generateRoutineWithAI({
        prompt: userPrompt.trim(),
        level,
        equipment,
        durationMinutes,
        focus,
      });

      if (res.remaining !== undefined) setRemainingUses(res.remaining);

      const generated = res?.routine;
      if (!generated || !Array.isArray(generated.exercises) || generated.exercises.length === 0) {
        throw new Error('La IA no devolvió ejercicios válidos. Intenta concretar un poco más.');
      }

      const formattedRoutine = {
        ...generated,
        exercises: generated.exercises.map((ex: any, idx: number) => ({
          ...ex,
          tempId: `temp_ai_${Date.now()}_${idx}`,
          exercise_list_id: ex.exercise_list_id || ex.id,
          sets: Number(ex.sets) || 3,
          reps: String(ex.reps || '10-12'),
          rest_seconds: Number(ex.rest_seconds) || 90,
          exercise_order: idx,
        })),
      };

      onGenerate(formattedRoutine);
      setShowInfo(false);
      onClose();
      setUserPrompt('');
      setFocus([]);
    } catch (err: any) {
      const data = err?.response?.data || {};
      const errorMsg = data.error || err?.message || 'Error al generar la rutina.';
      setError(errorMsg);
      if (data.remaining !== undefined) setRemainingUses(data.remaining);
      if (!isAdmin && (errorMsg.includes('agotado') || errorMsg.includes('Límite'))) {
        setRemainingUses(0);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const contrastOnTint = getContrastTextColor(colors.tint);

  const renderChip = (label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      disabled={isLoading || isLimitReached}
      onPress={onPress}
      activeOpacity={0.78}
      style={[
        styles.chip,
        {
          backgroundColor: active
            ? colors.tint
            : isDark
            ? 'rgba(255,255,255,0.07)'
            : 'rgba(0,0,0,0.05)',
          borderColor: active ? colors.tint : colors.border,
          opacity: isLimitReached ? 0.5 : 1,
        },
      ]}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: '700',
          color: active ? contrastOnTint : colors.textSecondary,
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <SwipeableBottomSheet
      scrollable
      visible={visible}
      onClose={handleClose}
      isDark={isDark}
      backgroundColor={colors.card}
      maxHeight="92%"
      avoidKeyboard
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          {showInfo ? (
            <GlassButton
              theme={theme}
              onPress={() => setShowInfo(false)}
              accessibilityLabel="Volver"
              style={styles.infoBtn}
              noShadow
            >
              <ArrowLeft size={17} color={colors.text} />
            </GlassButton>
          ) : (
            <View style={[styles.headerIconBox, { backgroundColor: colors.tint + '22' }]}>
              <Wand2 size={19} color={colors.tint} />
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.title, { color: colors.text }]}>
              {showInfo ? 'Cómo funciona la IA' : 'Generar con IA'}
            </Text>
            <Text numberOfLines={1} style={[styles.subtitle, { color: colors.textSecondary }]}>
              {showInfo ? 'Todo lo que debes saber' : 'Adaptada a tu perfil y catálogo'}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {!showInfo && (
            <GlassButton
              theme={theme}
              onPress={() => setShowInfo(true)}
              accessibilityLabel="Información sobre cómo funciona la IA"
              style={styles.infoBtn}
              noShadow
            >
              <Info size={17} color={colors.textSecondary} />
            </GlassButton>
          )}
          <LiquidCloseButton onPress={handleClose} disabled={isLoading} size={34} iconColor={colors.textSecondary} />
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        bounces={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 20 }}
      >
        {showInfo ? (
          <View style={{ gap: 10 }}>
            <View style={[styles.infoCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <UserCheck size={18} color={colors.tint} style={{ marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: colors.text }]}>Tiene en cuenta tu perfil real</Text>
                <Text style={[styles.infoBody, { color: colors.textSecondary }]}>
                  Usa tu objetivo (ganar masa, perder grasa, recomp o salud), edad, sexo, peso, nivel/equipo/duración elegidos y tus últimos 7 días entrenados para evitar repetir fatiga reciente.
                </Text>
              </View>
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <PlayCircle size={18} color="#0ea5e9" style={{ marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: colors.text }]}>100% ejercicios reales con vídeo</Text>
                <Text style={[styles.infoBody, { color: colors.textSecondary }]}>
                  Solo usa ejercicios de nuestro catálogo por ID numérico: nunca inventa ejercicios fantasma y cada uno trae vídeo, imagen y pista de técnica.
                </Text>
              </View>
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Dumbbell size={18} color="#10b981" style={{ marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: colors.text }]}>Reglas reales de entrenamiento</Text>
                <Text style={[styles.infoBody, { color: colors.textSecondary }]}>
                  Compuestos primero y aislamiento/core al final; descansos acordes a la demanda (120–150 s pesados, 90 s moderados, 45–60 s accesorios); sin duplicados y adaptada a tu nivel.
                </Text>
              </View>
            </View>

            <View style={[styles.infoCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Clock size={18} color="#f59e0b" style={{ marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: colors.text }]}>Consejos y límites</Text>
                <Text style={[styles.infoBody, { color: colors.textSecondary }]}>
                  {'• Avisa si tienes molestias o qué máquinas prefieres.\n• Genera 1 sesión por consulta (4–8 ejercicios).\n• Hasta 5 consultas diarias (recarga a medianoche, 30 s entre envíos).'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.infoCard,
                { backgroundColor: 'rgba(245,158,11,0.1)', borderColor: 'rgba(245,158,11,0.3)' },
              ]}
            >
              <ShieldAlert size={18} color="#f59e0b" style={{ marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: colors.text }]}>Seguridad y entrenador personal</Text>
                <Text style={[styles.infoBody, { color: colors.textSecondary }]}>
                  La IA orienta y agiliza, pero no sustituye valoración médica ni a un entrenador personal. Si tienes lesiones o buscas un plan semanal a medida, escríbenos en Asesoría.
                </Text>
              </View>
            </View>

            <GlassButton
              theme={theme}
              color={colors.tint}
              onPress={() => setShowInfo(false)}
              style={{ marginTop: 4, borderRadius: 16, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: contrastOnTint, fontSize: 14.5, fontWeight: '800' }}>
                Entendido, crear mi rutina
              </Text>
            </GlassButton>
          </View>
        ) : (
          <>
            <View style={{ gap: 6 }}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>NIVEL</Text>
              <LiquidGlassSlidingTabs
                items={LEVEL_OPTIONS}
                selectedKey={level}
                onSelect={(key) => { if (!isLoading && !isLimitReached) setLevel(key); }}
                height={42}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>EQUIPO DISPONIBLE</Text>
              <LiquidGlassSlidingTabs
                items={EQUIPMENT_OPTIONS}
                selectedKey={equipment}
                onSelect={(key) => { if (!isLoading && !isLimitReached) setEquipment(key); }}
                height={42}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>DURACIÓN APROXIMADA</Text>
              <LiquidGlassSlidingTabs
                items={DURATION_OPTIONS}
                selectedKey={String(durationMinutes)}
                onSelect={(key) => { if (!isLoading && !isLimitReached) setDurationMinutes(Number(key)); }}
                height={42}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                ENFOQUE MUSCULAR (VARIOS)
              </Text>
              <View style={styles.chipRow}>
                {FOCUS_OPTIONS.map((item) =>
                  renderChip(item, focus.includes(item), () => toggleFocus(item))
                )}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                DETALLES EXTRA (OPCIONAL SI ELIGES ENFOQUE)
              </Text>
              <TextInput
                value={userPrompt}
                onChangeText={setUserPrompt}
                editable={!isLoading && !isLimitReached}
                placeholder="Ej: Molestia en el hombro derecho, prefiero poleas o máquinas..."
                placeholderTextColor={colors.textSecondary + '80'}
                multiline
                style={[
                  styles.textarea,
                  {
                    backgroundColor: colors.background,
                    borderColor: isLimitReached ? colors.border : colors.tint + '44',
                    borderWidth: isIOS ? StyleSheet.hairlineWidth : 1,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            {error && (
              <View style={[getAppleSheetCardStyle(isDark, 14), styles.errorBox]}>
                <AlertCircle size={18} color="#ef4444" style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontSize: 12.5, color: '#ef4444', fontWeight: '600' }}>
                  {error}
                </Text>
              </View>
            )}

            {remainingUses !== null && !isAdmin && !error && (
              <View
                style={[
                  styles.creditsBox,
                  {
                    backgroundColor: remainingUses === 0 ? 'rgba(239,68,68,0.08)' : colors.tint + '12',
                    borderColor: remainingUses === 0 ? 'rgba(239,68,68,0.28)' : colors.tint + '30',
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Zap size={16} color={remainingUses === 0 ? '#ef4444' : colors.tint} />
                  <View>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '900',
                        color: remainingUses === 0 ? '#ef4444' : colors.text,
                      }}
                    >
                      CRÉDITOS IA
                    </Text>
                    <Text style={{ fontSize: 10.5, color: colors.textSecondary }}>
                      Recarga a medianoche
                    </Text>
                  </View>
                </View>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '900',
                    color: remainingUses === 0 ? '#ef4444' : colors.tint,
                  }}
                >
                  {remainingUses}/{dailyLimit}
                </Text>
              </View>
            )}

            <GlassButton
              theme={theme}
              color={canSubmit ? colors.tint : undefined}
              disabled={!canSubmit}
              onPress={() => void handleGenerate()}
              style={{
                borderRadius: 16,
                paddingVertical: 14,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 8,
                opacity: canSubmit ? 1 : 0.55,
              }}
            >
              {isLoading ? (
                <>
                  <ActivityIndicator size="small" color={contrastOnTint} />
                  <Text style={{ color: contrastOnTint, fontSize: 14.5, fontWeight: '800' }}>
                    Diseñando tu sesión...
                  </Text>
                </>
              ) : isLimitReached ? (
                <>
                  <AlertCircle size={17} color={colors.textSecondary} />
                  <Text style={{ color: colors.textSecondary, fontSize: 14.5, fontWeight: '800' }}>
                    Límite alcanzado
                  </Text>
                </>
              ) : (
                <>
                  <Wand2 size={17} color={canSubmit ? contrastOnTint : colors.textSecondary} />
                  <Text
                    style={{
                      color: canSubmit ? contrastOnTint : colors.textSecondary,
                      fontSize: 14.5,
                      fontWeight: '800',
                    }}
                  >
                    Generar rutina
                  </Text>
                </>
              )}
            </GlassButton>
          </>
        )}
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  headerIconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  infoBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '800' },
  subtitle: { fontSize: 11.5, marginTop: 1 },
  sectionLabel: { fontSize: 10.5, fontWeight: '900', letterSpacing: 0.6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  textarea: {
    borderRadius: 16,
    padding: 13,
    fontSize: 14,
    minHeight: 86,
    textAlignVertical: 'top',
  },
  errorBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderColor: 'rgba(239,68,68,0.28)',
    borderWidth: 1,
  },
  creditsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  infoCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  infoTitle: { fontSize: 12.5, fontWeight: '800' },
  infoBody: { fontSize: 11.5, lineHeight: 16.5, marginTop: 2 },
});

export default RoutineAIGeneratorModal;
