/* backend/utils/starterPlans.js */

/**
 * Planes iniciales curados de 3 días (todos los exercise_list_id existen en producción,
 * cuentan con vídeo e imagen de referencia y priorizan ejercicios seguros para principiantes).
 */
export const STARTER_PLAN_VERSION = 2;

export const LEGACY_STARTER_NAMES = new Set([
  'día 1: circuito metabólico a',
  'día 2: circuito metabólico b',
  'día 3: full body burn',
  'día 1: empuje (push)',
  'día 2: tracción (pull)',
  'día 3: pierna (legs)',
  'día 1: torso pesado',
  'día 2: pierna pesada',
  'día 3: full body hipertrofia',
  'día 1: full body a',
  'día 2: movilidad y core',
  'día 3: full body b',
]);

export const STARTER_PLANS = {
  gain: [
    {
      name: 'Día 1: Torso Completo',
      description: 'Empuje y tracción equilibrados para pecho, espalda, hombro y tríceps.',
      exercises: [
        { exercise_list_id: 105582, sets: 3, reps: '8-10', rest_seconds: 120, reminder: 'Baja controlado 2 s y deja 1-2 reps en recámara.' },
        { exercise_list_id: 105509, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Pecho arriba, lleva los codos hacia la cadera.' },
        { exercise_list_id: 105505, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Evita arquear la zona lumbar al empujar.' },
        { exercise_list_id: 105517, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Tira hacia la parte alta del pecho sin balancearte.' },
        { exercise_list_id: 105595, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Sube hasta la altura del hombro con codos suaves.' },
        { exercise_list_id: 105494, sets: 2, reps: '12-15', rest_seconds: 60, reminder: 'Codos pegados al cuerpo; controla la subida.' },
      ],
    },
    {
      name: 'Día 2: Pierna Completa',
      description: 'Cuádriceps, isquiotibiales, glúteo y gemelo con buena estabilidad.',
      exercises: [
        { exercise_list_id: 105498, sets: 3, reps: '8-10', rest_seconds: 120, reminder: 'Baja controlado manteniendo rodillas alineadas.' },
        { exercise_list_id: 105586, sets: 3, reps: '8-10', rest_seconds: 120, reminder: 'Espalda neutra y cadera hacia atrás; siente el estiramiento.' },
        { exercise_list_id: 105580, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'No bloquees las rodillas del todo arriba.' },
        { exercise_list_id: 105521, sets: 3, reps: '12-15', rest_seconds: 75, reminder: 'Aprieta 1 s abajo y sube despacio.' },
        { exercise_list_id: 105525, sets: 2, reps: '12-15', rest_seconds: 60, reminder: 'Pausa breve arriba para notar el cuádriceps.' },
        { exercise_list_id: 105513, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Recorrido completo: estira abajo y pausa arriba.' },
      ],
    },
    {
      name: 'Día 3: Full Body Hipertrofia',
      description: 'Segunda frecuencia semanal para todo el cuerpo más bíceps y postura.',
      exercises: [
        { exercise_list_id: 105603, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Controla el descenso hasta el nivel del pecho.' },
        { exercise_list_id: 105510, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Junta escápulas al final del recorrido.' },
        { exercise_list_id: 105497, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Empuja desde los talones y aprieta glúteo 1 s arriba.' },
        { exercise_list_id: 105508, sets: 3, reps: '12-15', rest_seconds: 75, reminder: 'Cadera pegada al banco durante todo el movimiento.' },
        { exercise_list_id: 105570, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Tira hacia la frente abriendo los codos hacia fuera.' },
        { exercise_list_id: 105588, sets: 3, reps: '10-12', rest_seconds: 60, reminder: 'Sin balanceo de espalda; codos quietos.' },
      ],
    },
  ],

  lose: [
    {
      name: 'Día 1: Fuerza y Metabólico A',
      description: 'Base de fuerza de cuerpo completo con cierre metabólico para preservar músculo.',
      exercises: [
        { exercise_list_id: 105562, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Espalda neutra y ritmo fluido controlado.' },
        { exercise_list_id: 105565, sets: 3, reps: '10-15', rest_seconds: 60, reminder: 'Si cuesta, apoya rodillas manteniendo el tronco recto.' },
        { exercise_list_id: 105509, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Activa la espalda y evita encoger los hombros.' },
        { exercise_list_id: 105539, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Aprieta glúteos 1 s arriba sin arquear lumbares.' },
        { exercise_list_id: 105549, sets: 3, reps: '30-45 s', rest_seconds: 45, reminder: 'Abdomen firme y glúteo apretado; respira normal.' },
        { exercise_list_id: 105550, sets: 3, reps: '40 s', rest_seconds: 45, reminder: 'Mantén un ritmo constante y aterrizaje suave.' },
      ],
    },
    {
      name: 'Día 2: Tren Superior y Core',
      description: 'Trabajo muscular de torso y abdomen con descansos ágiles.',
      exercises: [
        { exercise_list_id: 105578, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Empuja suave sin bloquear los codos.' },
        { exercise_list_id: 105517, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Baja la barra hasta la clavícula controlando la subida.' },
        { exercise_list_id: 105505, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Core activo durante todo el recorrido.' },
        { exercise_list_id: 105570, sets: 3, reps: '15', rest_seconds: 60, reminder: 'Cuida la postura abriendo el pecho al final.' },
        { exercise_list_id: 105548, sets: 3, reps: '30 s', rest_seconds: 45, reminder: 'Lleva rodillas rápido al pecho manteniendo cadera estable.' },
        { exercise_list_id: 105545, sets: 2, reps: '30 s/lado', rest_seconds: 45, reminder: 'Cuerpo en línea recta sin dejar caer la cadera.' },
      ],
    },
    {
      name: 'Día 3: Pierna y Full Body Burn',
      description: 'Sesión completa de gasto calórico combinando grandes grupos musculares.',
      exercises: [
        { exercise_list_id: 105586, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Mantén la barra o mancuernas pegadas al cuerpo.' },
        { exercise_list_id: 105580, sets: 3, reps: '12-15', rest_seconds: 75, reminder: 'Baja profundo sin despegar la cadera del asiento.' },
        { exercise_list_id: 105601, sets: 3, reps: '12-15', rest_seconds: 75, reminder: 'Bajada estable y subida firme.' },
        { exercise_list_id: 105510, sets: 3, reps: '12-15', rest_seconds: 75, reminder: 'Tira con la espalda y evita tirones.' },
        { exercise_list_id: 105544, sets: 3, reps: '15', rest_seconds: 45, reminder: 'Sube despacio sin tirar del cuello.' },
        { exercise_list_id: 105551, sets: 3, reps: '8-12', rest_seconds: 60, reminder: 'Adapta el ritmo; prioriza técnica antes que velocidad.' },
      ],
    },
  ],

  recomp: [
    {
      name: 'Día 1: Torso Fuerza',
      description: 'Progresión en básicos de tren superior con descansos amplios para rendir bien.',
      exercises: [
        { exercise_list_id: 105582, sets: 4, reps: '6-8', rest_seconds: 150, reminder: 'Descansa bien; busca calidad en cada repetición.' },
        { exercise_list_id: 105509, sets: 4, reps: '8-10', rest_seconds: 120, reminder: 'Pausa breve atrás para notar toda la espalda.' },
        { exercise_list_id: 105505, sets: 3, reps: '8-10', rest_seconds: 120, reminder: 'Sube firme y baja en 2 segundos.' },
        { exercise_list_id: 105517, sets: 3, reps: '8-10', rest_seconds: 90, reminder: 'Evita tirar con impulso lumbar.' },
        { exercise_list_id: 105595, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Controla la bajada; poco impulso.' },
        { exercise_list_id: 105494, sets: 2, reps: '10-12', rest_seconds: 60, reminder: 'Extiende por completo apretando el tríceps.' },
      ],
    },
    {
      name: 'Día 2: Pierna Fuerza',
      description: 'Fuerza y masa muscular en cuádriceps, cadena posterior y glúteo.',
      exercises: [
        { exercise_list_id: 105498, sets: 4, reps: '6-8', rest_seconds: 150, reminder: 'Prioriza profundidad cómoda y control.' },
        { exercise_list_id: 105586, sets: 4, reps: '6-8', rest_seconds: 150, reminder: 'Bisagra de cadera estricta y espalda neutra.' },
        { exercise_list_id: 105580, sets: 3, reps: '8-10', rest_seconds: 120, reminder: 'Empuja con todo el pie apoyado.' },
        { exercise_list_id: 105497, sets: 3, reps: '8-10', rest_seconds: 120, reminder: 'Aprieta arriba 1 s manteniendo barbilla recogida.' },
        { exercise_list_id: 105521, sets: 3, reps: '10-12', rest_seconds: 75, reminder: 'Recorrido completo sin rebotes.' },
        { exercise_list_id: 105513, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Pausa 1 s abajo en estiramiento.' },
      ],
    },
    {
      name: 'Día 3: Full Body Hipertrofia',
      description: 'Volumen moderado de cuerpo completo para estimular músculo sin fatiga excesiva.',
      exercises: [
        { exercise_list_id: 105603, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Bajada lenta de 2 s y empuje limpio.' },
        { exercise_list_id: 105512, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Mantén el pecho erguido todo el rato.' },
        { exercise_list_id: 105525, sets: 3, reps: '12-15', rest_seconds: 75, reminder: 'Controla el retorno sin soltar el peso.' },
        { exercise_list_id: 105508, sets: 3, reps: '12-15', rest_seconds: 75, reminder: 'Sube fluido y baja despacio.' },
        { exercise_list_id: 105570, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Hombros lejos de las orejas.' },
        { exercise_list_id: 105575, sets: 3, reps: '10-12', rest_seconds: 60, reminder: 'Tensión continua en la polea.' },
      ],
    },
  ],

  maintain: [
    {
      name: 'Día 1: Full Body A',
      description: 'Entrenamiento equilibrado de fuerza y salud general.',
      exercises: [
        { exercise_list_id: 105498, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Deja 2 repeticiones en recámara y cuida la técnica.' },
        { exercise_list_id: 105578, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Baja despacio y empuja sin golpear.' },
        { exercise_list_id: 105509, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Junta escápulas al final del movimiento.' },
        { exercise_list_id: 105539, sets: 3, reps: '12', rest_seconds: 60, reminder: 'Pausa breve arriba activando el glúteo.' },
        { exercise_list_id: 105595, sets: 2, reps: '12-15', rest_seconds: 60, reminder: 'Movimiento controlado sin balancear el cuerpo.' },
        { exercise_list_id: 105549, sets: 3, reps: '30-45 s', rest_seconds: 45, reminder: 'Mantén espalda neutra y respiración fluida.' },
      ],
    },
    {
      name: 'Día 2: Core, Postura y Salud',
      description: 'Fortalecimiento lumbar, escapular, cadera y abdomen para sentirte mejor cada día.',
      exercises: [
        { exercise_list_id: 105570, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Excelente para mejorar la postura de hombros.' },
        { exercise_list_id: 105519, sets: 3, reps: '12', rest_seconds: 60, reminder: 'Sube hasta alinear el cuerpo, sin hiperextender.' },
        { exercise_list_id: 105539, sets: 3, reps: '12-15', rest_seconds: 60, reminder: 'Controla la bajada y aprieta glúteo arriba.' },
        { exercise_list_id: 105549, sets: 3, reps: '30-45 s', rest_seconds: 45, reminder: 'Abdomen firme y caderas a la altura de hombros.' },
        { exercise_list_id: 105545, sets: 2, reps: '30 s/lado', rest_seconds: 45, reminder: 'Mantén el cuello relajado y línea recta.' },
        { exercise_list_id: 105544, sets: 3, reps: '15', rest_seconds: 45, reminder: 'Contracción abdominal suave, sin forzar el cuello.' },
      ],
    },
    {
      name: 'Día 3: Full Body B',
      description: 'Patrones complementarios para trabajar todo el cuerpo de forma variada.',
      exercises: [
        { exercise_list_id: 105586, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Espalda recta y sensación de estiramiento en isquios.' },
        { exercise_list_id: 105505, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Empuja hacia arriba con el abdomen activado.' },
        { exercise_list_id: 105517, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Tira hacia la parte superior del pecho.' },
        { exercise_list_id: 105580, sets: 3, reps: '10-12', rest_seconds: 90, reminder: 'Controla la flexión sin levantar la zona lumbar.' },
        { exercise_list_id: 105588, sets: 2, reps: '12', rest_seconds: 60, reminder: 'Sube y baja controlado.' },
        { exercise_list_id: 105494, sets: 2, reps: '12', rest_seconds: 60, reminder: 'Codos estables junto al torso.' },
      ],
    },
  ],
};

export const NEW_STARTER_NAMES = new Set(
  Object.values(STARTER_PLANS)
    .flat()
    .map((r) => r.name.trim().toLowerCase())
);

export const ALL_STARTER_NAMES = new Set([
  ...LEGACY_STARTER_NAMES,
  ...NEW_STARTER_NAMES,
]);

export const normalizeStarterGoal = (rawGoal) => {
  const g = String(rawGoal || '').trim().toLowerCase();
  if (g === 'lose' || g === 'gain' || g === 'recomp' || g === 'maintain') return g;
  return 'maintain';
};

export const getStarterPlan = (rawGoal) => {
  const goal = normalizeStarterGoal(rawGoal);
  return { goal, routines: STARTER_PLANS[goal] || STARTER_PLANS.maintain };
};

export const inferStarterGoalFromRoutineNames = (names = [], fallbackGoal = 'maintain') => {
  const normalized = new Set(names.map((n) => String(n || '').trim().toLowerCase()));
  if (
    normalized.has('día 1: circuito metabólico a') ||
    normalized.has('día 2: circuito metabólico b') ||
    normalized.has('día 3: full body burn')
  ) {
    return 'lose';
  }
  if (
    normalized.has('día 1: empuje (push)') ||
    normalized.has('día 2: tracción (pull)') ||
    normalized.has('día 3: pierna (legs)')
  ) {
    return 'gain';
  }
  if (
    normalized.has('día 1: torso pesado') ||
    normalized.has('día 2: pierna pesada') ||
    normalized.has('día 3: full body hipertrofia')
  ) {
    return 'recomp';
  }
  if (
    normalized.has('día 1: full body a') ||
    normalized.has('día 2: movilidad y core') ||
    normalized.has('día 3: full body b')
  ) {
    return 'maintain';
  }
  return normalizeStarterGoal(fallbackGoal);
};
