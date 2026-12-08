import React, { useState } from 'react';
import { TabBar } from 'glisse';
import { Activity, Compass, Dumbbell, Flame, Sparkles, Utensils } from 'lucide-react';
import LiquidGlassBackButton from './LiquidGlassBackButton';
import GlassSegmentedTabs from './GlassSegmentedTabs';

const SHOWCASE_BACKDROPS = {
  ocean: {
    id: 'ocean',
    label: 'Océano',
    image: '/assets/themes/ocean.jpg',
    fallbackGradient: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 50%, #0f172a 100%)',
    textTone: 'text-white',
    chipClass: 'bg-white/20 text-white border border-white/30',
    cardClass: 'bg-white/15 border border-white/30 text-white',
    subTextClass: 'text-white/80',
  },
  galaxy: {
    id: 'galaxy',
    label: 'Galaxia',
    image: null,
    fallbackGradient:
      'radial-gradient(circle at 20% 20%, rgba(168, 85, 247, 0.65), transparent 52%), radial-gradient(circle at 80% 75%, rgba(56, 189, 248, 0.52), transparent 48%), linear-gradient(135deg, #0b0718 0%, #170e2e 55%, #070b1a 100%)',
    textTone: 'text-white',
    chipClass: 'bg-white/15 text-white border border-white/25',
    cardClass: 'bg-white/10 border border-white/25 text-white',
    subTextClass: 'text-white/75',
  },
  desert: {
    id: 'desert',
    label: 'Desierto',
    image: '/assets/themes/desert.jpg',
    fallbackGradient: 'linear-gradient(135deg, #f59e0b 0%, #c2410c 55%, #451a03 100%)',
    textTone: 'text-white',
    chipClass: 'bg-black/25 text-white border border-white/25',
    cardClass: 'bg-black/20 border border-white/25 text-white',
    subTextClass: 'text-white/85',
  },
};

const DEMO_PANELS = {
  strength: {
    eyebrow: 'SESIÓN DE FUERZA · PUSH A',
    title: 'Press Banca Inclinado',
    metricA: { label: 'Volumen', value: '12.480 kg' },
    metricB: { label: 'Récord 1RM', value: '108 kg' },
  },
  cardio: {
    eyebrow: 'SESIÓN GPS · RUNNING',
    title: 'Rodaje Progresivo',
    metricA: { label: 'Distancia', value: '10,4 km' },
    metricB: { label: 'Ritmo medio', value: '4:18 /km' },
  },
  macros: {
    eyebrow: 'OBJETIVO DIARIO · IA',
    title: 'Balance Nutricional',
    metricA: { label: 'Proteína', value: '178 / 180 g' },
    metricB: { label: 'Calorías', value: '2.420 kcal' },
  },
};

