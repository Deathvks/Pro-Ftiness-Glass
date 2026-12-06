/* mobile/src/data/practicalGuides.ts */

export interface CaffeinePreset {
  id: string;
  label: string;
  shortLabel: string;
  mg: number;
  detail: string;
}

export interface CaffeinePhase {
  id: string;
  days: string;
  badge: string;
  targetMg: number;
  equivalent: string;
  tip: string;
  tone: 'amber' | 'sky' | 'emerald';
}

export interface PracticalGuideStep {
  title: string;
  detail: string;
}

export interface PracticalGuide {
  id: string;
  category: 'Suplementación' | 'Fuerza y Descanso';
  badge: string;
  title: string;
  summary: string;
  readTime: string;
  accent: 'amber' | 'cyan' | 'emerald' | 'purple';
  hasCalculator: boolean;
  articleSlug: string;
  secondaryArticleSlug?: string;
  steps: PracticalGuideStep[];
  keyRules: string[];
  inAppRoute?: string;
  inAppLabel?: string;
}

export const CAFFEINE_PRESETS: CaffeinePreset[] = [
  { id: 'coffee1', label: '1 café solo', shortLabel: '80 mg', mg: 80, detail: '1 espresso o taza estándar' },
  { id: 'coffee2', label: '2 cafés al día', shortLabel: '160 mg', mg: 160, detail: '2 espressos o filtro cargado' },
  { id: 'pre200', label: 'Pre-entreno estándar', shortLabel: '200 mg', mg: 200, detail: '1 scoop moderado' },
  { id: 'pre300', label: 'Pre-entreno fuerte', shortLabel: '300 mg', mg: 300, detail: '1–2 scoops altos' },
];

export function getCaffeineEquivalentHint(mg: number): string {
  if (mg <= 30) return 'Té verde suave o descafeinado';
  if (mg <= 65) return '½ taza de café solo o 1 té negro';
  if (mg <= 105) return '≈ 1 café espresso corto (~80 mg)';
  if (mg <= 175) return '≈ 1½–2 cafés solos';
  return `≈ ${Math.round((mg / 80) * 10) / 10} espressos / ½ scoop`;
}

export function calculateCaffeineDeloadPlan(rawMg: number): { baseMg: number; phases: CaffeinePhase[] } {
  const numeric = Number.isFinite(rawMg) ? rawMg : 200;
  const baseMg = Math.max(40, Math.min(600, Math.round(numeric)));
  const phase1Mg = Math.max(20, Math.round(baseMg * 0.5));
  const phase2Mg = Math.max(10, Math.round(baseMg * 0.25));

  return {
    baseMg,
    phases: [
      {
        id: 'days-1-3',
        days: 'Días 1–3',
        badge: '-50% dosis',
        targetMg: phase1Mg,
        equivalent: getCaffeineEquivalentHint(phase1Mg),
        tip: 'Baja justo a la mitad de tu consumo habitual. Evitas el dolor de cabeza y no pierdes marcas en el gym.',
        tone: 'amber',
      },
      {
        id: 'days-4-6',
        days: 'Días 4–6',
        badge: '-75% dosis',
        targetMg: phase2Mg,
        equivalent: getCaffeineEquivalentHint(phase2Mg),
        tip: 'Vuelve a dividir a la mitad respecto al paso anterior. Aquí tu cerebro empieza a reducir receptores de cansancio.',
        tone: 'sky',
      },
      {
        id: 'day-7-plus',
        days: 'Día 7+',
        badge: 'Reinicio listo',
        targetMg: baseMg,
        equivalent: 'Úsala solo en días clave de fuerza',
        tip: 'Tus receptores vuelven a responder. Reserva tu dosis normal para sesiones pesadas y corta al menos 8–10 h antes de dormir.',
        tone: 'emerald',
      },
    ],
  };
}

