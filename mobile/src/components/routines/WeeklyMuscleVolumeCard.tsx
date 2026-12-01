/* mobile/src/components/routines/WeeklyMuscleVolumeCard.tsx */
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Dumbbell,
  FolderKanban,
  Layers,
  ChevronDown,
  Target,
} from 'lucide-react-native';
import { GlassView } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import {
  getAppleCardSurfaceStyle,
  shouldUseContentGlass,
  getUnselectedControlColors,
} from '@/constants/theme';
import { useAppColors } from '@/hooks/useAppColors';
import useAppStore from '@/store/useAppStore';
import { MUSCLE_NAMES_ES } from '@/utils/muscleUtils';
import { getContrastTextColor } from '@/utils/routineHelpers';

const isNewArchitecture = Boolean((globalThis as { nativeFabricUIManager?: unknown }).nativeFabricUIManager);
if (Platform.OS === 'android' && !isNewArchitecture && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const GOAL_RANGES: Record<string, { label: string; min: number; max: number; advice: string }> = {
  gain: {
    label: 'Ganar músculo',
    min: 10,
    max: 20,
    advice: 'Busca progresar y reparte el volumen si muchas series de un músculo quedan en una sola sesión.',
  },
  recomp: {
    label: 'Recomposición',
    min: 8,
    max: 16,
    advice: 'Mantén un volumen sostenible y prioriza la progresión junto con una buena recuperación.',
  },
  lose: {
    label: 'Perder grasa',
    min: 6,
    max: 12,
    advice: 'Prioriza series de calidad y ajusta el volumen si notas que cae tu rendimiento o recuperación.',
  },
  maintain: {
    label: 'Mantener',
    min: 6,
    max: 12,
    advice: 'Un volumen moderado puede ayudarte a mantener el estímulo; conserva cargas y técnica.',
  },
};

export const TRACKED_MUSCLES = [
  {
    key: 'chest',
    label: 'Pecho',
    includedMuscles: ['Pectoral mayor', 'Pectoral superior (clavicular)', 'Pectoral inferior', 'Serrato anterior'],
    aliases: ['chest', 'pecho', 'pechos', 'pectoral', 'pectorals', 'pectoralis major', 'pectoral mayor'],
  },
  {
    key: 'back',
    label: 'Espalda',
    includedMuscles: ['Dorsal ancho', 'Espalda alta y romboides', 'Trapecio medio/inferior', 'Zona lumbar'],
    aliases: [
      'back', 'espalda', 'dorsal', 'dorsales', 'dorsal ancho', 'lats', 'latissimus dorsi',
      'upper back', 'lower back', 'upper-back', 'lower-back', 'lumbar', 'lumbares',
    ],
  },
  {
    key: 'shoulders',
    label: 'Hombros',
    includedMuscles: ['Deltoides anterior (frontal)', 'Deltoides lateral (medio)', 'Deltoides posterior', 'Trapecio superior'],
    aliases: [
      'shoulder', 'shoulders', 'hombro', 'hombros', 'deltoid', 'deltoids', 'deltoides',
      'deltoides anterior', 'deltoides posterior', 'deltoides medio', 'anterior deltoid',
      'posterior deltoid', 'front-deltoids', 'back-deltoids',
    ],
  },
  {
    key: 'biceps',
    label: 'Bíceps',
    includedMuscles: ['Bíceps braquial (cabeza larga y corta)', 'Braquial anterior', 'Braquiorradial'],
    aliases: ['biceps', 'bíceps', 'biceps brachii', 'biceps braquial', 'brachialis', 'braquial'],
  },
  {
    key: 'triceps',
    label: 'Tríceps',
    includedMuscles: ['Tríceps braquial', 'Cabeza larga', 'Cabeza lateral', 'Cabeza medial'],
    aliases: ['triceps', 'tríceps', 'triceps brachii', 'tríceps braquial'],
  },
  {
    key: 'quadriceps',
    label: 'Cuádriceps',
    includedMuscles: ['Recto femoral', 'Vasto lateral', 'Vasto medial', 'Vasto intermedio'],
    aliases: ['quadriceps', 'quadriceps femoris', 'quads', 'cuadriceps', 'cuádriceps'],
  },
  {
    key: 'hamstring',
    label: 'Isquios',
    includedMuscles: ['Bíceps femoral', 'Semitendinoso', 'Semimembranoso', 'Isquiotibiales'],
    aliases: ['hamstring', 'hamstrings', 'isquios', 'isquiotibiales', 'femorales', 'femoral', 'biceps femoris'],
  },
  {
    key: 'gluteal',
    label: 'Glúteos',
    includedMuscles: ['Glúteo mayor', 'Glúteo medio', 'Glúteo menor'],
    aliases: ['gluteal', 'glutes', 'gluteos', 'glúteos', 'gluteo', 'glúteo', 'gluteus maximus'],
  },
  {
    key: 'calves',
    label: 'Gemelos',
    includedMuscles: ['Gastrocnemio (gemelos)', 'Sóleo'],
    aliases: ['calves', 'calf', 'gemelos', 'gemelo', 'pantorrillas', 'pantorrilla', 'gastrocnemius', 'soleus'],
  },
  {
    key: 'core',
    label: 'Core',
    includedMuscles: ['Recto abdominal', 'Oblicuos internos y externos', 'Transverso abdominal'],
    aliases: ['core', 'abs', 'abdominal', 'abdominales', 'abdominals', 'obliques', 'oblicuos', 'oblicuo'],
  },
];

const normalizeKey = (value = '') =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_-]+/g, ' ')
    .trim();

const ALIAS_TO_MUSCLE = new Map(
  TRACKED_MUSCLES.flatMap(muscle => muscle.aliases.map(alias => [normalizeKey(alias), muscle.key]))
);
const MUSCLE_BY_KEY = new Map(TRACKED_MUSCLES.map(muscle => [muscle.key, muscle]));

const getGoalRange = (goal?: string) => {
  const normalizedGoal = normalizeKey(goal || '');
  if (['gain', 'muscle', 'build muscle', 'ganar musculo'].includes(normalizedGoal)) return GOAL_RANGES.gain;
  if (['recomp', 'recomposition', 'recomposicion', 'hybrid'].includes(normalizedGoal)) return GOAL_RANGES.recomp;
  if (['lose', 'lose weight', 'lose fat', 'perder grasa', 'weight loss'].includes(normalizedGoal)) return GOAL_RANGES.lose;
  return GOAL_RANGES.maintain;
};

const getRawExercisesArray = (routine: any): any[] => {
  const primary = Array.isArray(routine?.exercises) && routine.exercises.length > 0 ? routine.exercises : null;
  const secondary =
    Array.isArray(routine?.RoutineExercises) && routine.RoutineExercises.length > 0
      ? routine.RoutineExercises
      : null;
  return primary || secondary || routine?.exercises || routine?.RoutineExercises || [];
};

const getRoutineExercises = (routine: any) => {
  const exercises = getRawExercisesArray(routine);
  if (!Array.isArray(exercises)) return [];
  return [...exercises]
    .filter(Boolean)
    .sort((a, b) => (a.exercise_order ?? 0) - (b.exercise_order ?? 0))
    .map(exercise => ({
      ...exercise,
      name: exercise.name || exercise.exercise?.name || exercise.exercise_details?.name || '',
      muscle_group:
        exercise.muscle_group ||
        exercise.exercise?.muscle_group ||
        exercise.exercise_details?.muscle_group ||
        exercise.target ||
        '',
    }));
};

const getPlannedSets = (exercise: any) => {
  const rawSets = exercise?.sets ?? exercise?.set_count ?? exercise?.number_of_sets;
  if (Array.isArray(rawSets)) return rawSets.length;
  const sets = Number(rawSets);
  return Number.isFinite(sets) && sets > 0 ? sets : 0;
};

const getExerciseMuscles = (exercise: any) => {
  const rawMuscles =
    exercise?.muscle_group ||
    exercise?.exercise?.muscle_group ||
    exercise?.exercise_details?.muscle_group ||
    exercise?.target ||
    '';
  const muscles = Array.isArray(rawMuscles) ? rawMuscles : String(rawMuscles).split(/[,;/]/);
  return [
    ...new Set(
      muscles
        .map(normalizeKey)
        .filter(muscle => muscle && !['unknown', 'other', 'otro', 'sin clasificar'].includes(muscle))
    ),
  ];
};

export const hasAnyTerm = (text: string, terms: string[]) => terms.some(t => text.includes(t));

