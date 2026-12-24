/* frontend/src/utils/appMode.js */
import { useCallback, useEffect, useState } from 'react';

export const APP_MODES = {
  normal: {
    id: 'normal',
    label: 'Vista Normal',
    shortLabel: 'Normal',
    description: 'Entrenos de fuerza, rutinas, nutrición y comunidad completa.',
    badge: 'Completa',
  },
  cardio: {
    id: 'cardio',
    label: 'Modo Runner / Ciclista',
    shortLabel: 'Cardio',
    description: 'Dashboard de kilómetros, ritmos, rutas GPS, marcas y cardio rápido.',
    badge: 'Cardio & GPS',
  },
  trainer: {
    id: 'trainer',
    label: 'Modo Entrenador',
    shortLabel: 'Entrenador',
    description: 'Solo lo que necesita un coach: clientes, chats, rutinas y ejercicios.',
    badge: 'Coach',
  },
  admin: {
    id: 'admin',
    label: 'Modo Administrador',
    shortLabel: 'Admin',
    description: 'Panel de sistema, usuarios, seguridad y gestión integral.',
    badge: 'Admin',
  },
};

export const CARDIO_DISCIPLINES = [
  { id: 'all', label: 'Todo', shortLabel: 'Todos', unit: 'km', defaultGoal: 25 },
  { id: 'running', label: 'Running', shortLabel: 'Running', unit: 'km', defaultGoal: 20 },
  { id: 'cycling', label: 'Ciclismo', shortLabel: 'Ciclismo', unit: 'km', defaultGoal: 60 },
  { id: 'swimming', label: 'Natación', shortLabel: 'Natación', unit: 'm', defaultGoal: 2000 },
  { id: 'mind', label: 'Yoga y Mente', shortLabel: 'Yoga', unit: 'min', defaultGoal: 90 },
  { id: 'hiit', label: 'HIIT / Indoor', shortLabel: 'Indoor', unit: 'min', defaultGoal: 120 },
  { id: 'walking', label: 'Trail / Paseo', shortLabel: 'Trail', unit: 'km', defaultGoal: 15 },
];

const APP_MODE_EVENT = 'pfg_app_mode_changed';
const CARDIO_DISCIPLINE_EVENT = 'pfg_cardio_discipline_changed';
const CARDIO_GOALS_EVENT = 'pfg_cardio_goals_changed';

const getModeStorageKey = (userId) => (userId != null ? `pfg_app_mode_u${userId}` : 'pfg_app_mode_guest');
const getDisciplineStorageKey = (userId) =>
  userId != null ? `pfg_cardio_discipline_u${userId}` : 'pfg_cardio_discipline_guest';
const getGoalsStorageKey = (userId) =>
  userId != null ? `pfg_cardio_goals_u${userId}` : 'pfg_cardio_goals_guest';

export function getDefaultCardioGoals() {
  const defaults = {};
  CARDIO_DISCIPLINES.forEach((d) => {
    defaults[d.id] = d.defaultGoal;
  });
  return defaults;
}

export function readStoredCardioGoals(userProfile) {
  const defaults = getDefaultCardioGoals();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(getGoalsStorageKey(userProfile?.id));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    const merged = { ...defaults };
    CARDIO_DISCIPLINES.forEach((d) => {
      const val = Number(parsed[d.id]);
      if (Number.isFinite(val) && val > 0) merged[d.id] = val;
    });
    return merged;
  } catch {
    return defaults;
  }
}

export function setStoredCardioGoal(disciplineId, targetValue, userProfile) {
  const current = readStoredCardioGoals(userProfile);
  const disc = CARDIO_DISCIPLINES.find((d) => d.id === disciplineId) || CARDIO_DISCIPLINES[0];
  const parsed = Number(targetValue);
  const nextVal = Number.isFinite(parsed) && parsed > 0 ? parsed : disc.defaultGoal;
  const next = { ...current, [disc.id]: nextVal };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getGoalsStorageKey(userProfile?.id), JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new CustomEvent(CARDIO_GOALS_EVENT, { detail: next }));
  }
  return next;
}

export function getNormalizedUserRole(userProfile) {
  return String(userProfile?.role || 'user').toLowerCase().trim();
}

export function getAllowedAppModes(userProfile) {
  const role = getNormalizedUserRole(userProfile);
  if (role === 'admin') {
    return ['admin', 'trainer', 'cardio', 'normal'];
  }
  if (role === 'trainer') {
    return ['trainer', 'cardio', 'normal'];
  }
  return ['normal', 'cardio'];
}

export function isModeAllowedForUser(mode, userProfile) {
  return getAllowedAppModes(userProfile).includes(mode);
}

export function getDefaultAppMode(userProfile) {
  const role = getNormalizedUserRole(userProfile);
  if (role === 'admin') {
    return userProfile?.two_factor_enabled ? 'admin' : 'normal';
  }
  if (role === 'trainer') return 'trainer';
  return 'normal';
}

