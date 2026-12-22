/* frontend/src/utils/trainerLogic.js */

export const analyzeRoutine = (exercises = [], answers = {}) => {
  if (!exercises || !Array.isArray(exercises) || exercises.length === 0) return null;

  const stats = {
    push: 0, pull: 0, legs: 0, core: 0, totalSets: 0, muscles: {}
  };

  // 1. Recopilar Datos
  exercises.forEach(ex => {
    // Calculamos series
    let sets = (ex.sets && Array.isArray(ex.sets)) ? (ex.sets.length || 3) : (typeof ex.sets === 'number' ? ex.sets : 3);
    stats.totalSets += sets;
    
    // Un ejercicio puede indicar varios músculos separados por coma.
    let muscles = Array.isArray(ex.muscle_group)
      ? ex.muscle_group
      : String(ex.muscle_group || ex.target || '').split(',');
    muscles = [...new Set(muscles.map(muscle => String(muscle).trim().toLowerCase()).filter(Boolean))];
    const inferredPrimary = ex.name ? inferMuscleFromName(ex.name) : 'unknown';
    const cleanMuscles = muscles.filter(m => !['other', 'otro', 'unknown', 'varios', 'sin clasificar'].includes(m));
    if (cleanMuscles.length > 0) {
      muscles = cleanMuscles;
    } else if (inferredPrimary !== 'unknown' && inferredPrimary !== 'other') {
      muscles = [inferredPrimary];
    } else {
      muscles = ['unknown'];
    }

    // Damos prioridad al músculo principal del ejercicio y un peso menor a los secundarios/sinergistas
    const primaryMuscle = (inferredPrimary !== 'unknown' && inferredPrimary !== 'other')
      ? inferredPrimary
      : muscles[0];
    const secondaryMuscles = muscles.filter(m => m !== primaryMuscle);

    if (secondaryMuscles.length === 0) {
      stats.muscles[primaryMuscle] = (stats.muscles[primaryMuscle] || 0) + sets;
    } else {
      const primaryShare = sets * 0.75;
      const secondaryShare = (sets * 0.25) / secondaryMuscles.length;
      stats.muscles[primaryMuscle] = (stats.muscles[primaryMuscle] || 0) + primaryShare;
      secondaryMuscles.forEach(muscle => {
        stats.muscles[muscle] = (stats.muscles[muscle] || 0) + secondaryShare;
      });
    }

    const primaryGroup = getGroupFromMuscle(primaryMuscle);
    if (primaryGroup) {
      stats[primaryGroup] = (stats[primaryGroup] || 0) + sets;
    } else {
      const groups = [...new Set(muscles.map(getGroupFromMuscle).filter(Boolean))];
      if (groups.length) {
        const setsPerGroup = sets / groups.length;
        groups.forEach(group => {
          stats[group] = (stats[group] || 0) + setsPerGroup;
        });
      }
    }
  });

  const suggestions = [];
  const questions = [];

  if (stats.totalSets > 0) {
    const pushRatio = stats.push / stats.totalSets;
    const pullRatio = stats.pull / stats.totalSets;
    const legsRatio = stats.legs / stats.totalSets;
    
    // Ratios específicos para Brazos
    const bicepsSets = stats.muscles['biceps'] || 0;
    const tricepsSets = stats.muscles['triceps'] || 0;
    const armRatio = (bicepsSets + tricepsSets) / stats.totalSets;

    // --- 2. DETECCIÓN DEL TIPO DE SESIÓN ---
    
    let sessionType = 'fullbody'; 

    // Orden de prioridad: Si es casi todo brazos, es "Día de Brazos" antes que Push/Pull
    if (armRatio > 0.65) sessionType = 'arms';
    else if (pushRatio > 0.7) sessionType = 'push';
    else if (pullRatio > 0.7) sessionType = 'pull';
    else if (legsRatio > 0.7) sessionType = 'legs';
    else if ((stats.push + stats.pull) / stats.totalSets > 0.85) sessionType = 'upper';

    // --- INTERACTIVIDAD Y SUGERENCIAS ---

    // CASO: Día de Brazos
    if (sessionType === 'arms') {
        suggestions.push({
            type: 'info',
            title: 'Día de Brazos',
            text: `¡Día de bombeo! Tienes ${bicepsSets} series de bíceps y ${tricepsSets} de tríceps. Es una sesión de especialización excelente.`
        });
        
        // Sugerencia extra si hay desequilibrio interno en el brazo
        if (bicepsSets > tricepsSets * 2) {
             suggestions.push({ type: 'tip', title: 'Equilibrio de Brazo', text: 'El tríceps da el volumen al brazo. Considera añadir algo más de trabajo para él.' });
        }
    }
    
    // CASO: Día de Empuje (Push)
    else if (sessionType === 'push') {
        let isPushFocus = answers.isPushFocus;
        if (isPushFocus === undefined) {
             // Si el sistema lo detectó claro (>70%), lo asumimos. Si es dudoso, preguntamos.
             isPushFocus = true; 
        }
        suggestions.push({ type: 'info', title: 'Enfoque: Empuje', text: 'Sesión de Pecho/Hombro/Tríceps. Recuerda compensar con tracción en la semana.' });
    }

    // CASO: Día de Tracción (Pull)
    else if (sessionType === 'pull') {
         suggestions.push({ type: 'info', title: 'Enfoque: Tracción', text: 'Sesión de Espalda/Bíceps. Ideal para la postura y la "V".' });
         
         // Si es día de tracción pero NO hay espalda (solo bíceps), avisamos
         const hasBack = stats.muscles['back'] || stats.muscles['espalda'] || stats.muscles['dorsal'] || stats.muscles['lats'];
         if (!hasBack && stats.totalSets > 4) {
             suggestions.push({ type: 'tip', title: '¿Solo Bíceps?', text: 'Es un día de tracción, pero no vemos trabajo de espalda. Si es intencionado, ¡adelante!' });
         }
    }

    // CASO: Pierna (Legs)
    else if (sessionType === 'legs') {
        suggestions.push({ type: 'info', title: 'Leg Day', text: 'El día más duro. ¡Asegúrate de descansar bien después!' });
    }

    // CASO: Full Body o Torso General (Upper)
    else {
        // Pregunta sobre Pierna si falta
        let isUpperDay = answers.isUpperDay;
        if (isUpperDay === undefined && stats.legs === 0 && stats.totalSets > 4) {
             questions.push({
                id: 'isUpperDay',
                text: 'No hay ejercicios de pierna. ¿Es una rutina solo de Torso?',
                options: [ { label: 'Sí, solo Torso', value: true }, { label: 'No, es Full Body', value: false } ]
            });
        } else if (isUpperDay === undefined && stats.legs > 0) {
            isUpperDay = false; // Tiene pierna, así que asumimos Full Body
        }

        const pendingIds = questions.map(q => q.id);

        // Lógica Torso vs Full Body
        if (isUpperDay) {
             suggestions.push({ type: 'info', title: 'Sesión de Torso', text: 'Buen trabajo general de tren superior.' });
             // Chequeo de equilibrio Empuje/Tracción en rutina de torso
             if (stats.push > stats.pull * 1.5) {
                 suggestions.push({ type: 'warning', title: 'Desequilibrio', text: 'Mucho más empuje que tracción. Cuida tus hombros añadiendo remos.' });
             }
        } else if (isUpperDay === false && !pendingIds.includes('isUpperDay')) {
             // Full Body
             const upperBody = stats.push + stats.pull;
             if (stats.legs < upperBody * 0.35) {
                suggestions.push({ type: 'warning', title: 'Falta Pierna', text: 'Para ser Full Body, el volumen de pierna se queda corto.' });
             }
        }
    }

    // Alerta de Volumen Alto General
    if (stats.totalSets > 28) {
      suggestions.push({ type: 'warning', title: 'Volumen Alto', text: `Detectamos ${stats.totalSets} series. Si la calidad baja, divide la sesión.` });
    }
  }

  return { stats, suggestions, questions };
};

