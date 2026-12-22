import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Platform, KeyboardAvoidingView, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { 
  ArrowDown, Minus, ArrowUp, Edit, ChevronRight, 
  Check, Activity, Scale, User, ChevronLeft, Sparkles,
  Coffee, Footprints, Dumbbell, Trophy, BellRing, Mail, Clock
} from 'lucide-react-native';
import useAppStore from '@/store/useAppStore';
import { Colors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useColorScheme as useDeviceColorScheme } from '@/hooks/use-color-scheme';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as userService from '@/services/userService';
import { createRoutine } from '@/services/routineService';
import Animated, { FadeInRight, FadeInLeft, FadeOut } from 'react-native-reanimated';
import { GlassButton } from '@/components/ui/GlassButton';
import { getContrastColor, getContrastTextColor } from '@/utils/colorUtils';
import { getInitialTabRouteForMode, setStoredAppMode, setStoredCardioDiscipline, type AppModeId, type CardioDisciplineId } from '@/utils/appMode';
import { EMAIL_CONSENT_TEXT, EMAIL_CONSENT_VERSION } from '@/config/emailConsent';
import { PUSH_CONSENT_VERSION } from '@/config/settingsSections';
import { registerDeviceForPushNotifications } from '@/services/nativeNotifications';
import { updatePushPreferences } from '@/services/notificationService';

const STARTER_SPLIT_CONFIG: Record<string, Array<{ name: string; description: string; keywords: string[]; sets: number; reps: string }>> = {
  lose: [
    {
      name: 'Día 1: Circuito Metabólico A',
      description: 'Alta intensidad enfocada en tren inferior y cardio.',
      keywords: ['Squat', 'Sentadilla', 'Zancada', 'Lunge', 'Burpee', 'Jumping', 'Comba'],
      sets: 4,
      reps: '15-20',
    },
    {
      name: 'Día 2: Circuito Metabólico B',
      description: 'Enfoque en tren superior y core para quemar calorías.',
      keywords: ['Push Up', 'Flexiones', 'Plank', 'Plancha', 'Row', 'Remo', 'Mountain', 'Escalador'],
      sets: 4,
      reps: '12-15',
    },
    {
      name: 'Día 3: Full Body Burn',
      description: 'Rutina de cuerpo completo para maximizar el gasto energético semanal.',
      keywords: ['Deadlift', 'Peso Muerto', 'Press', 'Thruster', 'Swing', 'Kettlebell', 'Cardio'],
      sets: 3,
      reps: '15',
    },
  ],
  gain: [
    {
      name: 'Día 1: Empuje (Push)',
      description: 'Pecho, Hombros y Tríceps. Enfoque en fuerza e hipertrofia.',
      keywords: ['Bench Press', 'Press de Banca', 'Overhead', 'Militar', 'Push Up', 'Flexiones', 'Triceps', 'Lateral', 'Aperturas', 'Fly'],
      sets: 3,
      reps: '8-12',
    },
    {
      name: 'Día 2: Tracción (Pull)',
      description: 'Espalda y Bíceps. Construcción de la cadena posterior.',
      keywords: ['Pull Up', 'Dominada', 'Row', 'Remo', 'Deadlift', 'Peso Muerto', 'Curl', 'Jalón', 'Lat'],
      sets: 3,
      reps: '8-12',
    },
    {
      name: 'Día 3: Pierna (Legs)',
      description: 'Entrenamiento completo de tren inferior.',
      keywords: ['Squat', 'Sentadilla', 'Leg Press', 'Prensa', 'Lunge', 'Zancada', 'Extension', 'Curl Femoral', 'Calf', 'Gemelo'],
      sets: 4,
      reps: '10-12',
    },
  ],
  recomp: [
    {
      name: 'Día 1: Torso Pesado',
      description: 'Fuerza para la parte superior del cuerpo.',
      keywords: ['Press de Banca', 'Bench', 'Row', 'Remo', 'Militar', 'Overhead', 'Pull Up', 'Dominada'],
      sets: 4,
      reps: '6-8',
    },
    {
      name: 'Día 2: Pierna Pesada',
      description: 'Fuerza y potencia para el tren inferior.',
      keywords: ['Squat', 'Sentadilla', 'Deadlift', 'Peso Muerto', 'Prensa', 'Leg Press', 'Hip Thrust'],
      sets: 4,
      reps: '6-8',
    },
    {
      name: 'Día 3: Full Body Hipertrofia',
      description: 'Volumen y bombeo para todo el cuerpo.',
      keywords: ['Curl', 'Extension', 'Lateral', 'Fly', 'Aperturas', 'Zancada', 'Lunge', 'Face Pull'],
      sets: 3,
      reps: '12-15',
    },
  ],
  maintain: [
    {
      name: 'Día 1: Full Body A',
      description: 'Ejercicios compuestos básicos.',
      keywords: ['Squat', 'Sentadilla', 'Bench', 'Press de Banca', 'Row', 'Remo'],
      sets: 3,
      reps: '10',
    },
    {
      name: 'Día 2: Movilidad y Core',
      description: 'Recuperación activa, abdominales y estabilidad.',
      keywords: ['Plank', 'Plancha', 'Crunch', 'Abdominal', 'Stretch', 'Estiramiento', 'Yoga', 'Bird Dog'],
      sets: 3,
      reps: '15',
    },
    {
      name: 'Día 3: Full Body B',
      description: 'Variaciones de ejercicios compuestos.',
      keywords: ['Deadlift', 'Peso Muerto', 'Militar', 'Press', 'Lunge', 'Zancada', 'Dominada', 'Pull Up'],
      sets: 3,
      reps: '10',
    },
  ],
};

