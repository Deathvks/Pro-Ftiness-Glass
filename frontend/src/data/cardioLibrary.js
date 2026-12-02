/* frontend/src/data/cardioLibrary.js */
import {
    FaPersonWalking, FaPersonRunning, FaPersonBiking, FaBicycle, FaPersonSwimming,
    FaPersonHiking, FaFireFlameCurved, FaBox, FaMusic, FaYinYang,
    FaArrowUp, FaBolt, FaDumbbell, FaHeartPulse, FaArrowsLeftRight,
    FaSpa, FaWind, FaChildReaching
} from 'react-icons/fa6';

export const STATISTICAL_POPULARITY_ORDER = [
    'running',
    'walking',
    'cycling',
    'jogging',
    'spinning',
    'yoga',
    'swimming',
    'hiit',
    'hiking',
    'elliptical',
    'pilates',
    'stairs',
    'jump_rope',
    'rowing',
    'boxing',
    'dance',
    'mobility',
    'breathwork',
    'burpees',
    'jumping_jacks',
    'mountain_climbers',
];

export const POPULAR_SECTION_LIMIT = 8;

export const CARDIO_ACTIVITIES = [
    {
        id: 'walking',
        name: 'Caminata Rápida',
        intensity: 'Baja',
        mets: 3.5,
        icon: FaPersonWalking,
        image: '/cardio/walking.jpg',
        description: 'Ideal para principiantes y recuperación activa.',
        color: 'text-green-500',
        bg: 'bg-green-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'jogging',
        name: 'Trotar (Jogging)',
        intensity: 'Media',
        mets: 7,
        icon: FaPersonRunning,
        image: '/cardio/jogging.jpg',
        description: 'Ritmo suave para ganar resistencia.',
        color: 'text-blue-500',
        bg: 'bg-blue-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'running',
        name: 'Correr (Running)',
        intensity: 'Alta',
        mets: 9.8,
        icon: FaPersonRunning,
        image: '/cardio/running.jpg',
        description: 'Alta intensidad para quemar calorías.',
        color: 'text-orange-500',
        bg: 'bg-orange-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'cycling',
        name: 'Ciclismo (Exterior)',
        intensity: 'Media',
        mets: 7.5,
        icon: FaBicycle,
        image: '/cardio/cycling.jpg',
        description: 'Cardio clásico de bajo impacto articular.',
        color: 'text-cyan-500',
        bg: 'bg-cyan-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'spinning',
        name: 'Ciclismo Estático',
        intensity: 'Alta',
        mets: 8.5,
        icon: FaBicycle,
        image: '/cardio/spinning.jpg',
        description: 'Clases de spinning o bici estática.',
        color: 'text-teal-500',
        bg: 'bg-teal-500/10',
        hasGPS: false
    },
    {
        id: 'elliptical',
        name: 'Elíptica',
        intensity: 'Media',
        mets: 5,
        icon: FaPersonBiking,
        image: '/cardio/elliptical.jpg',
        description: 'Movimiento completo sin impacto.',
        color: 'text-purple-500',
        bg: 'bg-purple-500/10',
        hasGPS: false
    },
    {
        id: 'rowing',
        name: 'Máquina de Remo',
        intensity: 'Muy Alta',
        mets: 12,
        icon: FaArrowsLeftRight,
        image: '/cardio/rowing.jpg',
        description: 'Trabaja espalda, brazos y piernas.',
        color: 'text-indigo-500',
        bg: 'bg-indigo-500/10',
        hasGPS: false
    },
    {
        id: 'jump_rope',
        name: 'Saltar la Cuerda',
        intensity: 'Alta',
        mets: 11,
        icon: FaArrowUp,
        image: '/cardio/jump_rope.jpg',
        description: 'Excelente para coordinación y agilidad.',
        color: 'text-pink-500',
        bg: 'bg-pink-500/10',
        hasGPS: false
    },
    {
        id: 'swimming',
        name: 'Natación',
        intensity: 'Alta',
        mets: 8,
        icon: FaPersonSwimming,
        image: '/cardio/swimming.jpg',
        description: 'Ejercicio total de bajo impacto.',
        color: 'text-blue-400',
        bg: 'bg-blue-400/10',
        hasGPS: false
    },
    {
        id: 'stairs',
        name: 'Subir Escaleras',
        intensity: 'Alta',
        mets: 9,
        icon: FaPersonHiking,
        image: '/cardio/stairs.jpg',
        description: 'Potencia de piernas y glúteos.',
        color: 'text-yellow-500',
        bg: 'bg-yellow-500/10',
        hasGPS: false
    },
    {
        id: 'hiking',
        name: 'Senderismo',
        intensity: 'Media',
        mets: 6,
        icon: FaPersonHiking,
        image: '/cardio/hiking.jpg',
        description: 'Caminata en naturaleza con desnivel.',
        color: 'text-emerald-500',
        bg: 'bg-emerald-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'hiit',
        name: 'HIIT',
        intensity: 'Máxima',
        mets: 11,
        icon: FaFireFlameCurved,
        image: '/cardio/hiit.jpg',
        description: 'Intervalos de alta intensidad.',
        color: 'text-red-500',
        bg: 'bg-red-500/10',
        hasGPS: false
    },
    {
        id: 'boxing',
        name: 'Boxeo / Kickboxing',
        intensity: 'Alta',
        mets: 10,
        icon: FaBox,
        image: '/cardio/boxing.jpg',
        description: 'Descarga adrenalina y tonifica.',
        color: 'text-red-600',
        bg: 'bg-red-600/10',
        hasGPS: false
    },
    {
        id: 'dance',
        name: 'Baile / Zumba',
        intensity: 'Media',
        mets: 6.5,
        icon: FaMusic,
        image: '/cardio/dance.jpg',
        description: 'Quema calorías divirtiéndote.',
        color: 'text-fuchsia-500',
        bg: 'bg-fuchsia-500/10',
        hasGPS: false
    },
    {
        id: 'yoga',
        name: 'Yoga (Vinyasa)',
        intensity: 'Baja',
        mets: 3,
        icon: FaYinYang,
        image: '/cardio/yoga.jpg',
        description: 'Flexibilidad y fuerza isométrica.',
        color: 'text-violet-500',
        bg: 'bg-violet-500/10',
        hasGPS: false
    },
    {
        id: 'burpees',
        name: 'Burpees',
        intensity: 'Máxima',
        mets: 11,
        icon: FaBolt,
        image: '/cardio/burpees.jpg',
        description: 'El ejercicio metabólico definitivo.',
        color: 'text-yellow-600',
        bg: 'bg-yellow-600/10',
        hasGPS: false
    },
    {
        id: 'jumping_jacks',
        name: 'Jumping Jacks',
        intensity: 'Media',
        mets: 8,
        icon: FaHeartPulse,
        image: '/cardio/jumping_jacks.jpg',
        description: 'Clásico para elevar pulsaciones.',
        color: 'text-lime-500',
        bg: 'bg-lime-500/10',
        hasGPS: false
    },
    {
        id: 'mountain_climbers',
        name: 'Escaladores',
        intensity: 'Alta',
        mets: 9,
        icon: FaDumbbell,
        image: '/cardio/mountain_climbers.jpg',
        description: 'Core y cardio en el suelo.',
        color: 'text-stone-400',
        bg: 'bg-stone-400/10',
        hasGPS: false
    },
    {
        id: 'pilates',
        name: 'Pilates',
        intensity: 'Baja',
        mets: 3.8,
        icon: FaSpa,
        image: '/cardio/pilates.jpg',
        description: 'Control corporal, core y estabilidad postural.',
        color: 'text-rose-400',
        bg: 'bg-rose-400/10',
        hasGPS: false
    },
    {
        id: 'mobility',
        name: 'Movilidad y Estiramientos',
        intensity: 'Baja',
        mets: 2.5,
        icon: FaChildReaching,
        image: '/cardio/mobility.jpg',
        description: 'Rango articular, soltura y descarga muscular.',
        color: 'text-teal-400',
        bg: 'bg-teal-400/10',
        hasGPS: false
    },
    {
        id: 'breathwork',
        name: 'Respiración Consciente',
        intensity: 'Baja',
        mets: 1.5,
        icon: FaWind,
        image: '/cardio/breathwork.jpg',
        description: 'Calma mental, recuperación y control del estrés.',
        color: 'text-sky-400',
        bg: 'bg-sky-400/10',
        hasGPS: false
    }
];