export const checkStagnation = (history = []) => {
  if (!history || history.length < 3) return null;
  
  // Asumimos que index 0 es el más reciente (ordenado por fecha desc)
  // Tomamos hasta 4 sesiones para poder evaluar tendencias prolongadas
  const recent = history.slice(0, 4); 
  
  const weights = recent.map(session => {
    if (!session.sets || !Array.isArray(session.sets)) return 0;
    // Obtenemos el peso máximo levantado en esa sesión
    return Math.max(...session.sets.map(s => parseFloat(s.weight || 0)), 0);
  });
  
  // Si en las últimas 3 no hay pesos registrados (ej. ejercicios de peso corporal o errores), saltamos
  if (weights.slice(0, 3).some(w => w === 0)) return null;

  const w0 = weights[0]; // Sesión más reciente
  const w1 = weights[1]; // Sesión anterior
  const w2 = weights[2]; // Hace 2 sesiones
  const w3 = weights.length > 3 ? weights[3] : null;

  // 1. Detección de REGRESIÓN (Bajada de rendimiento notable)
  if (w0 < w1 && w1 <= w2) {
    return {
      isStalled: true,
      type: 'regression',
      title: '📉 Rendimiento en Bajada',
      text: 'Has levantado menos peso que en tus sesiones anteriores. Es normal tener días malos, pero vigílalo.',
      actions: [
        'Revisa tu descanso y alimentación (¿Estás durmiendo mal o en déficit calórico muy agresivo?).',
        'Podrías estar acumulando fatiga del sistema nervioso. Valora tomarte una semana de descarga.',
        'Si sientes molestias articulares, cambia temporalmente a una variante con mancuernas o poleas.'
      ]
    };
  }

  // 2. Detección de ESTANCAMIENTO SEVERO (4 sesiones exactas con la misma carga)
  if (w3 !== null && w0 === w1 && w1 === w2 && w2 === w3) {
    return {
      isStalled: true,
      type: 'stagnation_severe',
      title: '🧱 Estancamiento Prolongado',
      text: 'Llevas 4 sesiones seguidas tirando exactamente con el mismo peso máximo.',
      actions: [
        'Cambia el rango de repeticiones (ej. si haces 10-12, baja a 5-8 metiendo más peso).',
        'Aplica técnicas de intensidad como Rest-Pause o Drop sets en tu última serie.',
        'Sustituye este ejercicio por una variante biomecánicamente similar durante 4 semanas.'
      ]
    };
  }

  // 3. Detección de ESTANCAMIENTO NORMAL (3 sesiones sin poder subir de peso)
  if (w0 <= w1 && w1 <= w2 && w0 === w2) {
    return {
      isStalled: true,
      type: 'stagnation',
      title: '⚠️ Estancamiento de Rendimiento',
      text: 'Llevas 3 sesiones sin lograr superar tus marcas.',
      actions: [
        'Intenta hacer saltos pequeños de carga (a partir de 1.25 kg) en lugar de hacer saltos grandes de peso.',
        'Céntrate en progresar sumando repeticiones con este peso antes de intentar volver a subir la carga.',
        'Aumenta el tiempo de descanso entre tus series efectivas a 2-3 minutos.'
      ]
    };
  }

  return null;
};