const ACTIVITY_LEVELS = [
  { v: 1.2, t: 'Sedentario', d: 'Poco o nada de ejercicio.', icon: Coffee },
  { v: 1.375, t: 'Ligero', d: 'Ejercicio ligero 1-3 días/semana.', icon: Footprints },
  { v: 1.55, t: 'Moderado', d: 'Ejercicio moderado 3-5 días/semana.', icon: Activity },
  { v: 1.725, t: 'Activo', d: 'Ejercicio fuerte 6-7 días/semana.', icon: Dumbbell },
  { v: 1.9, t: 'Atleta', d: 'Ejercicio muy fuerte o doble sesión.', icon: Trophy }
];

const getGoalLabel = (val: string) => {
  switch (val) {
    case 'lose': return 'Perder Grasa';
    case 'gain': return 'Ganar Músculo';
    case 'recomp': return 'Recomposición';
    case 'maintain': return 'Mantenimiento';
    default: return '';
  }
};

const StoryProgress = ({ total, current, colors }: { total: number, current: number, colors: any }) => (
  <View style={{ flexDirection: 'row', gap: 8, width: '100%', paddingHorizontal: 24, zIndex: 50, marginTop: 12 }}>
    {Array.from({ length: total }).map((_, idx) => (
      <View key={idx} style={{ height: 6, flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden' }}>
        <View style={{ height: '100%', backgroundColor: colors.tint, width: idx + 1 <= current ? '100%' : '0%' }} />
      </View>
    ))}
  </View>
);


const GiantInput = ({ value, onChangeText, keyboardType, placeholder, unit, colors, autoFocus = false }: any) => {
  const [isFocused, setIsFocused] = useState(false);
  
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' }}>
      <View style={{ 
        borderBottomWidth: 3, 
        borderBottomColor: isFocused ? colors.tint : 'transparent',
        paddingBottom: 4,
        shadowColor: colors.tint,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: isFocused ? 0.3 : 0,
        shadowRadius: 8,
      }}>
        <TextInput 
          style={[styles.giantInput, { color: colors.text, minWidth: 250 }]}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary + '25'}
          selectionColor={colors.tint}
          cursorColor={colors.tint}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          autoFocus={autoFocus}
        />
      </View>
      <Text style={[styles.unit, { color: isFocused ? colors.tint : colors.textSecondary, marginBottom: 12, marginLeft: 12,  }]}>{unit}</Text>
    </View>
  );
};

