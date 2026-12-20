/* backend/utils/workoutValidation.js */

export const MAX_REPS_PER_SET = 300;
export const MAX_WEIGHT_KG = 2000;
export const MAX_REPS_FOR_1RM = 30;
export const DUPLICATE_DATE_WINDOW_MS = 60 * 1000;
export const DUPLICATE_DURATION_WINDOW_SEC = 5;

/**
 * Estima el 1RM (Epley) evitando extrapolaciones absurdas con series muy largas.
 * Por encima de 30 repeticiones la fórmula de Epley pierde sentido fisiológico
 * (p. ej. 15 kg x 1010 reps = 520 kg).
 */
export const calculate1RM = (weight, reps) => {
  const weightNum = parseFloat(weight);
  const repsNum = parseInt(reps, 10);
  if (
    isNaN(weightNum) ||
    isNaN(repsNum) ||
    weightNum <= 0 ||
    weightNum > MAX_WEIGHT_KG ||
    repsNum <= 0 ||
    repsNum > MAX_REPS_FOR_1RM
  ) {
    return 0;
  }
  const estimated1RM = weightNum * (1 + repsNum / 30);
  return Math.round(estimated1RM * 100) / 100;
};

/**
 * Selecciona la mejor serie válida para calcular 1RM (no calentamiento, peso > 0, 1 <= reps <= 30).
 */
export const selectBestSetFor1RM = (sets = []) => {
  let bestSetWeight = 0;
  let bestSet = null;

  for (const set of sets) {
    const weight = parseFloat(set?.weight_kg) || 0;
    const reps = parseInt(set?.reps, 10) || 0;
    const isWarmup = set?.is_warmup === true || set?.is_warmup === 'true' || set?.is_warmup === 1;

    if (isWarmup || weight <= 0 || weight > MAX_WEIGHT_KG || reps <= 0 || reps > MAX_REPS_FOR_1RM) {
      continue;
    }

    if (weight > bestSetWeight) {
      bestSetWeight = weight;
      bestSet = set;
    } else if (weight === bestSetWeight && reps > (parseInt(bestSet?.reps, 10) || 0)) {
      bestSet = set;
    }
  }

  return bestSet;
};

/**
 * Normaliza la lista de nombres de ejercicios para comparar firmas de sesión.
 */
export const normalizeExerciseNamesSignature = (names = []) => {
  return [...names]
    .map((n) => String(n || '').trim().toLowerCase())
    .sort()
    .join('|');
};
