import React, { useMemo, useState } from 'react';
import { Button, Progress, Switch, TabBar } from 'glisse';
import { Sparkles } from 'lucide-react';
import { FaBell, FaBrain, FaCompass, FaDumbbell, FaFireFlameCurved, FaHouse, FaPersonRunning, FaUsers, FaUtensils } from 'react-icons/fa6';
import GlassSegmentedTabs from './GlassSegmentedTabs';
import UserAvatar from './UserAvatar';

const isSafariWebKit = () =>
  typeof navigator !== 'undefined' &&
  /AppleWebKit\//.test(navigator.userAgent) &&
  !/Chrom(?:e|ium)\//.test(navigator.userAgent);

const SHOWCASE_BACKDROPS = {
  ocean: {
    id: 'ocean',
    label: 'Océano',
    image: '/assets/themes/ocean.webp',
    fallbackGradient: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 50%, #0f172a 100%)',
    accent: '#38bdf8',
    accentContrast: '#082f49',
    textTone: 'text-white',
    cardClass: 'bg-slate-950/62 border border-white/22 text-white',
    subTextClass: 'text-white/90',
  },
  galaxy: {
    id: 'galaxy',
    label: 'Galaxia',
    image: null,
    fallbackGradient:
      'radial-gradient(circle at 20% 20%, rgba(168, 85, 247, 0.65), transparent 52%), radial-gradient(circle at 80% 75%, rgba(56, 189, 248, 0.52), transparent 48%), linear-gradient(135deg, #0b0718 0%, #170e2e 55%, #070b1a 100%)',
    accent: '#c084fc',
    accentContrast: '#1e0b36',
    textTone: 'text-white',
    cardClass: 'bg-slate-950/58 border border-white/22 text-white',
    subTextClass: 'text-white/90',
  },
  desert: {
    id: 'desert',
    label: 'Desierto',
    image: '/assets/themes/desert.jpg',
    fallbackGradient: 'linear-gradient(135deg, #f59e0b 0%, #c2410c 55%, #451a03 100%)',
    accent: '#fbbf24',
    accentContrast: '#291502',
    textTone: 'text-white',
    cardClass: 'bg-stone-950/62 border border-white/22 text-white',
    subTextClass: 'text-white/90',
  },
};

const DEMO_PANELS = {
  strength: {
    eyebrow: 'SESIÓN DE FUERZA · PUSH A',
    title: 'Press Banca Inclinado',
    progressLabel: 'Sobrecarga semanal',
    progressValue: 88,
    metricA: { label: 'Volumen', value: '12.480 kg' },
    metricB: { label: 'Récord 1RM', value: '108 kg' },
  },
  cardio: {
    eyebrow: 'SESIÓN GPS · RUNNING',
    title: 'Rodaje Progresivo',
    progressLabel: 'Objetivo semanal',
    progressValue: 94,
    metricA: { label: 'Distancia', value: '10,4 km' },
    metricB: { label: 'Ritmo medio', value: '4:18 /km' },
  },
  macros: {
    eyebrow: 'OBJETIVO DIARIO · IA',
    title: 'Balance Nutricional',
    progressLabel: 'Adherencia diaria',
    progressValue: 96,
    metricA: { label: 'Proteína', value: '178 / 180 g' },
    metricB: { label: 'Calorías', value: '2.420 kcal' },
  },
};

const DEMO_USERS = {
  photo: {
    id: 'demo-user',
    username: 'Atleta',
    role: 'user',
    profile_image_url:
      typeof window !== 'undefined' ? `${window.location.origin}/icons/icon-192.png` : '/icons/icon-192.png',
  },
  fallback: {
    id: 'demo-user',
    username: 'Atleta',
    role: 'user',
    profile_image_url: null,
  },
};

const ShowcaseStrengthIcon = ({ size = 13 }) => <FaDumbbell size={size} className="shrink-0" />;
const ShowcaseCardioIcon = ({ size = 13 }) => <FaFireFlameCurved size={size} className="shrink-0" />;
const ShowcaseMacrosIcon = ({ size = 13 }) => <FaUtensils size={size} className="shrink-0" />;