export function readStoredAppMode(userProfile) {
  const allowed = getAllowedAppModes(userProfile);
  const fallback = getDefaultAppMode(userProfile);
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(getModeStorageKey(userProfile?.id));
    if (raw && allowed.includes(raw)) {
      if (raw === 'admin' && !userProfile?.two_factor_enabled) {
        return 'normal';
      }
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return fallback;
}

export function setStoredAppMode(nextMode, userProfile) {
  const allowed = getAllowedAppModes(userProfile);
  const sanitized = allowed.includes(nextMode) ? nextMode : getDefaultAppMode(userProfile);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getModeStorageKey(userProfile?.id), sanitized);
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new CustomEvent(APP_MODE_EVENT, { detail: sanitized }));
  }
  return sanitized;
}

export function readStoredCardioDiscipline(userProfile) {
  if (typeof window === 'undefined') return 'all';
  try {
    const raw = window.localStorage.getItem(getDisciplineStorageKey(userProfile?.id));
    if (CARDIO_DISCIPLINES.some((item) => item.id === raw)) {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'all';
}

export function setStoredCardioDiscipline(discipline, userProfile) {
  const valid = CARDIO_DISCIPLINES.some((item) => item.id === discipline) ? discipline : 'all';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getDisciplineStorageKey(userProfile?.id), valid);
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new CustomEvent(CARDIO_DISCIPLINE_EVENT, { detail: valid }));
  }
  return valid;
}

export function getHomeViewForMode(mode, userProfile) {
  const safeMode = isModeAllowedForUser(mode, userProfile) ? mode : getDefaultAppMode(userProfile);
  switch (safeMode) {
    case 'trainer':
      return 'trainerClients';
    case 'admin':
      return 'adminPanel';
    case 'cardio':
      return 'cardioDashboard';
    case 'normal':
    default:
      return 'dashboard';
  }
}

export function useAppMode(userProfile) {
  const userId = userProfile?.id ?? null;
  const role = getNormalizedUserRole(userProfile);
  const [appMode, setAppModeState] = useState(() => readStoredAppMode(userProfile));
  const [cardioDiscipline, setCardioDisciplineState] = useState(() => readStoredCardioDiscipline(userProfile));
  const [cardioGoals, setCardioGoalsState] = useState(() => readStoredCardioGoals(userProfile));

  const twoFactorEnabled = Boolean(userProfile?.two_factor_enabled);
  useEffect(() => {
    setAppModeState(readStoredAppMode({ id: userId, role, two_factor_enabled: twoFactorEnabled }));
    setCardioDisciplineState(readStoredCardioDiscipline({ id: userId }));
    setCardioGoalsState(readStoredCardioGoals({ id: userId }));
  }, [userId, role, twoFactorEnabled]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleModeEvent = () => {
      setAppModeState(readStoredAppMode(userProfile));
    };
    const handleDisciplineEvent = () => {
      setCardioDisciplineState(readStoredCardioDiscipline(userProfile));
    };
    const handleGoalsEvent = () => {
      setCardioGoalsState(readStoredCardioGoals(userProfile));
    };
    window.addEventListener(APP_MODE_EVENT, handleModeEvent);
    window.addEventListener(CARDIO_DISCIPLINE_EVENT, handleDisciplineEvent);
    window.addEventListener(CARDIO_GOALS_EVENT, handleGoalsEvent);
    window.addEventListener('storage', handleModeEvent);
    return () => {
      window.removeEventListener(APP_MODE_EVENT, handleModeEvent);
      window.removeEventListener(CARDIO_DISCIPLINE_EVENT, handleDisciplineEvent);
      window.removeEventListener(CARDIO_GOALS_EVENT, handleGoalsEvent);
      window.removeEventListener('storage', handleModeEvent);
    };
  }, [userProfile]);

  const setAppMode = useCallback(
    (nextMode) => {
      const updated = setStoredAppMode(nextMode, userProfile);
      setAppModeState(updated);
      return updated;
    },
    [userProfile]
  );

  const setCardioDiscipline = useCallback(
    (nextDiscipline) => {
      const updated = setStoredCardioDiscipline(nextDiscipline, userProfile);
      setCardioDisciplineState(updated);
      return updated;
    },
    [userProfile]
  );

  const setCardioGoal = useCallback(
    (disciplineId, targetValue) => {
      const updated = setStoredCardioGoal(disciplineId, targetValue, userProfile);
      setCardioGoalsState(updated);
      return updated;
    },
    [userProfile]
  );

  const allowedModes = getAllowedAppModes(userProfile);
  const effectiveMode = allowedModes.includes(appMode) ? appMode : getDefaultAppMode(userProfile);

  return {
    appMode: effectiveMode,
    allowedModes,
    setAppMode,
    cardioDiscipline,
    setCardioDiscipline,
    cardioGoals,
    setCardioGoal,
  };
}