const inferMuscleFromName = (name) => {
  if (!name) return 'unknown';
  const n = name.toLowerCase();
  if (n.includes('femoral') || n.includes('isquio') || n.includes('peso muerto rumano') || n.includes('nórdico') || n.includes('nordico')) return 'hamstrings';
  if (n.includes('abductor') || n.includes('glúte') || n.includes('glute') || n.includes('hip thrust') || n.includes('patada de glúteo') || n.includes('puente de glúteo')) return 'glutes';
  if (n.includes('aductor') || n.includes('sentadilla') || n.includes('squat') || n.includes('prensa') || n.includes('hacka') || n.includes('lunge') || n.includes('zancada') || n.includes('extensión de cuádriceps') || n.includes('extension de cuadriceps')) return 'quads';
  if (n.includes('gemelo') || n.includes('pantorrilla') || n.includes('calf')) return 'calves';
  if (n.includes('abdominal') || n.includes('abdomen') || n.includes('abs') || n.includes('crunch') || n.includes('plancha') || n.includes('sit up') || n.includes('escalador') || n.includes('hiperextension') || n.includes('hiperextensión')) return 'core';
  if (n.includes('press francés') || n.includes('press frances') || n.includes('tríceps') || n.includes('triceps') || n.includes('skull') || n.includes('copa') || n.includes('kickback') || n.includes('fondos') || n.includes('dippings')) return 'triceps';
  if (n.includes('biceps') || n.includes('bíceps') || n.includes('curl')) return 'biceps';
  if (n.includes('militar') || n.includes('hombro') || n.includes('shoulder') || n.includes('lateral') || n.includes('pájaro') || n.includes('pajaro') || n.includes('facepull') || n.includes('face pull') || n.includes('front')) return 'shoulders';
  if (n.includes('pecho') || n.includes('chest') || n.includes('press') || n.includes('aperturas') || n.includes('fly') || n.includes('pec') || n.includes('flexiones')) return 'chest';
  if (n.includes('espalda') || n.includes('back') || n.includes('remo') || n.includes('jalón') || n.includes('jalon') || n.includes('dominada') || n.includes('pull') || n.includes('row')) return 'back';
  if (n.includes('pierna') || n.includes('leg')) return 'legs';
  return 'other';
};

const getGroupFromMuscle = (muscle) => {
  if (!muscle || typeof muscle !== 'string') return null;
  const m = muscle.toLowerCase();
  if (['chest', 'pecho', 'pectoral', 'shoulders', 'hombros', 'deltoides', 'triceps', 'tríceps', 'push'].some(x => m.includes(x))) return 'push';
  if (['back', 'espalda', 'dorsal', 'lats', 'traps', 'trapecio', 'biceps', 'bíceps', 'pull', 'forearm', 'antebrazo'].some(x => m.includes(x))) return 'pull';
  if (['legs', 'pierna', 'quads', 'cuádriceps', 'cuadriceps', 'hamstrings', 'femoral', 'isquios', 'glutes', 'glúteo', 'gluteo', 'abductor', 'aductor', 'calves', 'gemelos', 'pantorrilla'].some(x => m.includes(x))) return 'legs';
  if (['abs', 'abdomen', 'abdominal', 'core', 'lumbar'].some(x => m.includes(x))) return 'core';
  return null;
};