export default function LandingGlassShowcase() {
  const [backdropKey, setBackdropKey] = useState('ocean');
  const [segmentTab, setSegmentTab] = useState('strength');
  const [navTab, setNavTab] = useState('dashboard');
  const [demoMode, setDemoMode] = useState('normal');
  const [usePhotoAvatar, setUsePhotoAvatar] = useState(true);
  const [aiCredits, setAiCredits] = useState(5);
  const [hasUnreadNotifs, setHasUnreadNotifs] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(true);

  const theme = SHOWCASE_BACKDROPS[backdropKey] || SHOWCASE_BACKDROPS.ocean;
  const panel = DEMO_PANELS[segmentTab] || DEMO_PANELS.strength;

  const demoNavItems = useMemo(
    () => [
      { value: 'dashboard', label: 'Dashboard', icon: <FaHouse className="w-[18px] h-[18px]" /> },
      { value: 'social', label: 'Comunidad', icon: <FaUsers className="w-[18px] h-[18px]" /> },
      { value: 'nutrition', label: 'Nutrición', icon: <FaUtensils className="w-[18px] h-[18px]" /> },
      { value: 'routines', label: 'Rutinas', icon: <FaDumbbell className="w-[18px] h-[18px]" /> },
      { value: 'hub', label: 'Menú', icon: <FaCompass className="w-[18px] h-[18px]" /> },
    ],
    []
  );

  const handleCycleCredits = () => {
    setAiCredits((prev) => (prev > 0 ? prev - 1 : 5));
  };

  return (
    <section
      id="landing-glass-showcase"
      className="w-full mt-20 mb-8 relative z-10 max-w-5xl mx-auto"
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
          Interactúa con el header real de la app (avatar, modo, créditos IA y avisos), cambia de tema o desliza la gota sobre el navbar inferior.
        </p>
      </div>

      {/* Escenario interactivo reflejando el header, switches, segmentos y navbar actuales */}
      <div
        data-theme="dark"
        className="app-glisse-stage relative overflow-hidden rounded-[32px] sm:rounded-[40px] border border-white/20 shadow-2xl p-4 sm:p-8 min-h-[500px] flex flex-col justify-between gap-5"
        style={{
          backgroundImage: theme.fallbackGradient,
          '--color-accent': theme.accent,
          '--accent-contrast': theme.accentContrast,
          '--lg-tab-selected': theme.accent,
          '--lg-fill': theme.accent,
        }}
      >
        {theme.image && (
          <img
            src={theme.image}
            alt={`Fondo ${theme.label}`}
            loading="eager"
            decoding="async"
            data-glisse-backdrop={isSafariWebKit() ? '' : undefined}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          />
        )}
        {backdropKey === 'galaxy' ? (
          <div
            data-glisse-backdrop={isSafariWebKit() ? '' : undefined}
            className="absolute inset-0 pointer-events-none overflow-hidden"
            style={{ backgroundImage: theme.fallbackGradient }}
            aria-hidden="true"
          >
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
              background: 'linear-gradient(180deg, rgba(2,6,23,0.34) 0%, rgba(2,6,23,0.28) 50%, rgba(2,6,23,0.56) 100%)',
            }}
          />
        )}

        {/* Header real actual: Avatar Glisse + Modo Glisse | Logo | IA x/x acento Glisse + Campana Glisse */}
        <div className="relative z-10 flex items-center justify-between gap-2 min-h-[44px]">
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="glass"
              size="md"
              onClick={() => setUsePhotoAvatar((prev) => !prev)}
              aria-label={usePhotoAvatar ? 'Ver avatar sin foto' : 'Ver avatar con foto'}
              title={usePhotoAvatar ? 'Pulsa para probar avatar sin foto' : 'Pulsa para volver a avatar con foto'}
              className="app-lg-back-btn app-lg-avatar-btn shrink-0"
              icon={
                <span className="relative flex items-center justify-center w-full h-full rounded-full overflow-hidden">
                  <UserAvatar
                    user={usePhotoAvatar ? DEMO_USERS.photo : DEMO_USERS.fallback}
                    size={usePhotoAvatar ? 'full' : 8}
                    showRoleRing={false}
                    transparentFallback={true}
                    showNetworkStatus={false}
                    gapClass="bg-transparent"
                    className="pointer-events-none"
                  />
                  <span className="app-lg-avatar-sheen" aria-hidden="true" />
                </span>
              }
            />
            <Button
              type="button"
              variant="glass"
              size="md"
              onClick={() => setDemoMode((prev) => (prev === 'normal' ? 'cardio' : 'normal'))}
              aria-label={`Modo demo: ${demoMode === 'cardio' ? 'Cardio' : 'Fuerza'}`}
              title="Cambiar modo de vista"
              className="app-lg-back-btn app-lg-mode-btn shrink-0"
              icon={
                <span className="flex items-center justify-center text-white drop-shadow-sm">
                  {demoMode === 'cardio' ? <FaPersonRunning className="w-4 h-4" /> : <FaDumbbell className="w-4 h-4" />}
                </span>
              }
            />
          </div>

          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
            <img src="/logo.webp" alt="Pro Fitness Glass" className="h-7 sm:h-8 w-auto object-contain rounded-lg" />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              type="button"
              variant={aiCredits === 0 ? 'glass' : 'filled'}
              size="sm"
              onClick={handleCycleCredits}
              icon={<FaBrain className="w-3.5 h-3.5 shrink-0" />}
              className={`app-lg-ai-pill shrink-0 ${aiCredits === 0 ? 'app-lg-ai-pill--empty' : 'app-lg-ai-pill--accent'}`}
              title="Créditos IA interactivos"
              aria-label={`Créditos IA de ejemplo: ${aiCredits} de 5`}
            >
              <span>{aiCredits}/5</span>
            </Button>

            <Button
              type="button"
              variant="glass"
              size="md"
              onClick={() => setHasUnreadNotifs((prev) => !prev)}
              aria-label="Notificaciones de ejemplo"
              title="Notificaciones"
              className="app-lg-back-btn app-lg-bell-btn relative shrink-0"
              icon={
                <span className="relative flex items-center justify-center w-full h-full">
                  <span className="relative inline-flex items-center justify-center">
                    <FaBell className="w-[16px] h-[16px]" />
                    {hasUnreadNotifs && (
                      <span
                        className="absolute -top-[1px] -right-[1px] w-[7px] h-[7px] rounded-full z-10 pointer-events-none"
                        style={{ backgroundColor: theme.accent, boxShadow: '0 0 0 1.5px rgba(15, 23, 42, 0.45)' }}
                      />
                    )}
                  </span>
                </span>
              }
            />
          </div>
        </div>

        {/* Selector deslizable de fondo + modo + tarjeta con Switch Glisse */}
        <div className="relative z-10 max-w-xl w-full mx-auto space-y-3.5">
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
              { value: 'strength', label: 'Fuerza', icon: ShowcaseStrengthIcon },
              { value: 'cardio', label: 'Cardio', icon: ShowcaseCardioIcon },
              { value: 'macros', label: 'Macros', icon: ShowcaseMacrosIcon },
            ]}
          />

          <div
            key={`${backdropKey}-${segmentTab}`}
            className={`pfg-motion-panel-swap app-lg-specular-card rounded-[26px] p-4 sm:p-5 shadow-xl transition-colors duration-300 backdrop-blur-md relative overflow-hidden ${theme.cardClass}`}
          >
            <div className="flex items-center justify-between gap-3 mb-2.5 relative z-10">
              <span className={`text-[10px] font-black uppercase tracking-[0.18em] ${theme.subTextClass}`}>
                {panel.eyebrow}
              </span>
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                En vivo
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight mb-3 relative z-10" style={{ color: '#ffffff' }}>
              {panel.title}
            </h3>
            <div className="mb-3.5 space-y-2 relative z-10">
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="text-white/95 drop-shadow-sm">{panel.progressLabel}</span>
                <span
                  className="px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums"
                  style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
                >
                  {panel.progressValue}%
                </span>
              </div>
              <Progress value={panel.progressValue} max={100} aria-label={panel.progressLabel} />
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3.5 relative z-10">
              <div className="rounded-2xl bg-black/35 border border-white/18 px-3.5 py-2.5">
                <span className={`block text-[10px] font-bold uppercase tracking-wider ${theme.subTextClass}`}>
                  {panel.metricA.label}
                </span>
                <span className="text-base sm:text-lg font-black text-white tabular-nums">{panel.metricA.value}</span>
              </div>
              <div className="rounded-2xl bg-black/35 border border-white/18 px-3.5 py-2.5">
                <span className={`block text-[10px] font-bold uppercase tracking-wider ${theme.subTextClass}`}>
                  {panel.metricB.label}
                </span>
                <span className="text-base sm:text-lg font-black text-white tabular-nums">{panel.metricB.value}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-black/35 border border-white/18 px-3.5 py-2.5">
              <div className="text-left min-w-0">
                <span className="text-xs font-extrabold block text-white truncate leading-[1.35] py-[0.5px]">Avisos en vivo</span>
                <span className={`text-[10px] font-medium block truncate leading-[1.35] py-[0.5px] ${theme.subTextClass}`}>
                  Interruptor Glisse interactivo
                </span>
              </div>
              <Switch
                checked={pushEnabled}
                onCheckedChange={setPushEnabled}
                aria-label="Activar avisos en vivo de ejemplo"
              />
            </div>
          </div>
        </div>

        {/* Navbar flotante real de 5 pestañas con gota óptica */}
        <div className="relative z-10 flex flex-col items-center gap-2 pt-1">
          <TabBar
            className="app-glisse-tabbar app-glisse-tabbar--demo"
            items={demoNavItems}
            value={navTab}
            onValueChange={setNavTab}
            aria-label="Barra flotante interactiva Liquid Glass"
          />
          <span className="text-[11px] font-bold text-white/85 tracking-wide text-center">
            Desliza o pulsa cualquier pestaña, avatar, IA {aiCredits}/5 o interruptor
          </span>
        </div>
      </div>
    </section>
  );
}
