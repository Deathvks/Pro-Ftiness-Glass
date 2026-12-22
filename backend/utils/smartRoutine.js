/* backend/utils/smartRoutine.js */
export const WEEKDAY_NAMES_ES = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};

/**
 * Selecciona de forma inteligente qué rutina sugerir hoy:
 * 1) Patrón de día de la semana (si ha hecho una rutina >= 2 veces este mismo día en los últimos 60 días).
 * 2) Rotación por historial (la rutina que lleva más tiempo sin entrenar).
 * 3) Rotación entre avisos para usuarios nuevos o sin historial (evita repetir siempre la misma).
 */
export const pickSmartRoutine = (routines, recentWorkouts, recentReminders, localDayOfWeek, timezone) => {
  if (!Array.isArray(routines) || routines.length === 0) return { routine: null, reason: 'none' };
  if (routines.length === 1) return { routine: routines[0], reason: 'single' };

  const tz = timezone || 'Europe/Madrid';
  const routineById = new Map(routines.map((r) => [String(r.id), r]));
  const lastTrainedAt = new Map();
  const weekdayCounts = new Map(); // routineId -> count on localDayOfWeek

  for (const w of recentWorkouts || []) {
    const rid = w.routine_id ? String(w.routine_id) : null;
    if (!rid || !routineById.has(rid)) continue;

    const wDate = new Date(w.workout_date);
    if (Number.isNaN(wDate.getTime())) continue;

    if (!lastTrainedAt.has(rid) || wDate.getTime() > lastTrainedAt.get(rid)) {
      lastTrainedAt.set(rid, wDate.getTime());
    }

    let wDay = wDate.getUTCDay();
    try {
      const weekdayShort = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: tz }).format(wDate);
      const mapDay = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      if (weekdayShort in mapDay) wDay = mapDay[weekdayShort];
    } catch { /* fallback UTC */ }

    if (wDay === localDayOfWeek) {
      weekdayCounts.set(rid, (weekdayCounts.get(rid) || 0) + 1);
    }
  }

  const lastRemindedIds = (recentReminders || [])
    .map((n) => {
      try {
        const parsed = typeof n.data === 'string' ? JSON.parse(n.data) : n.data;
        if (parsed?.routine_id && routineById.has(String(parsed.routine_id))) {
          return String(parsed.routine_id);
        }
      } catch { /* ignore */ }
      if (n.title) {
        const match = routines.find((r) => r.name && n.title.includes(r.name));
        if (match) return String(match.id);
      }
      return null;
    })
    .filter(Boolean);
  const lastRemindedId = lastRemindedIds[0] || null;

  // 1) Patrón real del día de la semana (>= 2 sesiones ese mismo día)
  const weekdayMatches = [...weekdayCounts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1]);
  if (weekdayMatches.length > 0) {
    const topRoutine = routineById.get(weekdayMatches[0][0]);
    if (topRoutine) {
      return { routine: topRoutine, reason: 'weekday_pattern' };
    }
  }

  // 2) Si hay historial de entrenamientos, elegir la rutina que lleva más tiempo sin hacerse
  if (lastTrainedAt.size > 0) {
    const neverTrained = routines.filter((r) => !lastTrainedAt.has(String(r.id)));
    if (neverTrained.length > 0) {
      const nextNew = neverTrained.find((r) => String(r.id) !== lastRemindedId) || neverTrained[0];
      return { routine: nextNew, reason: 'rotation' };
    }
    const sortedByOldest = [...routines].sort(
      (a, b) => (lastTrainedAt.get(String(a.id)) || 0) - (lastTrainedAt.get(String(b.id)) || 0)
    );
    const chosen = sortedByOldest.find((r) => String(r.id) !== lastRemindedId) || sortedByOldest[0];
    return { routine: chosen, reason: 'history_rotation' };
  }

  // 3) Usuario nuevo sin entrenamientos guardados: ir rotando paso a paso
  if (lastRemindedId) {
    const prevIdx = routines.findIndex((r) => String(r.id) === lastRemindedId);
    if (prevIdx >= 0) {
      return { routine: routines[(prevIdx + 1) % routines.length], reason: 'starter_rotation' };
    }
  }

  return { routine: routines[0], reason: 'starter_rotation' };
};

export const describeSmartRoutineReason = (reason, localDayOfWeek) => {
  const dayLabel = (WEEKDAY_NAMES_ES[localDayOfWeek] || 'hoy').toLowerCase();
  switch (reason) {
    case 'weekday_pattern':
      return `Sueles hacerla los ${dayLabel}`;
    case 'history_rotation':
      return 'Es la que lleva más tiempo sin hacerse';
    case 'rotation':
      return 'Siguiente rutina pendiente de probar';
    case 'starter_rotation':
      return 'Recomendada para arrancar hoy';
    case 'single':
      return 'Tu rutina principal lista';
    default:
      return 'Sugerencia inteligente para hoy';
  }
};