export function matchCardioActivityIdByName(name) {
    const normalized = String(name || '').toLowerCase().trim();
    if (!normalized) return null;
    for (const act of CARDIO_ACTIVITIES) {
        if (normalized === act.name.toLowerCase()) return act.id;
    }
    if (normalized.includes('correr') || normalized.includes('running')) return 'running';
    if (normalized.includes('trotar') || normalized.includes('jogging')) return 'jogging';
    if (normalized.includes('caminar') || normalized.includes('caminata')) return 'walking';
    if (normalized.includes('estático') || normalized.includes('spinning')) return 'spinning';
    if (normalized.includes('ciclismo') || normalized.includes('bici')) return 'cycling';
    if (normalized.includes('natación') || normalized.includes('nadar')) return 'swimming';
    if (normalized.includes('pilates')) return 'pilates';
    if (normalized.includes('yoga')) return 'yoga';
    if (normalized.includes('movilidad') || normalized.includes('estiramiento')) return 'mobility';
    if (normalized.includes('respiración') || normalized.includes('medit')) return 'breathwork';
    if (normalized.includes('senderismo') || normalized.includes('hiking')) return 'hiking';
    if (normalized.includes('elíptica')) return 'elliptical';
    if (normalized.includes('remo')) return 'rowing';
    if (normalized.includes('cuerda') || normalized.includes('comba')) return 'jump_rope';
    if (normalized.includes('escaleras')) return 'stairs';
    if (normalized.includes('hiit')) return 'hiit';
    if (normalized.includes('boxeo') || normalized.includes('kick')) return 'boxing';
    if (normalized.includes('baile') || normalized.includes('zumba')) return 'dance';
    if (normalized.includes('burpee')) return 'burpees';
    if (normalized.includes('jumping')) return 'jumping_jacks';
    if (normalized.includes('escaladores')) return 'mountain_climbers';
    return null;
}

