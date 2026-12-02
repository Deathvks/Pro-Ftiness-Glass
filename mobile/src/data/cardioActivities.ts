import { ArrowUp, Bike, Box, Dumbbell, Flame, Footprints, Heart, HeartPulse, Mountain, MoveHorizontal, Music, PersonStanding, Waves, Wind, Zap, type LucideIcon } from 'lucide-react-native';
import type { ImageSource } from 'expo-image';

export const CARDIO_INTENSITIES = ['Baja', 'Media', 'Alta', 'Muy Alta', 'Máxima'] as const;
export type CardioIntensity = typeof CARDIO_INTENSITIES[number];

export interface CardioActivity {
  id: string;
  name: string;
  intensity: CardioIntensity;
  mets: number;
  icon: LucideIcon;
  image: ImageSource | number;
  description: string;
  color: string;
  hasGPS: boolean;
}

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
] as const;

export const POPULAR_SECTION_LIMIT = 8;

export const CARDIO_ACTIVITIES: CardioActivity[] = [
  {
    id: 'walking',
    name: 'Caminata Rápida',
    intensity: 'Baja',
    mets: 3.5,
    icon: Footprints,
    image: require('@/assets/cardio/walking.jpg'),
    description: 'Ideal para principiantes y recuperación activa.',
    color: '#22c55e',
    hasGPS: true,
  },
  {
    id: 'jogging',
    name: 'Trotar (Jogging)',
    intensity: 'Media',
    mets: 7,
    icon: Footprints,
    image: require('@/assets/cardio/jogging.jpg'),
    description: 'Ritmo suave para ganar resistencia.',
    color: '#3b82f6',
    hasGPS: true,
  },
  {
    id: 'running',
    name: 'Correr (Running)',
    intensity: 'Alta',
    mets: 9.8,
    icon: Footprints,
    image: require('@/assets/cardio/running.jpg'),
    description: 'Alta intensidad para quemar calorías.',
    color: '#f97316',
    hasGPS: true,
  },
  {
    id: 'cycling',
    name: 'Ciclismo (Exterior)',
    intensity: 'Media',
    mets: 7.5,
    icon: Bike,
    image: require('@/assets/cardio/cycling.jpg'),
    description: 'Cardio clásico de bajo impacto articular.',
    color: '#06b6d4',
    hasGPS: true,
  },
  {
    id: 'spinning',
    name: 'Ciclismo Estático',
    intensity: 'Alta',
    mets: 8.5,
    icon: Bike,
    image: require('@/assets/cardio/spinning.jpg'),
    description: 'Clases de spinning o bici estática.',
    color: '#14b8a6',
    hasGPS: false,
  },
  {
    id: 'elliptical',
    name: 'Elíptica',
    intensity: 'Media',
    mets: 5,
    icon: Bike,
    image: require('@/assets/cardio/elliptical.jpg'),
    description: 'Movimiento completo sin impacto.',
    color: '#a855f7',
    hasGPS: false,
  },
  {
    id: 'rowing',
    name: 'Máquina de Remo',
    intensity: 'Muy Alta',
    mets: 12,
    icon: MoveHorizontal,
    image: require('@/assets/cardio/rowing.jpg'),
    description: 'Trabaja espalda, brazos y piernas.',
    color: '#6366f1',
    hasGPS: false,
  },
  {
    id: 'jump_rope',
    name: 'Saltar la Cuerda',
    intensity: 'Alta',
    mets: 11,
    icon: ArrowUp,
    image: require('@/assets/cardio/jump_rope.jpg'),
    description: 'Excelente para coordinación y agilidad.',
    color: '#ec4899',
    hasGPS: false,
  },
  {
    id: 'swimming',
    name: 'Natación',
    intensity: 'Alta',
    mets: 8,
    icon: Waves,
    image: require('@/assets/cardio/swimming.jpg'),
    description: 'Ejercicio total de bajo impacto.',
    color: '#60a5fa',
    hasGPS: false,
  },
  {
    id: 'stairs',
    name: 'Subir Escaleras',
    intensity: 'Alta',
    mets: 9,
    icon: Mountain,
    image: require('@/assets/cardio/stairs.jpg'),
    description: 'Potencia de piernas y glúteos.',
    color: '#eab308',
    hasGPS: false,
  },
  {
    id: 'hiking',
    name: 'Senderismo',
    intensity: 'Media',
    mets: 6,
    icon: Mountain,
    image: require('@/assets/cardio/hiking.jpg'),
    description: 'Caminata en naturaleza con desnivel.',
    color: '#10b981',
    hasGPS: true,
  },
  {
    id: 'hiit',
    name: 'HIIT',
    intensity: 'Máxima',
    mets: 11,
    icon: Flame,
    image: require('@/assets/cardio/hiit.jpg'),
    description: 'Intervalos de alta intensidad.',
    color: '#ef4444',
    hasGPS: false,
  },
  {
    id: 'boxing',
    name: 'Boxeo / Kickboxing',
    intensity: 'Alta',
    mets: 10,
    icon: Box,
    image: require('@/assets/cardio/boxing.jpg'),
    description: 'Descarga adrenalina y tonifica.',
    color: '#dc2626',
    hasGPS: false,
  },
  {
    id: 'dance',
    name: 'Baile / Zumba',
    intensity: 'Media',
    mets: 6.5,
    icon: Music,
    image: require('@/assets/cardio/dance.jpg'),
    description: 'Quema calorías divirtiéndote.',
    color: '#d946ef',
    hasGPS: false,
  },
  {
    id: 'yoga',
    name: 'Yoga (Vinyasa)',
    intensity: 'Baja',
    mets: 3,
    icon: PersonStanding,
    image: require('@/assets/cardio/yoga.jpg'),
    description: 'Flexibilidad y fuerza isométrica.',
    color: '#8b5cf6',
    hasGPS: false,
  },
  {
    id: 'burpees',
    name: 'Burpees',
    intensity: 'Máxima',
    mets: 11,
    icon: Zap,
    image: require('@/assets/cardio/burpees.jpg'),
    description: 'El ejercicio metabólico definitivo.',
    color: '#ca8a04',
    hasGPS: false,
  },
  {
    id: 'jumping_jacks',
    name: 'Jumping Jacks',
    intensity: 'Media',
    mets: 8,
    icon: HeartPulse,
    image: require('@/assets/cardio/jumping_jacks.jpg'),
    description: 'Clásico para elevar pulsaciones.',
    color: '#84cc16',
    hasGPS: false,
  },
  {
    id: 'mountain_climbers',
    name: 'Escaladores',
    intensity: 'Alta',
    mets: 9,
    icon: Dumbbell,
    image: require('@/assets/cardio/mountain_climbers.jpg'),
    description: 'Core y cardio en el suelo.',
    color: '#a8a29e',
    hasGPS: false,
  },
  {
    id: 'pilates',
    name: 'Pilates',
    intensity: 'Baja',
    mets: 3.8,
    icon: Heart,
    image: require('@/assets/cardio/pilates.jpg'),
    description: 'Control corporal, core y estabilidad postural.',
    color: '#fb7185',
    hasGPS: false,
  },
  {
    id: 'mobility',
    name: 'Movilidad y Estiramientos',
    intensity: 'Baja',
    mets: 2.5,
    icon: PersonStanding,
    image: require('@/assets/cardio/mobility.jpg'),
    description: 'Rango articular, soltura y descarga muscular.',
    color: '#2dd4bf',
    hasGPS: false,
  },
  {
    id: 'breathwork',
    name: 'Respiración Consciente',
    intensity: 'Baja',
    mets: 1.5,
    icon: Wind,
    image: require('@/assets/cardio/breathwork.jpg'),
    description: 'Calma mental, recuperación y control del estrés.',
    color: '#38bdf8',
    hasGPS: false,
  },
];

export interface CardioPopularityStats {
  counts?: Record<string, number>;
  totalSessions?: number;
  source?: string;
}

export function matchCardioActivityIdByName(name: unknown): string | null {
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

export function sortAndSplitCardioActivities(
  activities: CardioActivity[],
  appStats: CardioPopularityStats | null = null,
  workoutLog: any[] = []
) {
  const personalCounts: Record<string, number> = {};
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
    const rankA = (STATISTICAL_POPULARITY_ORDER as readonly string[]).indexOf(a.id);
    const rankB = (STATISTICAL_POPULARITY_ORDER as readonly string[]).indexOf(b.id);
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