export const inferMusclesFromExerciseName = (
  rawName = ''
): { primary: string[]; secondary: string[] } | null => {
  const name = normalizeKey(rawName);
  if (!name) return null;

  // 1. Tríceps
  const isCloseGripOrDip =
    hasAnyTerm(name, [
      'agarre cerrado', 'agarre estrecho', 'close grip', 'close-grip', 'bankdrucken eng', 'jm press', 'tate press',
    ]) ||
    (hasAnyTerm(name, ['fondos', 'dips', 'dip']) && !hasAnyTerm(name, ['pecho', 'chest']));

  if (isCloseGripOrDip) {
    return { primary: ['triceps'], secondary: ['chest', 'shoulders'] };
  }

  if (
    hasAnyTerm(name, [
      'tricep', 'trizeps', 'pushdown', 'press frances', 'frenchpress', 'french press',
      'skullcrusher', 'skull crusher', 'rompecraneos', 'kickback', 'patada de tricep',
      'extension de tricep', 'extensiones de tricep', 'copa',
    ])
  ) {
    return { primary: ['triceps'], secondary: [] };
  }

  // 2. Bíceps
  const isLegOrOtherCurl = hasAnyTerm(name, [
    'femoral', 'leg curl', 'curl de pierna', 'hamstring', 'isquio', 'beinbeuger',
    'nordic', 'nordico', 'jefferson', 'wrist', 'muneca', 'antebrazo', 'forearm', 'neck', 'cuello', 'abdominal',
  ]);
  if (
    !isLegOrOtherCurl &&
    (hasAnyTerm(name, [
      'bicep', 'bizeps', 'predicador', 'preacher', 'scott', 'spider curl', 'concentrado',
      'concentration', 'hammer', 'martillo', 'zottman', 'bayesian', 'bayesiano', 'waiter curl',
    ]) ||
      name.includes('curl'))
  ) {
    return { primary: ['biceps'], secondary: [] };
  }

  // 3. Pecho
  if (
    hasAnyTerm(name, [
      'apertura', 'fly', 'fliegende', 'butterfly', 'pec deck', 'contractor', 'contratista',
      'cruce de polea', 'cruces en polea', 'crossover', 'cross over', 'kabelcross', 'svend',
    ])
  ) {
    return { primary: ['chest'], secondary: [] };
  }

  if (
    hasAnyTerm(name, [
      'bench press', 'press de banca', 'press banca', 'bankdrucken', 'schragbankdrucken',
      'negativ bankdrucken', 'incline press', 'decline press', 'press inclinado', 'press declinado',
      'chest press', 'press de pecho', 'press pecho', 'push up', 'push-up', 'flexion', 'lagartija',
      'floor press', 'hex press', 'spoto', 'guillotine', 'fondos en paralelas para pecho', 'chest dip',
    ])
  ) {
    return { primary: ['chest'], secondary: ['triceps', 'shoulders'] };
  }

  // 4. Hombros
  if (
    hasAnyTerm(name, [
      'military press', 'press militar', 'overhead press', 'shoulder press', 'press de hombro',
      'press hombro', 'arnold press', 'press arnold', 'schulterdrucken', 'schultermaschine',
      'push press', 'viking press', 'z press', 'handstand push',
    ])
  ) {
    return { primary: ['shoulders'], secondary: ['triceps'] };
  }

  if (
    hasAnyTerm(name, [
      'face pull', 'facepull', 'pajaro', 'rear delt', 'deltoides posterior', 'reverse fly',
      'vuelos posteriores', 'remo al menton', 'upright row', 'rudern aufrecht',
    ])
  ) {
    return { primary: ['shoulders'], secondary: ['back'] };
  }

  if (
    hasAnyTerm(name, [
      'elevacion lateral', 'elevaciones laterales', 'lateral raise', 'seitheben',
      'elevacion frontal', 'elevaciones frontales', 'front raise', 'frontheben',
      'encogimiento', 'shrug', 'y raise', 'lu raise', 'hombro', 'shoulder', 'deltoid',
    ])
  ) {
    return { primary: ['shoulders'], secondary: [] };
  }

  // 5. Espalda
  if (hasAnyTerm(name, ['pullover', 'pull over', 'straight arm pulldown', 'jalon con brazos rectos'])) {
    return {
      primary: [name.includes('mancuerna') ? 'chest' : 'back'],
      secondary: [name.includes('mancuerna') ? 'back' : 'chest'],
    };
  }

  if (hasAnyTerm(name, ['hyperextension', 'hiperextension', 'back extension', 'extension lumbar', 'superman', 'rack pull'])) {
    return { primary: ['back'], secondary: ['gluteal', 'hamstring'] };
  }

  if (
    hasAnyTerm(name, [
      'pull up', 'pull-up', 'pullup', 'chin up', 'chin-up', 'chinup', 'dominada', 'klimmzuge',
      'lat pulldown', 'pulldown', 'jalon', 'latzug', 'row', 'remo', 'rudern', 'long pulley',
      'seal row', 'pendlay', 't bar', 'barra t', 'meadows', 'kroc', 'espalda', 'dorsal',
    ])
  ) {
    return { primary: ['back'], secondary: ['biceps'] };
  }

  // 6. Isquios / Peso muerto
  if (
    hasAnyTerm(name, [
      'romanian deadlift', 'rdl', 'peso muerto rumano', 'stiff leg', 'piernas rigidas',
      'good morning', 'buenos dias', 'glute ham raise', 'ghr',
    ])
  ) {
    return { primary: ['hamstring'], secondary: ['gluteal', 'back'] };
  }

  if (
    hasAnyTerm(name, [
      'leg curl', 'curl femoral', 'curl de pierna', 'isquio', 'hamstring', 'beinbeuger', 'nordic', 'nordico',
    ])
  ) {
    return { primary: ['hamstring'], secondary: [] };
  }

  if (hasAnyTerm(name, ['deadlift', 'peso muerto', 'kreuzheben'])) {
    if (name.includes('sumo')) {
      return { primary: ['gluteal', 'hamstring'], secondary: ['quadriceps', 'back'] };
    }
    return { primary: ['back', 'hamstring'], secondary: ['gluteal'] };
  }

  // 7. Glúteos
  if (hasAnyTerm(name, ['hip thrust', 'glute bridge', 'puente de gluteo', 'puente gluteo', 'kas glute', 'pull through'])) {
    return { primary: ['gluteal'], secondary: ['hamstring'] };
  }

  if (
    hasAnyTerm(name, [
      'patada de gluteo', 'glute kickback', 'kickback de gluteo', 'abduccion', 'abductor',
      'abduktor', 'monster walk', 'clamshell', 'frog pump', 'gluteo', 'glute',
    ])
  ) {
    return { primary: ['gluteal'], secondary: [] };
  }

  // 8. Cuádriceps
  if (
    hasAnyTerm(name, [
      'leg extension', 'extension de cuadriceps', 'extensiones de cuadriceps',
      'extension de pierna', 'beinstrecker', 'sissy',
    ])
  ) {
    return { primary: ['quadriceps'], secondary: [] };
  }

  if (
    hasAnyTerm(name, [
      'squat', 'sentadilla', 'kniebeuge', 'leg press', 'prensa', 'beinpresse', 'hack',
      'lunge', 'zancada', 'estocada', 'ausfallschritte', 'bulgara', 'bulgarian',
      'step up', 'subida al cajon', 'goblet', 'wall ball', 'thruster',
    ])
  ) {
    return {
      primary: ['quadriceps'],
      secondary: name.includes('thruster') ? ['gluteal', 'shoulders'] : ['gluteal', 'hamstring'],
    };
  }

  // 9. Gemelos
  if (hasAnyTerm(name, ['calf', 'calves', 'gemelo', 'pantorrilla', 'soleo', 'soleus', 'waden', 'elevacion de talon'])) {
    return { primary: ['calves'], secondary: [] };
  }

  // 10. Core
  if (
    hasAnyTerm(name, [
      'crunch', 'plank', 'plancha', 'sit up', 'sit-up', 'abdominal', 'ab wheel', 'rueda abdominal',
      'russian twist', 'giro ruso', 'pallof', 'woodchop', 'lenador', 'leg raise', 'elevacion de pierna',
      'hanging knee', 'toes to bar', 'beinheben', 'hollow', 'dead bug', 'bird dog', 'v-up', 'dragon flag', 'core',
    ])
  ) {
    return { primary: ['core'], secondary: [] };
  }

  return null;
};

export const classifyExerciseMuscles = (exercise: any) => {
  const resolvedName = exercise?.name || exercise?.exercise?.name || exercise?.exercise_details?.name || '';
  const rawNormalized = getExerciseMuscles(exercise);
  const inferred = inferMusclesFromExerciseName(resolvedName);

  const mappedFromField: string[] = [];
  const unmappedFromField: string[] = [];

  rawNormalized.forEach(normKey => {
    const canonical = ALIAS_TO_MUSCLE.get(normKey);
    if (canonical) {
      if (!mappedFromField.includes(canonical)) mappedFromField.push(canonical);
    } else if (!unmappedFromField.includes(normKey)) {
      unmappedFromField.push(normKey);
    }
  });

  if (inferred) {
    const primary = [...new Set(inferred.primary)];
    const secondary = [
      ...new Set([
        ...inferred.secondary,
        ...mappedFromField.filter(key => !primary.includes(key)),
      ]),
    ];
    return { primary, secondary, extra: unmappedFromField };
  }

  if (mappedFromField.length > 0) {
    return {
      primary: [mappedFromField[0]],
      secondary: mappedFromField.slice(1),
      extra: unmappedFromField,
    };
  }

  return { primary: [], secondary: [], extra: unmappedFromField };
};