export default function LandingGlassShowcase() {
  const [backdropKey, setBackdropKey] = useState('ocean');
  const [segmentTab, setSegmentTab] = useState('strength');
  const [navTab, setNavTab] = useState('dashboard');

  const theme = SHOWCASE_BACKDROPS[backdropKey] || SHOWCASE_BACKDROPS.ocean;
  const panel = DEMO_PANELS[segmentTab] || DEMO_PANELS.strength;

  const demoNavItems = React.useMemo(
    () => [
      { value: 'dashboard', label: 'Inicio', icon: <Activity size={20} /> },
      { value: 'routines', label: 'Entreno', icon: <Dumbbell size={20} /> },
      { value: 'nutrition', label: 'Macros', icon: <Utensils size={20} /> },
      { value: 'hub', label: 'Menú', icon: <Compass size={20} /> },
    ],
    []
  );

  return (
    <section
      id="landing-glass-showcase"
      className="w-full mt-20 mb-8 relative z-10 max-w-5xl mx-auto"
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: 'auto 620px',
        contain: 'layout style',
      }}
    >
      <div className="text-center mb-8 px-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent/10 border border-accent/25 text-accent text-[11px] font-black uppercase tracking-[0.2em] mb-4">
          <Sparkles size={13} />
          <span>Apple Liquid Glass</span>
        </div>
        <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-text-primary mb-3">
          Prueba cómo se siente nuestro cristal
        </h2>
        <p className="text-base sm:text-lg text-text-secondary max-w-2xl mx-auto font-medium">
          Arrastra la gota de navegación, desliza las pestañas y pulsa el botón redondo de retorno directamente sobre los fondos vivos de la app.
        </p>
      </div>

      {/* Escenario interactivo con refracción óptica real de Glisse */}
      <div
        data-theme="dark"
        className="app-glisse-stage relative overflow-hidden rounded-[32px] sm:rounded-[40px] border border-white/20 shadow-2xl p-5 sm:p-8 min-h-[460px] flex flex-col justify-between gap-6"
        style={{
          backgroundImage: theme.fallbackGradient,
          contain: 'layout paint',
        }}
      >
        {theme.image && (
          <img
            src={theme.image}
            alt={`Fondo ${theme.label}`}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          />
        )}
        {backdropKey === 'galaxy' ? (
          <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
            <div className="showcase-galaxy-stars absolute inset-0 opacity-90" />
            <svg
              viewBox="0 0 800 460"
              preserveAspectRatio="xMidYMid slice"
              className="absolute inset-0 w-full h-full opacity-80"
            >
              <g fill="#ffffff">
                <path d="M120 76 L123 86 L133 89 L123 92 L120 102 L117 92 L107 89 L117 86 Z" opacity="0.95" />
                <path d="M640 112 L642.5 120 L650.5 122.5 L642.5 125 L640 133 L637.5 125 L629.5 122.5 L637.5 120 Z" fill="#bae6fd" opacity="0.9" />
                <path d="M410 54 L412 60 L418 62 L412 64 L410 70 L408 64 L402 62 L408 60 Z" fill="#e9d5ff" opacity="0.9" />
                <path d="M210 340 L212.5 348 L220.5 350.5 L212.5 353 L210 361 L207.5 353 L199.5 350.5 L207.5 348 Z" opacity="0.85" />
                <path d="M565 320 L567 327 L574 329 L567 331 L565 338 L563 331 L556 329 L563 327 Z" fill="#ddd6fe" opacity="0.92" />
                <circle cx="290" cy="180" r="1.8" />
                <circle cx="515" cy="195" r="2.1" fill="#bae6fd" />
                <circle cx="690" cy="280" r="1.6" />
                <circle cx="95" cy="245" r="1.7" fill="#e9d5ff" />
              </g>
            </svg>
          </div>
        ) : (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.28) 100%)',
            }}
          />
        )}

        {/* Barra superior de demostración + selector deslizable de tema sobre el fondo vivo */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LiquidGlassBackButton
              onClick={() => {
                setNavTab('dashboard');
                setSegmentTab('strength');
              }}
              ariaLabel="Restablecer demo Liquid Glass"
              title="Restablecer vista de ejemplo"
            />
            <div className={`text-left ${theme.textTone}`}>
              <span className="text-[11px] font-black uppercase tracking-widest opacity-80 block">
                Botón Atrás · Cristal Redondo
              </span>
              <span className="text-sm sm:text-base font-extrabold">
                Tema {theme.label}
              </span>
            </div>
          </div>

          <span className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 backdrop-blur-md ${theme.chipClass}`}>
            Refracción Real
          </span>
        </div>

        {/* Selector deslizable de fondo directamente sobre la escena óptica */}
        <div className="relative z-10 max-w-xl w-full mx-auto space-y-4">
          <GlassSegmentedTabs
            fullWidth
            ariaLabel="Tema de ejemplo Liquid Glass"
            value={backdropKey}
            onChange={setBackdropKey}
            items={[
              { value: 'ocean', label: 'Océano' },
              { value: 'galaxy', label: 'Galaxia' },
              { value: 'desert', label: 'Desierto' },
            ]}
          />

          <GlassSegmentedTabs
            fullWidth
            ariaLabel="Modo de ejemplo"
            value={segmentTab}
            onChange={setSegmentTab}
            items={[
              { value: 'strength', label: 'Fuerza', icon: Dumbbell },
              { value: 'cardio', label: 'Cardio', icon: Flame },
              { value: 'macros', label: 'Macros', icon: Utensils },
            ]}
          />

          <div className={`rounded-[26px] p-5 shadow-xl transition-all duration-300 ${theme.cardClass}`}>
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className={`text-[10px] font-black uppercase tracking-[0.18em] ${theme.subTextClass}`}>
                {panel.eyebrow}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-accent text-accent-contrast">
                En vivo
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight mb-4" style={{ color: '#ffffff' }}>
              {panel.title}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-black/20 border border-white/15 px-3.5 py-2.5">
                <span className={`block text-[10px] font-bold uppercase tracking-wider ${theme.subTextClass}`}>
                  {panel.metricA.label}
                </span>
                <span className="text-base sm:text-lg font-black">{panel.metricA.value}</span>
              </div>
              <div className="rounded-2xl bg-black/20 border border-white/15 px-3.5 py-2.5">
                <span className={`block text-[10px] font-bold uppercase tracking-wider ${theme.subTextClass}`}>
                  {panel.metricB.label}
                </span>
                <span className="text-base sm:text-lg font-black">{panel.metricB.value}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Navbar flotante de Glisse interactiva con gota óptica real */}
        <div className="relative z-10 flex flex-col items-center gap-2 pt-1">
          <TabBar
            className="app-glisse-tabbar app-glisse-tabbar--demo"
            items={demoNavItems}
            value={navTab}
            onValueChange={setNavTab}
            aria-label="Barra flotante interactiva Liquid Glass"
          />
          <span className="text-[11px] font-bold text-white/85 tracking-wide">
            Desliza el dedo sobre los iconos o toca cualquiera para mover la gota óptica
          </span>
        </div>
      </div>
    </section>
  );
}