export function sortAndSplitCardioActivities(activities, appStats = null, workoutLog = []) {
    const personalCounts = {};
    if (Array.isArray(workoutLog)) {
        for (const w of workoutLog) {
            const notes = String(w?.notes || '');
            const hasDetails = Array.isArray(w?.WorkoutLogDetails) && w.WorkoutLogDetails.length > 0;
            if (hasDetails && !notes.includes('GPS_DATA::') && !notes.includes('Cardio Rápido')) continue;
            const actId = matchCardioActivityIdByName(w?.routine_name);
            if (actId) {
                personalCounts[actId] = (personalCounts[actId] || 0) + 1;
            }
        }
    }

    const globalCounts = appStats?.counts || {};
    const totalCommunitySessions = Number(appStats?.totalSessions || 0);
    const totalPersonalSessions = Object.values(personalCounts).reduce((a, b) => a + b, 0);

    const scored = [...activities].sort((a, b) => {
        const rankA = STATISTICAL_POPULARITY_ORDER.indexOf(a.id);
        const rankB = STATISTICAL_POPULARITY_ORDER.indexOf(b.id);
        const priorA = Math.max(0.5, (22 - (rankA === -1 ? 21 : rankA)) * 0.5);
        const priorB = Math.max(0.5, (22 - (rankB === -1 ? 21 : rankB)) * 0.5);
        const scoreA = (Number(globalCounts[a.id]) || 0) + (personalCounts[a.id] || 0) * 1.5 + priorA;
        const scoreB = (Number(globalCounts[b.id]) || 0) + (personalCounts[b.id] || 0) * 1.5 + priorB;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return priorB - priorA;
    });

    const badgeLabel =
        totalCommunitySessions >= 10
            ? 'Ordenado por uso real en la app'
            : totalCommunitySessions > 0 || totalPersonalSessions > 0
            ? 'Estadística y uso reciente'
            : 'Según estadística fitness';

    return {
        sorted: scored,
        popular: scored.slice(0, POPULAR_SECTION_LIMIT),
        others: scored.slice(POPULAR_SECTION_LIMIT),
        badgeLabel,
        totalCommunitySessions,
    };
}