const INDIRECT_SET_FACTOR = 0.35;
const EXCLUSIONS_STORAGE_KEY = 'weekly_volume_exclusions_v1';

const getStorageKeyForUser = () => {
  try {
    const state = useAppStore.getState() as any;
    const userId = state?.userProfile?.id || state?.user?.id;
    return userId ? `weekly_volume_exclusions_u${userId}_v1` : EXCLUSIONS_STORAGE_KEY;
  } catch {
    return EXCLUSIONS_STORAGE_KEY;
  }
};

export const getRoutineCandidateKeys = (routineOrKey: any, fallbackIdx = 0): string[] => {
  if (routineOrKey == null) return [`routine-${fallbackIdx}`];
  if (typeof routineOrKey === 'string' || typeof routineOrKey === 'number') {
    const str = String(routineOrKey).trim();
    const keys = [str];
    const norm = normalizeKey(str);
    if (norm) {
      keys.push(norm);
      keys.push(`name:${norm}`);
    }
    return [...new Set(keys.filter(Boolean))];
  }
  const keys: string[] = [];
  if (routineOrKey.id != null) keys.push(String(routineOrKey.id).trim());
  if (routineOrKey.routine_id != null) keys.push(String(routineOrKey.routine_id).trim());
  if (routineOrKey.name) {
    const norm = normalizeKey(routineOrKey.name);
    if (norm) {
      keys.push(`name:${norm}`);
      keys.push(norm);
    }
  }
  keys.push(`routine-${fallbackIdx}`);
  return [...new Set(keys.filter(Boolean))];
};

export const getExerciseCandidateKeys = (exerciseOrKey: any, fallbackIndex = 0): string[] => {
  if (exerciseOrKey == null) return [`ex-${fallbackIndex}`];
  if (typeof exerciseOrKey === 'string' || typeof exerciseOrKey === 'number') {
    const str = String(exerciseOrKey).trim();
    const keys = [str];
    const norm = normalizeKey(str);
    if (norm) {
      keys.push(norm);
      keys.push(`name:${norm}`);
    }
    return [...new Set(keys.filter(Boolean))];
  }
  const keys: string[] = [];
  if (exerciseOrKey.id != null) keys.push(String(exerciseOrKey.id).trim());
  if (exerciseOrKey.routine_exercise_id != null) keys.push(String(exerciseOrKey.routine_exercise_id).trim());
  if (exerciseOrKey.exercise_list_id != null) keys.push(`list:${exerciseOrKey.exercise_list_id}`);
  if (exerciseOrKey.tempId != null) keys.push(String(exerciseOrKey.tempId).trim());
  const resolvedName =
    exerciseOrKey.name || exerciseOrKey.exercise?.name || exerciseOrKey.exercise_details?.name || '';
  if (resolvedName) {
    const norm = normalizeKey(resolvedName);
    if (norm) {
      keys.push(`name:${norm}`);
      keys.push(norm);
      const order = exerciseOrKey.exercise_order ?? fallbackIndex;
      keys.push(`${norm}#${order}`);
      keys.push(`${norm}_${order}`);
      keys.push(`${resolvedName || 'ex'}-${order}`);
    }
  } else {
    keys.push(`ex-${fallbackIndex}`);
  }
  return [...new Set(keys.filter(Boolean))];
};

export const getRoutineVolumeKey = (routine: any, fallbackIdx = 0) =>
  String(
    routine?.id ??
      routine?.routine_id ??
      (routine?.name ? `name:${normalizeKey(routine.name)}` : `routine-${fallbackIdx}`)
  );

export const getExerciseVolumeKey = (exercise: any, index = 0) => {
  const resolvedName =
    exercise?.name || exercise?.exercise?.name || exercise?.exercise_details?.name || '';
  return String(
    exercise?.id ??
      exercise?.routine_exercise_id ??
      (resolvedName ? `name:${normalizeKey(resolvedName)}#${exercise?.exercise_order ?? index}` : null) ??
      exercise?.tempId ??
      `${resolvedName || 'ex'}-${exercise?.exercise_order ?? index}`
  );
};

export type VolumeExclusionsState = {
  excludedRoutines: Record<string, boolean>;
  excludedExercises: Record<string, any>;
};

const EMPTY_EXCLUSIONS: VolumeExclusionsState = {
  excludedRoutines: {},
  excludedExercises: {},
};

let sharedExclusions: VolumeExclusionsState = EMPTY_EXCLUSIONS;
let hydratedForStorageKey: string | null = null;
let hasUserMutatedExclusions = false;
const exclusionListeners = new Set<() => void>();

const subscribeExclusions = (listener: () => void) => {
  exclusionListeners.add(listener);
  return () => {
    exclusionListeners.delete(listener);
  };
};

const getExclusionsSnapshot = () => sharedExclusions;

const broadcastExclusions = (next: VolumeExclusionsState) => {
  sharedExclusions = next;
  exclusionListeners.forEach(listener => listener());
};

const persistExclusions = async (next: VolumeExclusionsState) => {
  try {
    const userKey = getStorageKeyForUser();
    const serialized = JSON.stringify(next);
    await AsyncStorage.setItem(userKey, serialized);
    if (userKey !== EXCLUSIONS_STORAGE_KEY) {
      await AsyncStorage.setItem(EXCLUSIONS_STORAGE_KEY, serialized);
    }
  } catch {}
};

export const isExerciseIncludedInVolume = (
  exclusions: any,
  routineOrKey: any,
  exerciseOrKey: any,
  fallbackIndex = 0
): boolean => {
  if (!exclusions) return true;

  const routineCandidates = getRoutineCandidateKeys(routineOrKey, fallbackIndex);
  for (const rKey of routineCandidates) {
    if (exclusions.excludedRoutines?.[rKey]) return false;
  }

  if (exerciseOrKey == null) return true;

  const exerciseCandidates = getExerciseCandidateKeys(exerciseOrKey, fallbackIndex);

  for (const rKey of routineCandidates) {
    const routineMap = exclusions.excludedExercises?.[rKey];
    if (routineMap && typeof routineMap === 'object') {
      for (const exKey of exerciseCandidates) {
        if (routineMap[exKey]) return false;
      }
    }
    // Compatibilidad con claves planas heredadas (`${routineKey}__${exKey}`)
    for (const exKey of exerciseCandidates) {
      if (exclusions.excludedExercises?.[`${rKey}__${exKey}`] === true) {
        return false;
      }
    }
  }

  return true;
};

export const getRoutineInclusionStats = (exclusions: any, routine: any, fallbackIdx = 0) => {
  const routineKey = getRoutineVolumeKey(routine, fallbackIdx);
  const exercises = getRoutineExercises(routine);
  const total = exercises.length;
  if (total === 0) {
    const isRoutineExcluded = !isExerciseIncludedInVolume(exclusions, routine, null, fallbackIdx);
    return { routineKey, included: 0, total: 0, status: (isRoutineExcluded ? 'none' : 'all') as 'all' | 'none' };
  }

  let included = 0;
  exercises.forEach((ex, idx) => {
    if (isExerciseIncludedInVolume(exclusions, routine, ex, idx)) {
      included += 1;
    }
  });

  const status: 'all' | 'partial' | 'none' =
    included === 0 ? 'none' : included === total ? 'all' : 'partial';

  return { routineKey, included, total, status };
};