export const PRACTICAL_GUIDES: PracticalGuide[] = [
  {
    id: 'protocolo-cafeina',
    category: 'Suplementación',
    badge: 'Protocolo 7 días',
    title: 'Protocolo de Cafeína: Recupera el Efecto sin Doblar Dosis',
    summary:
      'Si el café o tu pre-entreno ya no te hace efecto, no gastes más dinero ni dobles el scoop: reinicia tus receptores en 1 semana sin dolor de cabeza.',
    readTime: '3 min',
    accent: 'amber',
    hasCalculator: true,
    articleSlug: 'ciclado-de-cafeina-protocolo-cientifico-receptores-adenosina',
    secondaryArticleSlug: 'cafeina-preentreno-dosis-milimetrica-rendimiento-fuerza',
    steps: [
      {
        title: '1. Qué está pasando en tu cerebro',
        detail:
          'Al tomar cafeína a diario, creas más receptores de adenosina (cansancio) para compensar. Pasas de volar entrenando a tomarla solo para sentirte normal.',
      },
      {
        title: '2. El error que empeora tus marcas',
        detail:
          'Cortar a 0 mg de golpe dispara dolor de cabeza por rebote vascular, fatiga extrema y bajada de rendimiento en series pesadas.',
      },
      {
        title: '3. Semana de descarga (-50% cada 3 días)',
        detail:
          'Días 1–3 baja a la mitad tu dosis actual; días 4–6 vuelve a bajar a la mitad. En 7 días resensibilizas tus receptores sin sufrimiento.',
      },
      {
        title: '4. No tapes el entrenamiento mal medido',
        detail:
          'Ni el mejor pre-entreno compensa entrenar sin controlar cuándo subes intensidad ni cuánto descansas entre bloques de fuerza.',
      },
    ],
    keyRules: [
      'No pases de 3–6 mg/kg/día (y en días suaves quédate bajo o a cero).',
      'Corta la cafeína al menos 8–10 horas antes de acostarte para proteger tu sueño.',
      'Guarda las dosis altas para tus días clave de fuerza o récord personal.',
    ],
    inAppRoute: '/(tabs)/nutrition',
    inAppLabel: 'Ir a Nutrición',
  },
  {
    id: 'creatina-hidratacion',
    category: 'Suplementación',
    badge: 'Hábito diario',
    title: 'Creatina 5g + Hidratación: Dosis Real sin Carga de 20g',
    summary:
      'La creatina funciona por acumulación muscular diaria, no por hacer fases de carga caras ni molestias digestivas.',
    readTime: '3 min',
    accent: 'cyan',
    hasCalculator: false,
    articleSlug: 'guia-cientifica-creatina-monohidrato-dosis-beneficios-mitos',
    steps: [
      {
        title: '1. Energía rápida y cerebro',
        detail:
          'Recarga la fosfocreatina (ATP) para sacar 1–2 repeticiones extra y ayuda al rendimiento cognitivo cuando duermes menos.',
      },
      {
        title: '2. El +1 kg de la primera semana es agua',
        detail:
          'No es grasa: la creatina atrae agua hacia el interior de la fibra muscular, mejorando la hidratación celular y el rendimiento.',
      },
      {
        title: '3. Olvida los 20 gramos de carga',
        detail:
          'Con 5 gramos cada día alcanzas el 100% de saturación sin malestar estomacal ni desperdiciar bote.',
      },
      {
        title: '4. La regla real: no olvidarla los findes',
        detail:
          'Da igual la hora del día: tómala todos los días y acompáñala con buena hidratación diaria desde la pestaña Nutrición.',
      },
    ],
    keyRules: [
      'Monohidrato 5g al día, cualquier hora.',
      'Mantén racha también sábados y domingos.',
      'Combina creatina + objetivo diario de agua en 1 toque.',
    ],
    inAppRoute: '/(tabs)/nutrition',
    inAppLabel: 'Registrar Creatina',
  },
  {
    id: 'tiempos-descanso',
    category: 'Fuerza y Descanso',
    badge: 'Rendimiento real',
    title: 'Descansos entre Series y Control de Intensidad',
    summary:
      'Descansar de menos por ir con prisas o no medir tu RIR/RPE te roba repeticiones efectivas aunque duermas bien.',
    readTime: '4 min',
    accent: 'emerald',
    hasCalculator: false,
    articleSlug: 'tiempo-descanso-entre-series-hipertrofia-fuerza',
    steps: [
      {
        title: '1. Compuestos pesados (2:30 – 3:30 min)',
        detail:
          'Sentadilla, press banca, peso muerto o remos pesados necesitan recuperar ATP y SNC antes de la siguiente serie efectiva.',
      },
      {
        title: '2. Analíticos y máquinas (90 – 120 s)',
        detail:
          'En ejercicios de aislamiento basta recuperar respiración y fuerza local para repetir intensidad sin perder estímulo.',
      },
      {
        title: '3. Controla cuándo subir peso',
        detail:
          'Sube carga o repeticiones solo cuando completes el rango con técnica limpia y 1–2 reps en recámara (RIR 1–2).',
      },
    ],
    keyRules: [
      'Usa el temporizador automático en tus entrenos para no acortar descansos sin darte cuenta.',
      'Mide tus bloques de fuerza semana a semana antes de subir dosis de estimulantes.',
    ],
    inAppRoute: '/(tabs)/routines',
    inAppLabel: 'Ir a Rutinas',
  },
  {
    id: 'semana-descarga',
    category: 'Fuerza y Descanso',
    badge: 'Recuperación SNC',
    title: 'Semana de Descarga (Deload) en Fuerza e Hipertrofia',
    summary:
      'Cómo reducir fatiga acumulada cada 5–8 semanas para volver más fuerte sin perder masa muscular.',
    readTime: '3 min',
    accent: 'purple',
    hasCalculator: false,
    articleSlug: 'descarga-de-deload-como-una-semana-de-descarga-salva-tus-ganancias',
    steps: [
      {
        title: '1. Señales claras de fatiga acumulada',
        detail:
          'Estancamiento en cargas básicas, molestias articulares persistentes, peor sueño o necesidad constante de pre-entreno.',
      },
      {
        title: '2. Cómo bajar volumen e intensidad',
        detail:
          'Reduce series efectivas a un 40–50% manteniendo técnica explosiva a RIR 3–4 durante 5–7 días.',
      },
      {
        title: '3. Sincronízala con tu descarga de cafeína',
        detail:
          'Es el momento ideal para aplicar el protocolo de cafeína (-50% cada 3 días) y reiniciar músculo y sistema nervioso a la vez.',
      },
    ],
    keyRules: [
      'Nunca pares por completo si no hay lesión: baja volumen, mantén el patrón.',
      'Revisa la tendencia en Progreso para volver la semana siguiente a por nuevos récords.',
    ],
    inAppRoute: '/progress',
    inAppLabel: 'Ver Progreso',
  },
];