export const CARDIO_PRO_PROFILES = {
    boxing: {
        kind: 'boxing',
        hobbyTip: 'Combos básicos a tu ritmo con pausas de 1 min cuando lo necesites.',
        proTip: 'Configura asaltos + descanso y guarda el foco técnico de combate.',
        hobbyFocuses: ['Saco libre · Hobby', 'Sombra técnica', 'Clase dirigida'],
        proFocuses: ['Saco pesado', 'Manoplas / Paos', 'Sparring', 'Sombra táctica', 'Mixto'],
        roundPresets: [
            { id: '4x2', label: '4 × 2 min', rounds: 4, roundMin: 2, restMin: 1 },
            { id: '6x3', label: '6 × 3 min', rounds: 6, roundMin: 3, restMin: 1 },
            { id: '8x3', label: '8 × 3 min', rounds: 8, roundMin: 3, restMin: 1 },
            { id: '12x3', label: '12 × 3 min', rounds: 12, roundMin: 3, restMin: 1 },
            { id: '5x5', label: '5 × 5 MMA', rounds: 5, roundMin: 5, restMin: 1 },
        ],
    },
    swimming: {
        kind: 'swimming',
        hobbyTip: 'Nada continuo sin mirar el reloj o alterna braza y crol.',
        proTip: 'Calcula tu ritmo /100m exacto y registra estilo y bloque de trabajo.',
        hobbyFocuses: ['Libre / Suave', 'Braza cómoda', 'Crol continuo', 'Espalda'],
        proFocuses: ['Crol', 'Braza', 'Espalda', 'Mariposa', 'Estilos (IM)'],
        proBlocks: ['Continuo', 'Series velocidad', 'Técnica / Pull'],
    },
    running: {
        kind: 'distance',
        hobbyTip: 'Ritmo cómodo donde puedas mantener una frase hablando (Zona 2).',
        proTip: 'Anota zona de entreno, desnivel positivo y revisa tu ritmo medio/km.',
        hobbyFocuses: ['Rodaje cómodo', 'CaCo (Caminar+Correr)', 'Recuperación'],
        proFocuses: ['Rodaje Z2', 'Tempo / Umbral', 'Series / Fartlek', 'Tirada larga', 'Cuestas'],
    },
    cycling: {
        kind: 'cycling',
        hobbyTip: 'Cadencia ágil sin forzar rodillas; prioriza constancia sobre velocidad.',
        proTip: 'Registra potencia media (W), desnivel positivo o cadencia objetivo.',
        hobbyFocuses: ['Paseo / Llano', 'Ruta recreativa', 'Clase dirigida'],
        proFocuses: ['Fondo Z2', 'Puerto / Desnivel', 'Umbral FTP', 'Intervalos HIIT'],
    },
    rowing: {
        kind: 'rowing',
        hobbyTip: 'Empuja primero con piernas antes de tirar con espalda y brazos.',
        proTip: 'Controla tu parcial /500m automático y ritmo de paladas por minuto.',
        hobbyFocuses: ['Remo continuo', 'Técnica suave'],
        proFocuses: ['Test 2K / Serie', 'Fondo aeróbico', 'Potencia / Sprints'],
    },
    hiit: {
        kind: 'intervals',
        hobbyTip: 'Alterna esfuerzo y descanso a tu ritmo sin llegar al fallo en las primeras rondas.',
        proTip: 'Elige tu protocolo de intervalos y registra las rondas completadas.',
        hobbyFocuses: ['Circuito a tu aire', 'Tabata suave', 'Full Body'],
        proFocuses: ['Tabata 20s/10s', '30s ON / 30s OFF', '45s ON / 15s OFF', 'EMOM 1 min'],
    },
    mind: {
        kind: 'mind',
        hobbyTip: 'Respira profundo y busca sensaciones agradables sin forzar rangos.',
        proTip: 'Especifica la orientación principal de la sesión y su exigencia.',
        hobbyFocuses: ['Relajación y calma', 'Espalda y cadera', 'Post-entreno'],
        proFocuses: ['Flow dinámico', 'Core profundo', 'Movilidad activa', 'Restaurativo'],
    },
};

export function getCardioActivityProfile(activityId) {
    if (activityId === 'boxing') return CARDIO_PRO_PROFILES.boxing;
    if (activityId === 'swimming') return CARDIO_PRO_PROFILES.swimming;
    if (['running', 'jogging', 'walking', 'hiking'].includes(activityId)) return CARDIO_PRO_PROFILES.running;
    if (['cycling', 'spinning', 'elliptical', 'stairs'].includes(activityId)) return CARDIO_PRO_PROFILES.cycling;
    if (activityId === 'rowing') return CARDIO_PRO_PROFILES.rowing;
    if (['hiit', 'jump_rope', 'burpees', 'jumping_jacks', 'mountain_climbers', 'dance'].includes(activityId)) {
        return CARDIO_PRO_PROFILES.hiit;
    }
    if (['yoga', 'pilates', 'mobility', 'breathwork'].includes(activityId)) return CARDIO_PRO_PROFILES.mind;
    return CARDIO_PRO_PROFILES.hiit;
}