export const useWeeklyVolumeExclusions = () => {
  const exclusions = React.useSyncExternalStore(
    subscribeExclusions,
    getExclusionsSnapshot,
    getExclusionsSnapshot
  );

  useEffect(() => {
    const userKey = getStorageKeyForUser();
    if (hydratedForStorageKey === userKey) return;
    hydratedForStorageKey = userKey;

    Promise.all([
      AsyncStorage.getItem(userKey).catch(() => null),
      userKey !== EXCLUSIONS_STORAGE_KEY
        ? AsyncStorage.getItem(EXCLUSIONS_STORAGE_KEY).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([rawUser, rawLegacy]) => {
        if (hasUserMutatedExclusions) return;
        if (!rawUser && !rawLegacy) return;
        try {
          const parsedUser = rawUser ? JSON.parse(rawUser) : null;
          const parsedLegacy = rawLegacy ? JSON.parse(rawLegacy) : null;
          const normalized: VolumeExclusionsState = {
            excludedRoutines: {
              ...(parsedLegacy?.excludedRoutines && typeof parsedLegacy.excludedRoutines === 'object'
                ? parsedLegacy.excludedRoutines
                : {}),
              ...(parsedUser?.excludedRoutines && typeof parsedUser.excludedRoutines === 'object'
                ? parsedUser.excludedRoutines
                : {}),
            },
            excludedExercises: {
              ...(parsedLegacy?.excludedExercises && typeof parsedLegacy.excludedExercises === 'object'
                ? parsedLegacy.excludedExercises
                : {}),
              ...(parsedUser?.excludedExercises && typeof parsedUser.excludedExercises === 'object'
                ? parsedUser.excludedExercises
                : {}),
            },
          };
          broadcastExclusions(normalized);
        } catch {}
      })
      .catch(() => {});
  }, []);

  const updateExclusions = useCallback(
    (updater: VolumeExclusionsState | ((prev: VolumeExclusionsState) => VolumeExclusionsState)) => {
      hasUserMutatedExclusions = true;
      const next = typeof updater === 'function' ? updater(sharedExclusions) : updater;
      broadcastExclusions(next);
      void persistExclusions(next);
    },
    []
  );

  const setRoutineAll = useCallback(
    (routine: any, includeAll: boolean, fallbackIdx = 0) => {
      const routineCandidates = getRoutineCandidateKeys(routine, fallbackIdx);
      const exercises = getRoutineExercises(routine);

      updateExclusions(prev => {
        const nextRoutines = { ...(prev.excludedRoutines || {}) };
        const nextExercises = { ...(prev.excludedExercises || {}) };

        if (includeAll) {
          routineCandidates.forEach(rk => {
            delete nextRoutines[rk];
            delete nextExercises[rk];
            exercises.forEach((ex, idx) => {
              getExerciseCandidateKeys(ex, idx).forEach(ek => {
                delete nextExercises[`${rk}__${ek}`];
              });
            });
          });
        } else {
          routineCandidates.forEach(rk => {
            nextRoutines[rk] = true;
            const map: Record<string, boolean> = {};
            exercises.forEach((ex, idx) => {
              getExerciseCandidateKeys(ex, idx).forEach(ek => {
                map[ek] = true;
              });
            });
            nextExercises[rk] = map;
          });
        }

        return { excludedRoutines: nextRoutines, excludedExercises: nextExercises };
      });
    },
    [updateExclusions]
  );

  const toggleExercise = useCallback(
    (routine: any, exercise: any, exIdx = 0, fallbackRoutineIdx = 0) => {
      const routineCandidates = getRoutineCandidateKeys(routine, fallbackRoutineIdx);
      const exerciseCandidates = getExerciseCandidateKeys(exercise, exIdx);
      const exercises = getRoutineExercises(routine);

      updateExclusions(prev => {
        const nextRoutines = { ...(prev.excludedRoutines || {}) };
        const nextExercises = { ...(prev.excludedExercises || {}) };

        const wasRoutineExcluded = routineCandidates.some(rk => Boolean(nextRoutines[rk]));
        const isCurrentlyExcluded = !isExerciseIncludedInVolume(prev, routine, exercise, exIdx);

        if (wasRoutineExcluded) {
          routineCandidates.forEach(rk => {
            delete nextRoutines[rk];
            const map: Record<string, boolean> = {};
            exercises.forEach((otherEx, idx) => {
              const otherCandidates = getExerciseCandidateKeys(otherEx, idx);
              const isTarget = otherCandidates.some(k => exerciseCandidates.includes(k));
              if (!isTarget) {
                otherCandidates.forEach(k => {
                  map[k] = true;
                });
              }
            });
            nextExercises[rk] = map;
          });
        } else if (isCurrentlyExcluded) {
          routineCandidates.forEach(rk => {
            const existingMap =
              nextExercises[rk] && typeof nextExercises[rk] === 'object' ? { ...nextExercises[rk] } : {};
            exerciseCandidates.forEach(k => {
              delete existingMap[k];
              delete nextExercises[`${rk}__${k}`];
            });
            nextExercises[rk] = existingMap;
          });
        } else {
          routineCandidates.forEach(rk => {
            const existingMap =
              nextExercises[rk] && typeof nextExercises[rk] === 'object' ? { ...nextExercises[rk] } : {};
            exerciseCandidates.forEach(k => {
              existingMap[k] = true;
            });
            nextExercises[rk] = existingMap;
          });
        }

        const currentSnapshot = { excludedRoutines: nextRoutines, excludedExercises: nextExercises };
        const excludedCount = exercises.filter(
          (ex, idx) => !isExerciseIncludedInVolume(currentSnapshot, routine, ex, idx)
        ).length;

        if (exercises.length > 0 && excludedCount === exercises.length) {
          routineCandidates.forEach(rk => {
            nextRoutines[rk] = true;
          });
        } else if (excludedCount === 0) {
          routineCandidates.forEach(rk => {
            delete nextRoutines[rk];
            delete nextExercises[rk];
          });
        } else {
          routineCandidates.forEach(rk => {
            delete nextRoutines[rk];
          });
        }

        return { excludedRoutines: nextRoutines, excludedExercises: nextExercises };
      });
    },
    [updateExclusions]
  );

  return {
    exclusions,
    toggleExercise,
    setRoutineAll,
    toggleExerciseIncluded: toggleExercise,
    setRoutineAllIncluded: setRoutineAll,
  };
};

const formatMuscleTag = (rawTag = '') => {
  const clean = String(rawTag).trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  if (MUSCLE_NAMES_ES[lower]) return MUSCLE_NAMES_ES[lower];
  const canonical = ALIAS_TO_MUSCLE.get(normalizeKey(clean));
  if (canonical && MUSCLE_BY_KEY.has(canonical)) {
    return MUSCLE_BY_KEY.get(canonical)!.label;
  }
  return clean.replace(/[_-]/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
};

/* --- MODAL DE FILTRO DE SERIES POR RUTINA --- */
export function RoutineVolumeFilterModal({
  visible = true,
  routines,
  routine,
  onClose,
}: {
  visible?: boolean;
  routines?: any[];
  routine?: any;
  onClose: () => void;
}) {
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isIOS = Platform.OS === 'ios';
  const contrastText = getContrastTextColor(colors.tint);

  const { exclusions, toggleExercise, setRoutineAll } = useWeeklyVolumeExclusions();

  const isSingleRoutine = Boolean(routine);
  const routinesList = useMemo(() => {
    if (routine) return [routine];
    const all = Array.isArray(routines) ? routines : [];
    const nonEmpty = all.filter(r => getRoutineExercises(r).length > 0);
    return nonEmpty.length > 0 ? nonEmpty : all;
  }, [routine, routines]);

  if (!visible) return null;

  return (
    <SwipeableBottomSheet
      scrollable
      visible={visible}
      onClose={onClose}
      isDark={isDark}
      backgroundColor={colors.card}
      height="88%"
      maxHeight="90%"
    >
      <View
        style={[
          styles.modalHeader,
          { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
        ]}
      >
        <View style={{ flex: 1, paddingRight: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.modalTitleIcon, { backgroundColor: colors.tint + '18' }]}>
              <Activity size={16} color={colors.tint} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.text }, isIOS && { fontWeight: '700' }]} numberOfLines={2}>
              {isSingleRoutine ? routine.name || routine.routine_name || 'Rutina' : 'Recuento semanal por rutina'}
            </Text>
          </View>
          <Text style={[styles.modalSubtitle, { color: colors.textSecondary, marginTop: 6 }]}>
            {isSingleRoutine
              ? 'Elige qué ejercicios de esta rutina entran en la suma de series semanales (por defecto entran todos).'
              : 'Marca qué rutinas o ejercicios individuales quieres incluir en el cálculo semanal.'}
          </Text>
        </View>
        <LiquidCloseButton
          onPress={onClose}
          iconColor={colors.textSecondary}
          style={styles.closeBtn}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.filterScroll}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        {routinesList.length === 0 ? (
          <View style={[styles.emptyBox, { borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)' }]}>
            <Dumbbell size={24} color={colors.textMuted} />
            <Text style={[styles.emptyNote, { color: colors.textSecondary, paddingVertical: 6 }]}>
              No hay rutinas disponibles para configurar.
            </Text>
          </View>
        ) : (
          routinesList.map((r, rIdx) => {
            const exercises = getRoutineExercises(r);
            const stats = getRoutineInclusionStats(exclusions, r, rIdx);

            return (
              <View
                key={`${stats.routineKey}-${rIdx}`}
                style={[
                  styles.routineFilterCard,
                  {
                    backgroundColor: getUnselectedControlColors(theme).backgroundColor,
                    borderColor: isIOS ? 'transparent' : colors.border,
                    borderWidth: isIOS ? 0 : 1,
                  },
                ]}
              >
                <View style={styles.routineFilterTop}>
                  <View style={{ flex: 1 }}>
                    {!isSingleRoutine && (
                      <Text
                        style={[styles.routineFilterName, { color: colors.text }, isIOS && { fontWeight: '700' }]}
                        numberOfLines={2}
                      >
                        {r.name || r.routine_name || `Rutina ${rIdx + 1}`}
                      </Text>
                    )}
                    <Text style={[styles.routineFilterStats, { color: colors.textSecondary }]}>
                      Incluidos en el recuento:{' '}
                      <Text style={{ fontWeight: '800', color: stats.included > 0 ? colors.tint : colors.textMuted }}>
                        {stats.included} de {stats.total}
                      </Text>{' '}
                      {stats.total === 1 ? 'ejercicio' : 'ejercicios'}
                    </Text>
                  </View>

                  <View style={styles.quickToggleRow}>
                    <TouchableOpacity
                      onPress={() => {
                        try {
                          void Haptics.selectionAsync();
                        } catch {}
                        setRoutineAll(r, true, rIdx);
                      }}
                      disabled={stats.status === 'all'}
                      style={[
                        styles.quickPill,
                        {
                          backgroundColor: stats.status === 'all' ? colors.tint : colors.tint + '18',
                          opacity: stats.status === 'all' ? 0.65 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.quickPillText,
                          { color: stats.status === 'all' ? contrastText : colors.tint },
                        ]}
                      >
                        Todos
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        try {
                          void Haptics.selectionAsync();
                        } catch {}
                        setRoutineAll(r, false, rIdx);
                      }}
                      disabled={stats.status === 'none'}
                      style={[
                        styles.quickPill,
                        {
                          backgroundColor:
                            stats.status === 'none'
                              ? 'rgba(239, 68, 68, 0.2)'
                              : isDark
                              ? 'rgba(255, 255, 255, 0.08)'
                              : 'rgba(0, 0, 0, 0.06)',
                          opacity: stats.status === 'none' ? 0.65 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.quickPillText,
                          { color: stats.status === 'none' ? '#ef4444' : colors.textSecondary },
                        ]}
                      >
                        Ninguno
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {exercises.length === 0 ? (
                  <Text style={[styles.emptyNote, { color: colors.textMuted, paddingVertical: 12 }]}>
                    Esta rutina no tiene ejercicios.
                  </Text>
                ) : (
                  <View style={{ gap: 6, marginTop: 10 }}>
                    {exercises.map((ex: any, exIdx: number) => {
                      const exKey = getExerciseVolumeKey(ex, exIdx);
                      const included = isExerciseIncludedInVolume(exclusions, r, ex, exIdx);
                      const sets = getPlannedSets(ex);
                      const { primary, secondary } = classifyExerciseMuscles(ex);
                      const primaryLabels = primary.map(k => MUSCLE_BY_KEY.get(k)?.label || formatMuscleTag(k));
                      const secondaryLabels = secondary.map(k => MUSCLE_BY_KEY.get(k)?.label || formatMuscleTag(k));

                      return (
                        <TouchableOpacity
                          key={`${exKey}-${exIdx}`}
                          onPress={() => {
                            try {
                              void Haptics.selectionAsync();
                            } catch {}
                            toggleExercise(r, ex, exIdx, rIdx);
                          }}
                          activeOpacity={0.7}
                          style={[
                            styles.exerciseFilterRow,
                            {
                              backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)',
                              opacity: included ? 1 : 0.52,
                              borderColor: isIOS ? 'transparent' : colors.border,
                              borderWidth: isIOS ? 0 : 1,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.filterCheck,
                              {
                                borderColor: included
                                  ? colors.tint
                                  : isDark
                                  ? 'rgba(255,255,255,0.28)'
                                  : 'rgba(0,0,0,0.25)',
                                backgroundColor: included ? colors.tint : 'transparent',
                              },
                            ]}
                          >
                            {included && <CheckCircle2 size={13} color={contrastText} />}
                          </View>

                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              style={[
                                styles.exerciseFilterName,
                                {
                                  color: included ? colors.text : colors.textSecondary,
                                  textDecorationLine: included ? 'none' : 'line-through',
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {ex.name || 'Ejercicio'}
                            </Text>
                            <Text style={[styles.exerciseFilterGroup, { color: colors.textSecondary }]} numberOfLines={1}>
                              {primaryLabels.length > 0
                                ? primaryLabels.join(', ') +
                                  (secondaryLabels.length > 0 ? ` · +${secondaryLabels.join(', ')} (ind.)` : '')
                                : 'Sin grupo asignado'}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.setsPill,
                              {
                                backgroundColor: included
                                  ? colors.tint + '1A'
                                  : isDark
                                  ? 'rgba(255,255,255,0.06)'
                                  : 'rgba(0,0,0,0.05)',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.setsPillText,
                                { color: included ? colors.tint : colors.textMuted },
                              ]}
                            >
                              {sets} {sets === 1 ? 'serie' : 'series'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

/* --- TARJETA PRINCIPAL DE VOLUMEN MUSCULAR SEMANAL --- */
export function WeeklyMuscleVolumeCard({
  routines = [],
  goal,
  onOpenSettings,
}: {
  routines: any[];
  goal?: string;
  onOpenSettings?: () => void;
}) {
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isIOS = Platform.OS === 'ios';
  const controlBackground = getUnselectedControlColors(theme).backgroundColor;
  const contrastText = getContrastTextColor(colors.tint);

  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedMuscleKey, setSelectedMuscleKey] = useState<string | null>(null);
  const [showFilterModal, setShowFilterModal] = useState(false);

  const { exclusions, toggleExercise } = useWeeklyVolumeExclusions();

  const handleToggleExpand = () => {
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsExpanded(prev => !prev);
  };

  const goalRange = useMemo(() => getGoalRange(goal), [goal]);

  const routineByKey = useMemo(() => {
    const map = new Map<string, { routine: any; rIdx: number }>();
    (routines || []).forEach((r, idx) => {
      const id = String(r?.id ?? r?.routine_id ?? `routine-${idx}`);
      map.set(id, { routine: r, rIdx: idx });
    });
    return map;
  }, [routines]);

  const volumeData = useMemo(() => {
    const directTotals: Record<string, number> = Object.fromEntries(TRACKED_MUSCLES.map(m => [m.key, 0]));
    const indirectTotals: Record<string, number> = Object.fromEntries(TRACKED_MUSCLES.map(m => [m.key, 0]));
    const contributionsByMuscle: Record<string, any[]> = Object.fromEntries(TRACKED_MUSCLES.map(m => [m.key, []]));
    const detectedSubMuscles: Record<string, Set<string>> = Object.fromEntries(
      TRACKED_MUSCLES.map(m => [m.key, new Set<string>()])
    );
    const extraMuscles = new Map<string, any>();

    let routinesCounted = 0;
    let totalRoutinesWithExercises = 0;
    let excludedExercisesCount = 0;

    (Array.isArray(routines) ? routines : []).forEach((routine: any, routineIdx: number) => {
      const exercises = getRoutineExercises(routine);
      if (exercises.length === 0) return;

      totalRoutinesWithExercises += 1;
      const routineId = String(routine.id ?? routine.routine_id ?? `routine-${routineIdx}`);
      const routineName = routine.name || routine.routine_name || `Rutina ${routineIdx + 1}`;
      let hasIncludedExerciseInRoutine = false;

      exercises.forEach((exercise: any, exIdx: number) => {
        if (!isExerciseIncludedInVolume(exclusions, routine, exercise, exIdx)) {
          excludedExercisesCount += 1;
          return;
        }

        const sets = getPlannedSets(exercise);
        if (!sets) return;

        hasIncludedExerciseInRoutine = true;

        const { primary, secondary, extra } = classifyExerciseMuscles(exercise);
        const rawMuscleString = exercise.muscle_group || '';
        const rawTokens = Array.isArray(rawMuscleString)
          ? rawMuscleString
          : String(rawMuscleString)
              .split(/[,;/]/)
              .map(s => s.trim())
              .filter(Boolean);

        const rawLabels = [...new Set(rawTokens.map(formatMuscleTag).filter(Boolean))];
        const primaryLabels = primary.map(key => MUSCLE_BY_KEY.get(key)?.label || formatMuscleTag(key));
        const secondaryLabels = secondary.map(key => MUSCLE_BY_KEY.get(key)?.label || formatMuscleTag(key));

        primary.forEach(canonicalKey => {
          if (canonicalKey in directTotals) {
            directTotals[canonicalKey] += sets;
            rawLabels.forEach(lbl => {
              if (ALIAS_TO_MUSCLE.get(normalizeKey(lbl)) === canonicalKey) {
                detectedSubMuscles[canonicalKey].add(lbl);
              }
            });
            contributionsByMuscle[canonicalKey].push({
              id: `${routineId}-${exIdx}-direct`,
              routineId,
              routineName,
              routineRef: routine,
              routineIdx,
              exerciseRef: exercise,
              exIdx,
              rawExerciseName: exercise.name || 'Ejercicio',
              sets,
              role: 'direct',
              primaryLabels,
              secondaryLabels,
              rawLabels,
            });
          }
        });

        secondary.forEach(canonicalKey => {
          if (canonicalKey in indirectTotals) {
            indirectTotals[canonicalKey] += sets;
            rawLabels.forEach(lbl => {
              if (ALIAS_TO_MUSCLE.get(normalizeKey(lbl)) === canonicalKey) {
                detectedSubMuscles[canonicalKey].add(lbl);
              }
            });
            contributionsByMuscle[canonicalKey].push({
              id: `${routineId}-${exIdx}-indirect`,
              routineId,
              routineName,
              routineRef: routine,
              routineIdx,
              exerciseRef: exercise,
              exIdx,
              rawExerciseName: exercise.name || 'Ejercicio',
              sets,
              role: 'indirect',
              primaryLabels,
              secondaryLabels,
              rawLabels,
            });
          }
        });

        if (primary.length === 0 && secondary.length === 0) {
          extra.forEach(normalizedKey => {
            const rawLabel = String(exercise.muscle_group || normalizedKey);
            const label =
              MUSCLE_NAMES_ES[rawLabel.toLowerCase()] ||
              rawLabel.replace(/[_-]/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
            const existing = extraMuscles.get(normalizedKey);
            const nextContributions = [
              ...(existing?.contributions || []),
              {
                id: `${routineId}-${exIdx}-extra`,
                routineId,
                routineName,
                routineRef: routine,
                routineIdx,
                exerciseRef: exercise,
                exIdx,
                rawExerciseName: exercise.name || 'Ejercicio',
                sets,
                role: 'direct',
                primaryLabels: [label],
                secondaryLabels: [],
                rawLabels: [label],
              },
            ];
            extraMuscles.set(normalizedKey, {
              key: `extra:${normalizedKey}`,
              label,
              includedMuscles: [label],
              directSets: (existing?.directSets || 0) + sets,
              indirectSets: existing?.indirectSets || 0,
              contributions: nextContributions,
            });
          });
        }
      });

      if (hasIncludedExerciseInRoutine) {
        routinesCounted += 1;
      }
    });

    const baseRows = [
      ...TRACKED_MUSCLES.map(muscle => {
        const extraDetected = Array.from(detectedSubMuscles[muscle.key] || []);
        const allIncluded = [...new Set([...(muscle.includedMuscles || [muscle.label]), ...extraDetected])];
        return {
          key: muscle.key,
          label: muscle.label,
          includedMuscles: allIncluded,
          directSets: directTotals[muscle.key],
          indirectSets: indirectTotals[muscle.key],
          contributions: contributionsByMuscle[muscle.key] || [],
        };
      }),
      ...Array.from(extraMuscles.values()),
    ];

    const rows = baseRows.map(row => {
      const directSets = Math.round(row.directSets * 10) / 10;
      const indirectSets = Math.round(row.indirectSets * 10) / 10;
      const maxIndirectContribution = Math.ceil(goalRange.min * 0.6);
      const indirectContribution = Math.min(
        maxIndirectContribution,
        Math.round(indirectSets * INDIRECT_SET_FACTOR * 10) / 10
      );
      const effectiveSets =
        directSets >= goalRange.min
          ? directSets
          : Math.min(goalRange.max, Math.round((directSets + indirectContribution) * 10) / 10);

      const isOver = directSets > goalRange.max;
      const isBelow = effectiveSets < goalRange.min;
      const isNearMinimum = !isOver && !isBelow && effectiveSets < goalRange.min + 2 && directSets < goalRange.min;
      const status: 'red' | 'orange' | 'green' = isOver ? 'red' : isBelow || isNearMinimum ? 'orange' : 'green';

      let recommendation = 'Volumen dentro del rango recomendado para tu objetivo.';
      if (isOver) {
        const excess = Math.ceil(directSets - goalRange.max);
        recommendation = `Supera el máximo orientativo en ${excess} ${
          excess === 1 ? 'serie directa' : 'series directas'
        }. Revisa si puedes reducir o repartir ese volumen.`;
      } else if (isBelow) {
        const missing = Math.max(1, Math.ceil(goalRange.min - effectiveSets));
        if (directSets === 0 && indirectSets > 0) {
          recommendation = `Recibe trabajo indirecto en otros ejercicios (${indirectSets} ${
            indirectSets === 1 ? 'serie' : 'series'
          }, ≈ ${Math.round(indirectContribution)} efectivas). Añade unas ${missing} ${
            missing === 1 ? 'serie directa' : 'series directas'
          } si quieres cubrir el mínimo.`;
        } else if (directSets === 0) {
          recommendation =
            'No hay series planificadas. Añade trabajo de forma progresiva si quieres incluir este músculo.';
        } else if (indirectSets > 0) {
          recommendation = `Con el apoyo indirecto (+${indirectSets} series) suma ≈ ${Math.round(
            effectiveSets
          )} series efectivas. Añade ${missing} ${
            missing === 1 ? 'serie directa' : 'series directas'
          } para llegar al mínimo.`;
        } else {
          recommendation = `Faltan aproximadamente ${missing} ${
            missing === 1 ? 'serie' : 'series'
          } para llegar al mínimo orientativo.`;
        }
      } else if (isNearMinimum) {
        recommendation =
          indirectSets > 0
            ? `Cumple el mínimo gracias al trabajo indirecto (+${indirectSets} series). Valora añadir 1–2 series directas si buscas priorizar este músculo.`
            : 'Está cerca del límite inferior. Valora añadir 1–2 series si recuperas bien.';
      } else if (directSets < goalRange.min && indirectSets > 0) {
        recommendation = `En rango combinando ${directSets} directas y ${indirectSets} indirectas (≈ ${Math.round(
          effectiveSets
        )} efectivas).`;
      }

      const routineGroupsMap = new Map<string, any>();
      (row.contributions || []).forEach((item: any) => {
        const existingGroup = routineGroupsMap.get(item.routineId) || {
          routineId: item.routineId,
          routineName: item.routineName,
          directSets: 0,
          indirectSets: 0,
          exercises: [],
        };
        if (item.role === 'direct') {
          existingGroup.directSets += item.sets;
        } else {
          existingGroup.indirectSets += item.sets;
        }
        existingGroup.exercises.push(item);
        routineGroupsMap.set(item.routineId, existingGroup);
      });

      return {
        ...row,
        sets: directSets,
        directSets,
        indirectSets,
        effectiveSets,
        indirectContribution,
        status,
        recommendation,
        routineGroups: Array.from(routineGroupsMap.values()),
        progress: Math.min(100, (effectiveSets / goalRange.max) * 100),
        statusLabel: status === 'red' ? 'Por encima' : status === 'orange' ? 'Ajustar' : 'En rango',
      };
    });

    const statusOrder: Record<string, number> = { red: 0, orange: 1, green: 2 };
    rows.sort(
      (a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        b.directSets - a.directSets ||
        b.indirectSets - a.indirectSets
    );

    const optimalCount = rows.filter(r => r.status === 'green').length;
    const reviewCount = rows.length - optimalCount;

    return {
      rows,
      routinesCounted,
      totalRoutinesWithExercises,
      excludedExercisesCount,
      optimalCount,
      reviewCount,
    };
  }, [routines, exclusions, goalRange]);

  const selectedMuscle = useMemo(
    () => (selectedMuscleKey ? volumeData.rows.find(r => r.key === selectedMuscleKey) || null : null),
    [volumeData.rows, selectedMuscleKey]
  );

  const openRoutineFilterFromView = () => {
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    if (onOpenSettings) {
      onOpenSettings();
      return;
    }
    setSelectedMuscleKey(null);
    setShowFilterModal(true);
  };

  return (
    <View
      style={[
        styles.container,
        getAppleCardSurfaceStyle(theme, 20),
        !isIOS && {
          borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)',
          backgroundColor: colors.card,
        },
      ]}
    >
      {shouldUseContentGlass(theme) && (
        <GlassView
          glassEffectStyle="regular"
          colorScheme={isDark ? 'dark' : 'light'}
          style={[StyleSheet.absoluteFill, { borderRadius: isIOS ? 20 : 26 }]}
        />
      )}

      {/* Cabecera colapsable idéntica al frontend */}
      <TouchableOpacity
        onPress={handleToggleExpand}
        activeOpacity={0.8}
        style={[
          styles.cardHeaderButton,
          isExpanded && {
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
          },
        ]}
      >
        <View style={styles.headerLeft}>
          <View style={[styles.headerIconCircle, { backgroundColor: colors.tint + '18' }]}>
            <Activity size={22} color={colors.tint} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.cardTitle, { color: colors.text }, isIOS && { fontWeight: '700' }]}>
              Volumen muscular semanal
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]} numberOfLines={2}>
              {isExpanded
                ? 'Toca cualquier músculo para ver qué subgrupos cuentan en la suma y en qué rutina están.'
                : `${volumeData.optimalCount} músculos en rango · ${volumeData.reviewCount} a revisar`}
            </Text>

            <View style={styles.pillsRow}>
              <View style={[styles.goalPill, { backgroundColor: colors.tint + '15' }]}>
                <Target size={11} color={colors.tint} style={{ marginRight: 4 }} />
                <Text style={[styles.goalPillText, { color: colors.tint }]}>{goalRange.label}</Text>
              </View>

              <View style={[styles.rangePill, { backgroundColor: controlBackground }]}>
                <Text style={[styles.rangePillText, { color: colors.textSecondary }]}>
                  {`Rango: ${goalRange.min}–${goalRange.max} series`}
                </Text>
              </View>
            </View>
          </View>

          <ChevronDown
            size={20}
            color={colors.textSecondary}
            style={{
              transform: [{ rotate: isExpanded ? '180deg' : '0deg' }],
              marginTop: 2,
            }}
          />
        </View>
      </TouchableOpacity>

      {/* Contenido expandible */}
      {isExpanded && (
        <View style={styles.expandedContent}>
          {/* Resumen numérico (Rutinas activas / En rango / A revisar) */}
          <View style={styles.summaryBentoGrid}>
            <View style={[styles.bentoTile, { backgroundColor: controlBackground }]}>
              <Text style={[styles.bentoNumber, { color: colors.text }]}>{volumeData.routinesCounted}</Text>
              <Text style={[styles.bentoLabel, { color: colors.textSecondary }]}>Rutinas activas</Text>
            </View>

            <View style={[styles.bentoTile, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
              <Text style={[styles.bentoNumber, { color: '#10b981' }]}>{volumeData.optimalCount}</Text>
              <Text style={[styles.bentoLabel, { color: colors.textSecondary }]}>En rango</Text>
            </View>

            <View
              style={[
                styles.bentoTile,
                {
                  backgroundColor:
                    volumeData.reviewCount > 0 ? 'rgba(245, 158, 11, 0.12)' : controlBackground,
                },
              ]}
            >
              <Text
                style={[
                  styles.bentoNumber,
                  { color: volumeData.reviewCount > 0 ? '#f59e0b' : colors.text },
                ]}
              >
                {volumeData.reviewCount}
              </Text>
              <Text style={[styles.bentoLabel, { color: colors.textSecondary }]}>A revisar</Text>
            </View>
          </View>

          {/* Botón directo para elegir qué rutinas y ejercicios entran desde esta vista */}
          {volumeData.totalRoutinesWithExercises > 0 && (
            <TouchableOpacity
              onPress={openRoutineFilterFromView}
              style={[
                styles.fullFilterBtn,
                {
                  backgroundColor: colors.tint + '15',
                  borderColor: colors.tint + '35',
                  borderWidth: isIOS ? 0 : 1,
                },
              ]}
              activeOpacity={0.75}
            >
              <FolderKanban size={15} color={colors.tint} style={{ marginRight: 7 }} />
              <Text style={[styles.fullFilterBtnText, { color: colors.tint }]}>
                Elegir rutinas y ejercicios
              </Text>
              {volumeData.excludedExercisesCount > 0 && (
                <View style={[styles.excludedBadge, { backgroundColor: colors.tint + '25' }]}>
                  <Text style={[styles.excludedBadgeText, { color: colors.tint }]}>
                    {`${volumeData.excludedExercisesCount} excl.`}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          {volumeData.totalRoutinesWithExercises === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)' },
              ]}
            >
              <Dumbbell size={22} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Aún no hay rutinas con ejercicios
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Cuando añadas ejercicios, verás aquí las series semanales estimadas por músculo.
              </Text>
            </View>
          ) : (
            <View style={styles.rowsGrid}>
              {volumeData.rows.map(row => {
                const statusColor =
                  row.status === 'red' ? '#ef4444' : row.status === 'orange' ? '#f59e0b' : '#10b981';

                return (
                  <TouchableOpacity
                    key={row.key}
                    onPress={() => setSelectedMuscleKey(row.key)}
                    activeOpacity={0.75}
                    style={[
                      styles.muscleCard,
                      {
                        backgroundColor:
                          row.status === 'red'
                            ? 'rgba(239, 68, 68, 0.06)'
                            : row.status === 'orange'
                            ? 'rgba(245, 158, 11, 0.06)'
                            : 'rgba(16, 185, 129, 0.06)',
                        borderColor: statusColor + '2A',
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <View style={styles.muscleTopRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}>
                        <Text
                          style={[styles.muscleName, { color: colors.text }, isIOS && { fontWeight: '700' }]}
                          numberOfLines={1}
                        >
                          {row.label}
                        </Text>
                        <ChevronRight size={14} color={colors.textMuted} />
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: statusColor + '18' }]}>
                        {row.status === 'green' ? (
                          <CheckCircle2 size={11} color={statusColor} />
                        ) : (
                          <AlertTriangle size={11} color={statusColor} />
                        )}
                        <Text style={[styles.statusText, { color: statusColor }]}>{row.statusLabel}</Text>
                      </View>
                    </View>

                    <View style={styles.muscleNumbersRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                        <Text style={[styles.setsNum, { color: statusColor }]}>{row.directSets}</Text>
                        <Text style={[styles.setsUnit, { color: colors.textMuted }]}>directas</Text>
                        {row.indirectSets > 0 && (
                          <View style={[styles.indirectBadge, { backgroundColor: controlBackground }]}>
                            <Text style={[styles.indirectBadgeText, { color: colors.textSecondary }]}>
                              {`+${row.indirectSets} ind.`}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.targetLabel, { color: colors.textMuted }]}>
                        {`objetivo ${goalRange.min}–${goalRange.max}`}
                      </Text>
                    </View>

                    <View style={[styles.progressBarBg, { backgroundColor: controlBackground }]}>
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            width: `${row.progress}%`,
                            backgroundColor: statusColor,
                          },
                        ]}
                      />
                    </View>

                    {(row.status !== 'green' || (row.directSets < goalRange.min && row.indirectSets > 0)) && (
                      <Text style={[styles.muscleRecommendation, { color: statusColor }]}>
                        {row.recommendation}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Text style={[styles.footerNote, { color: colors.textMuted }]}>
            {`Toca cualquier músculo para ver el detalle por rutina y ejercicio. También puedes elegir desde aquí qué ejercicios entran en el recuento semanal. ${goalRange.advice}`}
          </Text>
        </View>
      )}

      {/* Modal de Desglose por Músculo (1:1 con frontend + acceso directo al filtro de ejercicios) */}
      {selectedMuscle && (
        <SwipeableBottomSheet
          scrollable
          visible={Boolean(selectedMuscle)}
          onClose={() => setSelectedMuscleKey(null)}
          isDark={isDark}
          backgroundColor={colors.card}
          height="88%"
          maxHeight="90%"
        >
          <View
            style={[
              styles.modalHeader,
              { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
            ]}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <Text style={[styles.modalTitle, { color: colors.text }, isIOS && { fontWeight: '700' }]}>
                  {selectedMuscle.label}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor:
                        selectedMuscle.status === 'red'
                          ? 'rgba(239, 68, 68, 0.16)'
                          : selectedMuscle.status === 'orange'
                          ? 'rgba(245, 158, 11, 0.16)'
                          : 'rgba(16, 185, 129, 0.16)',
                    },
                  ]}
                >
                  {selectedMuscle.status === 'green' ? (
                    <CheckCircle2 size={11} color="#10b981" />
                  ) : (
                    <AlertTriangle size={11} color={selectedMuscle.status === 'red' ? '#ef4444' : '#f59e0b'} />
                  )}
                  <Text
                    style={[
                      styles.statusText,
                      {
                        color:
                          selectedMuscle.status === 'red'
                            ? '#ef4444'
                            : selectedMuscle.status === 'orange'
                            ? '#f59e0b'
                            : '#10b981',
                      },
                    ]}
                  >
                    {selectedMuscle.statusLabel}
                  </Text>
                </View>
              </View>
              <Text style={[styles.modalSubtitle, { color: colors.textSecondary, marginTop: 4 }]}>
                {`Objetivo semanal (${goalRange.label.toLowerCase()}): ${goalRange.min}–${goalRange.max} series`}
              </Text>
            </View>
            <LiquidCloseButton
              onPress={() => setSelectedMuscleKey(null)}
              iconColor={colors.textSecondary}
              style={styles.closeBtn}
            />
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.filterScroll}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {/* 3 Cajas numéricas: Directas / Indirectas / Efectivas est. */}
            <View style={styles.summaryBentoGrid}>
              <View style={[styles.breakdownStatCard, { backgroundColor: controlBackground }]}>
                <Text style={[styles.bentoNumber, { color: colors.text }]}>{selectedMuscle.directSets}</Text>
                <Text style={[styles.bentoLabel, { color: colors.textSecondary }]}>Series directas</Text>
              </View>
              <View style={[styles.breakdownStatCard, { backgroundColor: controlBackground }]}>
                <Text style={[styles.bentoNumber, { color: colors.textSecondary }]}>
                  {`+${selectedMuscle.indirectSets}`}
                </Text>
                <Text style={[styles.bentoLabel, { color: colors.textSecondary }]}>Indirectas</Text>
              </View>
              <View
                style={[
                  styles.breakdownStatCard,
                  { backgroundColor: colors.tint + '15', borderColor: colors.tint + '30', borderWidth: 1 },
                ]}
              >
                <Text style={[styles.bentoNumber, { color: colors.tint }]}>{selectedMuscle.effectiveSets}</Text>
                <Text style={[styles.bentoLabel, { color: colors.tint }]}>Efectivas est.</Text>
              </View>
            </View>

            {/* Músculos que cuentan en la suma */}
            <View style={[styles.subMusclesBox, { backgroundColor: controlBackground }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Layers size={14} color={colors.tint} />
                <Text style={[styles.sectionOverline, { color: colors.textSecondary }]}>
                  MÚSCULOS QUE CUENTAN EN LA SUMA
                </Text>
              </View>
              <View style={styles.chipsWrap}>
                {(selectedMuscle.includedMuscles || [selectedMuscle.label]).map((muscleName: string) => (
                  <View
                    key={muscleName}
                    style={[
                      styles.muscleTagChip,
                      {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.9)',
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.muscleTagText, { color: colors.text }]}>{muscleName}</Text>
                  </View>
                ))}
              </View>
              <Text style={[styles.subMusclesHelp, { color: colors.textSecondary }]}>
                {`Las series donde ${selectedMuscle.label.toLowerCase()} es el músculo principal suman al 100% como directas. Cuando participa como secundario, se registra aparte como indirecta (+ind.).`}
              </Text>
            </View>

            {/* Cabecera Rutinas donde se trabaja + acceso rápido a elegir ejercicios */}
            <View style={styles.breakdownSectionHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <FolderKanban size={14} color={colors.tint} />
                <Text style={[styles.sectionOverline, { color: colors.textSecondary }]}>
                  {`RUTINAS DONDE SE TRABAJA (${selectedMuscle.routineGroups.length})`}
                </Text>
              </View>
              <TouchableOpacity
                onPress={openRoutineFilterFromView}
                activeOpacity={0.75}
                style={[styles.inlineFilterBtn, { backgroundColor: colors.tint + '18' }]}
              >
                <Text style={[styles.inlineFilterBtnText, { color: colors.tint }]}>Elegir ejercicios</Text>
              </TouchableOpacity>
            </View>

            {selectedMuscle.routineGroups.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)' },
                ]}
              >
                <Dumbbell size={20} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {`Sin ejercicios activos para ${selectedMuscle.label.toLowerCase()}`}
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                  Ninguno de los ejercicios incluidos en el recuento semanal trabaja este grupo muscular.
                </Text>
              </View>
            ) : (
              selectedMuscle.routineGroups.map((group: any) => {
                const routineMeta = routineByKey.get(String(group.routineId));
                return (
                  <View
                    key={group.routineId}
                    style={[
                      styles.routineFilterCard,
                      {
                        backgroundColor: controlBackground,
                        borderColor: isIOS ? 'transparent' : colors.border,
                        borderWidth: isIOS ? 0 : 1,
                        padding: 0,
                        overflow: 'hidden',
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.groupHeader,
                        {
                          borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                        },
                      ]}
                    >
                      <Text style={[styles.routineFilterName, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                        {group.routineName}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {group.directSets > 0 && (
                          <View style={[styles.setsPill, { backgroundColor: colors.tint + '20' }]}>
                            <Text style={[styles.setsPillText, { color: colors.tint }]}>
                              {`${group.directSets} ${group.directSets === 1 ? 'directa' : 'directas'}`}
                            </Text>
                          </View>
                        )}
                        {group.indirectSets > 0 && (
                          <View
                            style={[
                              styles.setsPill,
                              { backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.06)' },
                            ]}
                          >
                            <Text style={[styles.setsPillText, { color: colors.textSecondary }]}>
                              {`+${group.indirectSets} ind.`}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>

                    {group.exercises.map((item: any, idx: number) => {
                      const isDirect = item.role === 'direct';
                      const otherPrimary = (item.primaryLabels || []).filter(Boolean).join(', ');
                      const allInvolved = [
                        ...new Set([...(item.primaryLabels || []), ...(item.secondaryLabels || []), ...(item.rawLabels || [])]),
                      ].filter(Boolean);
                      const targetRoutine = item.routineRef || routineMeta?.routine;
                      const targetEx = item.exerciseRef;

                      return (
                        <TouchableOpacity
                          key={item.id}
                          disabled={!targetRoutine || !targetEx}
                          onPress={() => {
                            if (!targetRoutine || !targetEx) return;
                            try {
                              void Haptics.selectionAsync();
                            } catch {}
                            toggleExercise(targetRoutine, targetEx, item.exIdx ?? idx, item.routineIdx ?? 0);
                          }}
                          activeOpacity={0.7}
                          style={[
                            styles.breakdownExerciseRow,
                            idx > 0 && {
                              borderTopWidth: StyleSheet.hairlineWidth,
                              borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.filterCheck,
                              {
                                backgroundColor: colors.tint,
                                borderColor: colors.tint,
                              },
                            ]}
                          >
                            <CheckCircle2 size={12} color={contrastText} />
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[styles.contribExName, { color: colors.text }]} numberOfLines={1}>
                              {item.rawExerciseName}
                            </Text>
                            <Text style={[styles.contribRoutineName, { color: colors.textSecondary }]} numberOfLines={2}>
                              {isDirect
                                ? `Principal: ${otherPrimary || selectedMuscle.label}${
                                    item.secondaryLabels?.length ? ` · Secundario: ${item.secondaryLabels.join(', ')}` : ''
                                  }`
                                : `Secundario en ejercicio de ${otherPrimary || allInvolved[0] || 'compuesto'}`}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.setsPill,
                              {
                                backgroundColor: isDirect
                                  ? 'rgba(16, 185, 129, 0.16)'
                                  : isDark
                                  ? 'rgba(255,255,255,0.08)'
                                  : 'rgba(0,0,0,0.05)',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.setsPillText,
                                { color: isDirect ? '#10b981' : colors.textSecondary },
                              ]}
                            >
                              {isDirect ? `${item.sets} ${item.sets === 1 ? 'serie' : 'series'}` : `+${item.sets} ind.`}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                );
              })
            )}
          </ScrollView>
        </SwipeableBottomSheet>
      )}

      {/* Modal de selección global desde la vista */}
      {showFilterModal && (
        <RoutineVolumeFilterModal
          visible={showFilterModal}
          routines={routines}
          onClose={() => setShowFilterModal(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    borderCurve: 'continuous',
    borderWidth: 1,
    marginBottom: 26,
    overflow: 'hidden',
  },
  cardHeaderButton: {
    padding: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  headerIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
    marginTop: 3,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  goalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  goalPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  rangePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  rangePillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  expandedContent: {
    padding: 16,
    paddingTop: 14,
    gap: 14,
  },
  summaryBentoGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  bentoTile: {
    flex: 1,
    padding: 10,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
  },
  breakdownStatCard: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
  },
  bentoNumber: {
    fontSize: 18,
    fontWeight: '900',
  },
  bentoLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center',
  },
  fullFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 14,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
  },
  fullFilterBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  excludedBadge: {
    marginLeft: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  excludedBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  rowsGrid: {
    gap: 8,
  },
  muscleCard: {
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: 13,
  },
  muscleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  muscleName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  muscleNumbersRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  setsNum: {
    fontSize: 19,
    fontWeight: '900',
  },
  setsUnit: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  indirectBadge: {
    marginLeft: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  indirectBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  targetLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  progressBarBg: {
    height: 5,
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2.5,
  },
  muscleRecommendation: {
    marginTop: 8,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
  },
  footerNote: {
    fontSize: 10.5,
    lineHeight: 15,
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitleIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    flexShrink: 1,
  },
  modalSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    lineHeight: 16,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterScroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 34,
  },
  routineFilterCard: {
    borderRadius: 18,
    borderCurve: 'continuous',
    padding: 14,
  },
  routineFilterTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  routineFilterName: {
    fontSize: 14,
    fontWeight: '800',
  },
  routineFilterStats: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  quickToggleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  quickPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  exerciseFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderCurve: 'continuous',
  },
  filterCheck: {
    width: 21,
    height: 21,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseFilterName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  exerciseFilterGroup: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 1,
  },
  setsPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  setsPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  subMusclesBox: {
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: 14,
    gap: 10,
  },
  sectionOverline: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  muscleTagChip: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  muscleTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  subMusclesHelp: {
    fontSize: 11,
    lineHeight: 16,
  },
  breakdownSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  inlineFilterBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  inlineFilterBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  breakdownExerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  contribExName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  contribRoutineName: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 16,
  },
  emptyNote: {
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 16,
  },
});

export default WeeklyMuscleVolumeCard;