const BigOptionButton = ({ selected, onPress, title, desc, icon: Icon, colors, colorScheme }: any) => (
  <GlassButton
    theme={colorScheme}
    color={undefined}
    onPress={onPress}
    style={[styles.bigOptionBtn, { marginBottom: 16, borderColor: selected ? colors.tint : (colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)') }]}
  >
      {selected && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.tint, opacity: colorScheme === 'light' ? 0.2 : 0.3 }]} />
      )}
      <View style={[styles.iconBox, { backgroundColor: selected ? (colorScheme === 'light' ? '#fff' : 'rgba(255,255,255,0.2)') : colors.card + '50' }]}>
        <Icon size={28} color={selected ? (colorScheme === 'light' ? colors.tint : '#fff') : colors.text} />
      </View>
      <View style={{ flex: 1, marginLeft: 16 }}>
        <Text style={[styles.optionTitle, { color: selected ? (colorScheme === 'light' ? colors.text : '#fff') : colors.text }]}>{title}</Text>
        <Text style={[styles.optionDesc, { color: selected ? (colorScheme === 'light' ? colors.textSecondary : 'rgba(255,255,255,0.8)') : colors.textSecondary }]}>{desc}</Text>
      </View>
      {selected && <Check size={24} color={colorScheme === 'light' ? colors.tint : "#fff"} strokeWidth={3} style={{ marginLeft: 8 }} />}
  </GlassButton>
);

const StepWrapper = ({ children, stepNum, currentStep, direction }: { children: React.ReactNode, stepNum: number, currentStep: number, direction: 'left' | 'right' }) => {
  if (currentStep !== stepNum) return null;
  return (
    <Animated.View style={{ width: '100%', flex: 1, paddingHorizontal: 24, paddingBottom: 120 }}>
      {children}
    </Animated.View>
  );
};

export default function Onboarding() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const storeAccent = useAppStore(state => state.accent);
  const userProfile = useAppStore(state => state.userProfile);
  
  const baseColors = useTheme();
  const rawColorScheme = useDeviceColorScheme();
    const theme = useAppStore(state => state.theme) || 'oled';
  
  const colors = { ...baseColors, ...(storeAccent ? { tint: storeAccent } : {}) };
  const colorScheme = rawColorScheme === 'light' ? 'light' : 'dark';
  const blurTint = colorScheme;
  
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [direction, setDirection] = useState('right');
  
  const [optInPush, setOptInPush] = useState(false);
  const [optInEmail, setOptInEmail] = useState(false);
  const [optInHour, setOptInHour] = useState(18);
  const canOfferEmailInOnboarding = Boolean(
    userProfile?.email &&
      !String(userProfile.email).endsWith('@x-auth.local') &&
      !userProfile?.email_marketing_consent
  );
  const canOfferPushInOnboarding = !userProfile?.push_notifications;

  const [formData, setFormData] = useState(() => {
    let prefilledGoal = 'lose';
    let prefilledWeight = '';
    try {
      const quizRaw = typeof localStorage !== 'undefined' ? localStorage.getItem('temp_onboarding_data') : null;
      if (quizRaw) {
        const quiz = JSON.parse(quizRaw);
        if (quiz.currentWeight) prefilledWeight = String(quiz.currentWeight);
        if (quiz.goal === 'muscle') prefilledGoal = 'gain';
        else if (quiz.goal === 'hybrid') prefilledGoal = 'recomp';
        else if (quiz.goal === 'lose') prefilledGoal = 'lose';
      }
    } catch {}
    return {
      gender: 'male',
      age: '',
      height: '',
      weight: prefilledWeight,
      activityLevel: 1.55,
      goal: prefilledGoal,
      appMode: 'normal' as AppModeId,
      cardioDiscipline: 'all' as CardioDisciplineId,
    };
  });

  const handleNext = () => {
    if (step === 1 && (!formData.age || parseInt(formData.age) < 10 || parseInt(formData.age) > 100)) return alert('Introduce una edad válida (10-100)');
    if (step === 2 && (!formData.height || !formData.weight)) return alert('Por favor, completa tus medidas');
    setDirection('right');
    setStep(s => Math.min(5, s + 1));
  };
  
  const handleBack = () => {
    setDirection('left');
    setStep(s => Math.max(1, s - 1));
  };

  const isStepValid = (() => {
    if (step === 1) {
      const age = parseInt(formData.age);
      return !isNaN(age) && age >= 10 && age <= 100;
    }
    if (step === 2) return !!formData.height && !!formData.weight;
    if (step === 3) return !!formData.activityLevel;
    if (step === 4) return !!formData.goal;
    return true; // Step 5 is review
  })();

  const handleSubmit = async () => {
    setIsLoading(true);
    try {
      const currentWeight = parseFloat(formData.weight);
      const rawGoal = formData.goal || 'maintain';
      const safeGoal = rawGoal === 'recomp' ? 'maintain' : rawGoal;
      let safeTargetWeight = currentWeight;

      if (safeGoal === 'lose') safeTargetWeight = currentWeight - 5;
      else if (safeGoal === 'gain') safeTargetWeight = currentWeight + 5;

      // Generar plan inicial de 3 rutinas acorde al objetivo
      try {
        const allExercises: any[] = (await (useAppStore.getState() as any).getOrFetchAllExercises?.()) || [];
        const splitTemplates = STARTER_SPLIT_CONFIG[rawGoal] || STARTER_SPLIT_CONFIG.maintain;
        let createdCount = 0;

        if (Array.isArray(allExercises) && allExercises.length > 0) {
          for (const routineConfig of splitTemplates) {
            const dayExercises: any[] = [];
            const foundIds = new Set();

            routineConfig.keywords.forEach((kw) => {
              const kwLower = kw.toLowerCase();
              const match = allExercises.find(
                (ex: any) =>
                  !foundIds.has(ex.id) &&
                  (ex.name?.toLowerCase().includes(kwLower) || ex.englishName?.toLowerCase().includes(kwLower))
              );
              if (match) {
                foundIds.add(match.id);
                dayExercises.push({
                  exercise_id: match.id,
                  name: match.name,
                  sets: routineConfig.sets,
                  reps: routineConfig.reps,
                  weight: 0,
                  rest_seconds: 60,
                });
              }
            });

            if (dayExercises.length > 0) {
              try {
                await createRoutine({
                  name: routineConfig.name,
                  description: routineConfig.description,
                  folder: 'Plan Inicial',
                  exercises: dayExercises.slice(0, 7),
                  is_public: false,
                });
                createdCount++;
              } catch (routineErr: any) {
                if (routineErr?.status === 409) createdCount++;
              }
            }
          }
        }

        if (createdCount === 0) {
          await createRoutine({
            name: `Plan Base: ${getGoalLabel(rawGoal)}`,
            description: 'Rutina inicial. ¡Añade tus ejercicios favoritos!',
            folder: 'Plan Inicial',
            exercises: [],
            is_public: false,
          }).catch(() => {});
        }
      } catch (planErr) {
        console.warn('Error generando plan inicial en onboarding mobile:', planErr);
      }

      const cleanProfileData: Record<string, any> = {
        gender: formData.gender,
        age: parseInt(formData.age, 10),
        weight: currentWeight,
        height: parseInt(formData.height, 10),
        activityLevel: parseFloat(formData.activityLevel as unknown as string),
        activity_level: parseFloat(formData.activityLevel as unknown as string),
        goal: safeGoal,
        targetWeight: safeTargetWeight,
        target_weight: safeTargetWeight
      };

      if (optInEmail && canOfferEmailInOnboarding) {
        cleanProfileData.email_marketing_consent = true;
        cleanProfileData.emailConsentVersion = EMAIL_CONSENT_VERSION;
        cleanProfileData.training_reminder_hour = optInHour;
      }

      if (optInPush && canOfferPushInOnboarding && userProfile?.id) {
        try {
          const pushRes = await registerDeviceForPushNotifications(userProfile.id);
          if (pushRes?.ok) {
            cleanProfileData.push_notifications = true;
            cleanProfileData.training_reminder_hour = optInHour;
            await updatePushPreferences('training', true, PUSH_CONSENT_VERSION).catch(() => {});
          }
        } catch {
          // No bloquea finalizar el onboarding si se rechaza o falla el permiso push
        }
      }

      await userService.updateUserProfile(cleanProfileData);
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('temp_onboarding_data');
      }
      
      useAppStore.setState(state => ({
        userProfile: { ...state.userProfile, ...cleanProfileData }
      }));

      const nextUser = useAppStore.getState().userProfile;
      const appliedMode = setStoredAppMode(formData.appMode || 'normal', nextUser);
      setStoredCardioDiscipline(formData.cardioDiscipline || 'all', nextUser);

      void (useAppStore.getState() as any).fetchInitialData?.();

      router.replace(getInitialTabRouteForMode(appliedMode, nextUser) as any);
    } catch (e: any) {
      alert('Error: ' + e.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.background }}>
      
      <View pointerEvents="none" style={[styles.orb, { top: -100, right: -100, backgroundColor: colors.tint, opacity: 0.15 }]} />
      <View pointerEvents="none" style={[styles.orb, { bottom: -100, left: -100, backgroundColor: '#3b82f6', opacity: 0.10 }]} />
      
      <View style={{ paddingTop: insets.top }}>
        <StoryProgress total={5} current={step} colors={colors} />
      </View>

      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: 40 }} keyboardShouldPersistTaps="handled">
        
        <StepWrapper currentStep={step} direction={direction} stepNum={1}>
          <View style={{ alignItems: 'center', marginBottom: 40 }}>
            <View style={{ width: 96, height: 96, marginBottom: 24, borderRadius: 48, backgroundColor: colors.tint + '1a', borderColor: colors.tint + '33', borderWidth: 1, alignItems: 'center', justifyContent: 'center' }}>
              {userProfile?.profile_picture ? (
                <Image source={{ uri: userProfile.profile_picture }} style={{ width: 96, height: 96, borderRadius: 48 }} />
              ) : (
                <Sparkles size={40} color={getContrastColor(colors.tint, theme)} />
              )}
            </View>
            <Text style={[styles.bigTitle, { color: colors.text }]}>¡Hola, {userProfile?.username || 'Atleta'}!</Text>
            <Text style={[styles.subText, { color: colors.textSecondary }]}>Configuremos tu perfil. Tu metabolismo depende de estos datos básicos.</Text>
          </View>
          
          <View style={[styles.row, { marginBottom: 32 }]}>
            {['male', 'female'].map(g => (
              <GlassButton
                key={g}
                theme={colorScheme}
                color={formData.gender === g ? colors.tint : undefined}
                onPress={() => setFormData({ ...formData, gender: g })}
                style={[styles.genderBtn, { flex: 1, borderColor: formData.gender === g ? colors.tint : (colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)') }]}
              >
                  <User size={32} strokeWidth={formData.gender === g ? 3 : 2} color={formData.gender === g ? '#fff' : colors.textSecondary} style={{ marginBottom: 16 }} />
                  <Text style={{ color: formData.gender === g ? '#fff' : colors.text, fontSize: 18, fontWeight: 'bold' }}>
                    {g === 'male' ? 'Hombre' : 'Mujer'}
                  </Text>
              </GlassButton>
            ))}
          </View>

          <View style={{ alignItems: 'center' }}>
            <Text style={{ color: colors.textSecondary, marginBottom: 8, fontSize: 12, fontWeight: 'bold', letterSpacing: 2 }}>TU EDAD</Text>
            <GiantInput
                value={formData.age}
                onChangeText={(t: string) => setFormData({ ...formData, age: t.replace(/[^0-9]/g, '') })}
                keyboardType="numeric"
                placeholder="25"
                unit="años"
                colors={colors}
              />
          </View>
        </StepWrapper>

        <StepWrapper currentStep={step} direction={direction} stepNum={2}>
          <View style={{ alignItems: 'center', marginBottom: 50 }}>
            <Text style={[styles.bigTitle, { color: colors.text }]}>Tus Medidas</Text>
            <Text style={[styles.subText, { color: colors.textSecondary }]}>Necesario para calcular tus macros con precisión milimétrica.</Text>
          </View>
          
          <View style={{ alignItems: 'center', gap: 40 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={[styles.badge, { backgroundColor: colors.tint + '20' }]}>
                <ArrowUp size={14} color={getContrastColor(colors.tint, theme)} style={{ marginRight: 6 }} />
                <Text style={[styles.badgeText, { color: getContrastColor(colors.tint, theme) }]}>ALTURA</Text>
              </View>
              <GiantInput
                value={formData.height}
                onChangeText={(t: string) => setFormData({ ...formData, height: t.replace(/[^0-9]/g, '') })}
                keyboardType="numeric"
                placeholder="175"
                unit="cm"
                colors={colors}
                autoFocus
              />
            </View>

            <View style={{ height: 1, width: '100%', backgroundColor: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)' }} />

            <View style={{ alignItems: 'center' }}>
              <View style={[styles.badge, { backgroundColor: colors.tint + '20' }]}>
                <Scale size={14} color={getContrastColor(colors.tint, theme)} style={{ marginRight: 6 }} />
                <Text style={[styles.badgeText, { color: getContrastColor(colors.tint, theme) }]}>PESO ACTUAL</Text>
              </View>
              <GiantInput
                value={formData.weight}
                onChangeText={(t: string) => setFormData({ ...formData, weight: t.replace(',', '.').replace(/[^0-9.]/g, '') })}
                keyboardType="decimal-pad"
                placeholder="70.5"
                unit="kg"
                colors={colors}
              />
            </View>
          </View>
        </StepWrapper>

        <StepWrapper currentStep={step} direction={direction} stepNum={3}>
          <View style={{ alignItems: 'center', marginBottom: 40 }}>
            <Text style={[styles.bigTitle, { color: colors.text, textAlign: 'center' }]}>Nivel de Actividad</Text>
            <Text style={[styles.subText, { color: colors.textSecondary, textAlign: 'center' }]}>Tu NEAT (actividad fuera del gym) quema más calorías que el propio entreno.</Text>
          </View>
          <View style={{ width: '100%' }}>
            {ACTIVITY_LEVELS.map(l => (
              <BigOptionButton colors={colors} colorScheme={colorScheme} key={l.v} selected={formData.activityLevel === l.v} onPress={() => setFormData({ ...formData, activityLevel: l.v })} title={l.t} desc={l.d} icon={l.icon} />
            ))}
          </View>
        </StepWrapper>

        <StepWrapper currentStep={step} direction={direction} stepNum={4}>
          <View style={{ alignItems: 'center', marginBottom: 40 }}>
            <Text style={[styles.bigTitle, { color: colors.text }]}>Tu Objetivo</Text>
            <Text style={[styles.subText, { color: colors.textSecondary }]}>Definiremos tus calorías y macronutrientes basándonos en esta elección.</Text>
          </View>
          <View style={{ width: '100%' }}>
            <BigOptionButton colors={colors} colorScheme={colorScheme} selected={formData.goal === 'lose'} onPress={() => setFormData({ ...formData, goal: 'lose' })} title="Perder Grasa" desc="Déficit calórico para definir y bajar peso." icon={ArrowDown} />
            <BigOptionButton colors={colors} colorScheme={colorScheme} selected={formData.goal === 'gain'} onPress={() => setFormData({ ...formData, goal: 'gain' })} title="Ganar Músculo" desc="Superávit ligero para hipertrofia (volumen)." icon={ArrowUp} />
            <BigOptionButton colors={colors} colorScheme={colorScheme} selected={formData.goal === 'recomp'} onPress={() => setFormData({ ...formData, goal: 'recomp' })} title="Recomposición" desc="Bajar grasa y subir músculo (mismo peso)." icon={Sparkles} />
            <BigOptionButton colors={colors} colorScheme={colorScheme} selected={formData.goal === 'maintain'} onPress={() => setFormData({ ...formData, goal: 'maintain' })} title="Mantenimiento" desc="Mantener peso mejorando rendimiento." icon={Minus} />

            <View style={{ marginTop: 14, padding: 14, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textSecondary, textTransform: 'uppercase', marginBottom: 10 }}>
                Tu enfoque principal (cambiable luego)
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[
                  { id: 'normal' as AppModeId, disc: 'all' as CardioDisciplineId, label: 'Gym / Completa' },
                  { id: 'cardio' as AppModeId, disc: 'running' as CardioDisciplineId, label: 'Runner' },
                  { id: 'cardio' as AppModeId, disc: 'cycling' as CardioDisciplineId, label: 'Ciclista' },
                  { id: 'cardio' as AppModeId, disc: 'all' as CardioDisciplineId, label: 'Cardio & GPS' },
                ].map(opt => {
                  const active =
                    opt.id === 'normal'
                      ? formData.appMode !== 'cardio'
                      : formData.appMode === 'cardio' && formData.cardioDiscipline === opt.disc;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      activeOpacity={0.75}
                      onPress={() => setFormData({ ...formData, appMode: opt.id, cardioDiscipline: opt.disc })}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 9,
                        borderRadius: 999,
                        backgroundColor: active ? colors.tint : colors.background,
                        borderWidth: 1,
                        borderColor: active ? colors.tint : colors.border,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: active ? getContrastColor(colors.tint, theme) : colors.text }}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </StepWrapper>

        <StepWrapper currentStep={step} direction={direction} stepNum={5}>
          <View style={{ alignItems: 'center', marginBottom: 40 }}>
            <LinearGradient colors={[colors.tint, colors.tint + 'cc']} style={styles.successCircle}>
              <Check size={56} color="#fff" strokeWidth={4} />
            </LinearGradient>
            <Text style={[styles.bigTitle, { color: colors.text }]}>¡Todo Listo!</Text>
            <Text style={[styles.subText, { color: colors.textSecondary }]}>Revisa tus datos. Si algo está mal, toca la tarjeta para editarlo.</Text>
          </View>

          <View style={{ width: '100%', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: colorScheme === 'light' ? 0.15 : 0, shadowRadius: 20, elevation: colorScheme === 'light' ? 5 : 0 }}>
            <BlurView intensity={colorScheme === 'light' ? 80 : 40} tint={blurTint} style={[styles.summaryCard, { borderColor: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)', backgroundColor: colorScheme === 'light' ? 'rgba(255,255,255,0.6)' : 'transparent' }]}>
            <TouchableOpacity onPress={() => { setDirection('left'); setStep(1); }} style={styles.summaryRow}>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>PERFIL</Text>
                <Text style={[styles.summaryVal, { color: colors.text }]}>{formData.gender === 'male' ? 'Hombre' : 'Mujer'}, {formData.age} años</Text>
              </View>
              <Edit size={18} color={getContrastColor(colors.tint, theme)} style={{ position: 'absolute', right: 24 }} />
            </TouchableOpacity>
            
            <View style={{ height: 1, backgroundColor: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)' }} />
            
            <TouchableOpacity onPress={() => { setDirection('left'); setStep(2); }} style={styles.summaryRow}>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>MEDIDAS</Text>
                <Text style={[styles.summaryVal, { color: colors.text }]}>{formData.height} cm   •   {formData.weight} kg</Text>
              </View>
              <Edit size={18} color={getContrastColor(colors.tint, theme)} style={{ position: 'absolute', right: 24 }} />
            </TouchableOpacity>

            <View style={{ height: 1, backgroundColor: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)' }} />
            
            <TouchableOpacity onPress={() => { setDirection('left'); setStep(3); }} style={styles.summaryRow}>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>ACTIVIDAD</Text>
                <Text style={[styles.summaryVal, { color: colors.text }]}>{ACTIVITY_LEVELS.find(a => a.v === formData.activityLevel)?.t}</Text>
              </View>
              <Edit size={18} color={getContrastColor(colors.tint, theme)} style={{ position: 'absolute', right: 24 }} />
            </TouchableOpacity>

            <View style={{ height: 1, backgroundColor: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)' }} />
            
            <TouchableOpacity onPress={() => { setDirection('left'); setStep(4); }} style={styles.summaryRow}>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>OBJETIVO</Text>
                <Text style={[styles.summaryVal, { color: getContrastColor(colors.tint, theme), textTransform: 'uppercase' }]}>{getGoalLabel(formData.goal)}</Text>
              </View>
              <Edit size={18} color={getContrastColor(colors.tint, theme)} style={{ position: 'absolute', right: 24 }} />
            </TouchableOpacity>
          </BlurView>
          </View>

          {(canOfferPushInOnboarding || canOfferEmailInOnboarding) && (
            <View
              style={{
                width: '100%',
                marginTop: 18,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)',
                backgroundColor: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.72)',
                padding: 16,
                gap: 12,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                Mantén tu constancia (opcional)
              </Text>
              <Text style={{ fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, marginTop: -6 }}>
                Puedes activar estos avisos ahora o configurarlos más tarde en Ajustes.
              </Text>

              {canOfferPushInOnboarding && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setOptInPush((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 7,
                      borderWidth: 1.5,
                      borderColor: optInPush ? colors.tint : colors.textSecondary,
                      backgroundColor: optInPush ? colors.tint : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: 1,
                    }}
                  >
                    {optInPush && <Check size={14} color={getContrastTextColor(colors.tint)} strokeWidth={3} />}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <BellRing size={13} color={colors.tint} />
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>
                        Recordatorios de entrenamiento por push
                      </Text>
                    </View>
                    <Text style={{ fontSize: 11, lineHeight: 15, color: colors.textSecondary }}>
                      Te avisamos el día que te toca entrenar o si pierdes la racha.
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              {canOfferEmailInOnboarding && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setOptInEmail((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 7,
                      borderWidth: 1.5,
                      borderColor: optInEmail ? colors.tint : colors.textSecondary,
                      backgroundColor: optInEmail ? colors.tint : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: 1,
                    }}
                  >
                    {optInEmail && <Check size={14} color={getContrastTextColor(colors.tint)} strokeWidth={3} />}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Mail size={13} color={colors.tint} />
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>
                        Resumen semanal y recordatorios por correo
                      </Text>
                    </View>
                    <Text style={{ fontSize: 10.5, lineHeight: 14.5, color: colors.textSecondary }}>
                      {EMAIL_CONSENT_TEXT.training}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              {(optInPush || optInEmail) && (
                <View style={{ gap: 8, paddingTop: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Clock size={12} color={colors.tint} />
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.textSecondary }}>
                      ¿A qué hora sueles entrenar?
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {[8, 10, 12, 17, 18, 19, 20, 21].map((h) => {
                      const active = optInHour === h;
                      return (
                        <TouchableOpacity
                          key={h}
                          onPress={() => setOptInHour(h)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: active ? colors.tint : (colorScheme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)'),
                            backgroundColor: active ? colors.tint : 'transparent',
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: active ? getContrastTextColor(colors.tint) : colors.text }}>
                            {`${String(h).padStart(2, '0')}:00`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>
          )}
        </StepWrapper>

      </ScrollView>

        {/* FOOTER */}
        <View pointerEvents="box-none" style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
          {step > 1 ? (
            <GlassButton
              theme={colorScheme}
              onPress={handleBack}
              style={styles.footerBtnBack}
            >
              <ChevronLeft size={28} color={colors.text} />
            </GlassButton>
          ) : (
            <View style={[styles.footerBtnBack, { backgroundColor: 'transparent' }]} />
          )}
          
          <GlassButton
            theme={colorScheme}
            color={getContrastColor(colors.tint, theme)}
            onPress={isStepValid ? (step === 5 ? handleSubmit : handleNext) : handleNext}
            style={[styles.footerBtnNext, { flex: step > 1 ? 2 : 1, opacity: isStepValid ? 1 : 0.4 }]}
          >
            {isLoading ? (
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>...</Text>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>
                  {step === 5 ? 'Empezar' : 'Siguiente'}
                </Text>
                <ChevronRight size={24} color="#fff" strokeWidth={3} />
              </View>
            )}
          </GlassButton>
        </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute', width: 400, height: 400, borderRadius: 200, zIndex: -1 },
  bigTitle: { fontSize: 36, fontWeight: '900', marginBottom: 12, textAlign: 'center', letterSpacing: -1 },
  subText: { fontSize: 16, textAlign: 'center', lineHeight: 24, paddingHorizontal: 20 },
  row: { flexDirection: 'row', gap: 16, width: '100%' },
  genderBtn: { flex: 1, height: 160, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 24, marginBottom: 16 },
  badgeText: { fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  giantInput: { fontSize: 64, fontWeight: '900', textAlign: 'center', paddingHorizontal: 20, paddingVertical: 10, margin: 0 },
  unit: { fontSize: 24, fontWeight: 'bold', marginLeft: 8 },
  bigOptionBtn: { flexDirection: 'row', padding: 20, borderRadius: 24, borderWidth: 2, alignItems: 'center', overflow: 'hidden', width: '100%', height: 100 },
  iconBox: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  optionTitle: { fontSize: 20, fontWeight: '900', marginBottom: 4 },
  optionDesc: { fontSize: 14, lineHeight: 20 },
  successCircle: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', marginBottom: 32, shadowOpacity: 0.5, shadowRadius: 30, elevation: 15 },
  summaryCard: { borderRadius: 32, borderWidth: 1, overflow: 'hidden', width: '100%' },
  summaryRow: { flexDirection: 'row', paddingVertical: 24, alignItems: 'center', paddingHorizontal: 24, justifyContent: 'center' },
  summaryLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 4 },
  summaryVal: { fontSize: 20, fontWeight: 'bold' },
  footer: { flexDirection: 'row', padding: 24, position: 'absolute', bottom: 0, width: '100%', gap: 16, backgroundColor: 'transparent', alignItems: 'center' },
  footerBtnBack: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  footerBtnNext: { height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' }
});
