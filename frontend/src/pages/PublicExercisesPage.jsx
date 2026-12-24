import PublicPageFooter from '../components/PublicPageFooter';
import PublicToolsNavBar from '../components/PublicToolsNavBar';
import LiquidGlassBackButton from '../components/LiquidGlassBackButton';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
/* frontend/src/pages/PublicExercisesPage.jsx */
import React, { useState, useMemo, useEffect } from 'react';
import { Button, SearchField } from 'glisse';
import { trackExercisesPageVisit } from '../utils/newsTracker';
import { useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  FaDumbbell,
  FaChevronLeft,
  FaMagnifyingGlass,
  FaCircleCheck,
  FaTriangleExclamation,
  FaCalculator,
  FaUtensils,
  FaNewspaper,
  FaArrowRight,
  FaLayerGroup,
  FaBolt,
  FaStopwatch
} from 'react-icons/fa6';
import useAppStore from '../store/useAppStore';
import { MUSCLE_GROUPS, PUBLIC_EXERCISES, PUBLIC_ROUTINES } from '../data/fitnessCatalog';

export default function PublicExercisesPage({ onBack }) {
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);

  useEffect(() => {
    trackExercisesPageVisit();
  }, []);

  const [selectedMuscle, setSelectedMuscle] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredExercises = useMemo(() => {
    return PUBLIC_EXERCISES.filter((ex) => {
      const matchesGroup = selectedMuscle === 'Todos' || ex.muscleGroup === selectedMuscle;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.secondaryMuscles.toLowerCase().includes(q);
      return matchesGroup && matchesSearch;
    });
  }, [selectedMuscle, searchQuery]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Guía de Ejercicios de Gimnasio y Rutinas de Hipertrofia | Pro Fitness Glass',
        url: 'https://profitnessglass.es/ejercicios',
        description:
          'Enciclopedia gratuita de los mejores ejercicios de gimnasio por grupo muscular (Pecho, Espalda, Pierna, Glúteo, Hombros y Brazos) con técnica biomecánica, series óptimas y rutinas Push Pull Legs y Torso Pierna.',
        inLanguage: 'es-ES'
      },
      {
        '@type': 'ItemList',
        itemListElement: PUBLIC_EXERCISES.map((ex, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: ex.name,
          description: `${ex.muscleGroup}: ${ex.technique[0]}`
        }))
      }
    ]
  };

  const muscleTabs = useMemo(
    () =>
      MUSCLE_GROUPS.map((group) => ({
        value: group,
        label: group === 'Abdomen y Core' ? 'Core' : group,
      })),
    []
  );

  const glassCardClass =
    'landing-liquid-glass app-lg-specular-card rounded-[24px] sm:rounded-[28px] border border-glass-border bg-bg-secondary/45';

  return (
    <div
      className="landing-page fixed inset-0 z-50 bg-bg-primary text-text-primary overflow-y-auto overflow-x-hidden custom-scrollbar"
      style={{
        WebkitOverflowScrolling: 'touch'
      }}
    >
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 32% at 50% 0%, rgba(56, 189, 248, 0.08), transparent 72%)',
        }}
      />
      <Helmet>
        <title>Ejercicios de Gimnasio y Rutinas de Hipertrofia (Guía Técnica) | Pro Fitness Glass</title>
        <meta
          name="description"
          content="Aprende la técnica correcta de los mejores ejercicios de gimnasio para pecho, espalda, piernas, glúteos, hombros y brazos, junto con las mejores rutinas Push Pull Legs y Torso Pierna."
        />
        <meta
          name="keywords"
          content="ejercicios de gimnasio, mejores ejercicios pecho, ejercicios espalda gym, sentadilla bulgara tecnica, press de banca tecnica, rutina push pull legs, rutina torso pierna 4 dias, hipertrofia muscular"
        />
        <link rel="canonical" href="https://profitnessglass.es/ejercicios" />
        <link rel="alternate" hrefLang="es" href="https://profitnessglass.es/ejercicios" />
        <link rel="alternate" hrefLang="x-default" href="https://profitnessglass.es/ejercicios" />
        <meta property="og:title" content="Guía de Ejercicios de Gimnasio y Rutinas de Hipertrofia — Pro Fitness Glass" />
        <meta
          property="og:description"
          content="Domina la biomecánica de los mejores ejercicios de musculación, evita lesiones y descarga tus rutinas gratis en Pro Fitness Glass."
        />
        <meta property="og:url" content="https://profitnessglass.es/ejercicios" />
        <meta property="og:type" content="website" />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <main
        className="relative z-10 max-w-6xl mx-auto px-3.5 sm:px-6 pb-8 sm:pb-12"
        style={{
          paddingTop: 'calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 1rem)',
          paddingBottom: 'calc(var(--safe-bottom, env(safe-area-inset-bottom, 0px)) + 2rem)'
        }}
      >
        {/* Clean Integrated Header (No full-bleed borders or browser gap) */}
        <nav aria-label="Navegación de herramientas" className="flex flex-col gap-3.5 mb-7 sm:mb-10">
          <div className="flex items-center justify-between gap-2.5 w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <LiquidGlassBackButton
                size="md"
                onClick={() => (onBack ? onBack() : navigate(isAuthenticated ? '/dashboard' : '/'))}
                data-glisse-refraction="off"
                ariaLabel={isAuthenticated ? 'Volver a la App' : 'Volver al Inicio'}
                title={isAuthenticated ? 'Volver a la App' : 'Volver al Inicio'}
              />
              {/* Logo + Marca + Badge Gratis */}
              <Link
                to="/"
                className="inline-flex items-center gap-2 group cursor-pointer min-w-0"
                title="Pro Fitness Glass - App de Gimnasio 100% Gratis"
              >
                <img
                  src="/icons/icon-96.png"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/logo.webp';
                  }}
                  alt="Pro Fitness Glass"
                  loading="eager"
                  decoding="async"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-contain shadow-xs ring-1 ring-black/10 dark:ring-white/10 group-hover:scale-105 transition-transform shrink-0"
                />
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-black text-sm sm:text-base tracking-tight text-text-primary leading-none group-hover:text-accent transition-colors truncate">
                    Pro Fitness Glass
                  </span>
                  <span className="hidden xs:inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="hidden sm:inline">100%</span> Gratis
                  </span>
                </div>
              </Link>
            </div>

            {/* Acción principal */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {!isAuthenticated && (
                <Button
                  type="button"
                  variant="filled"
                  tint="var(--color-accent)"
                  size="sm"
                  data-glisse-refraction="off"
                  onClick={() => navigate('/register')}
                  className="app-lg-accent-cta !min-h-[36px] !rounded-full !px-4 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  <span className="sm:hidden">Empezar</span>
                  <span className="hidden sm:inline">Crear Rutina Gratis</span>
                  <FaArrowRight className="text-[11px] shrink-0" />
                </Button>
              )}
            </div>
          </div>

          <PublicToolsNavBar active="ejercicios" />
        </nav>

        {/* Hero */}
        <header className="text-center max-w-3xl mx-auto mb-5 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-accent/10 ring-1 ring-accent/30 text-accent text-[10px] sm:text-xs font-black uppercase tracking-wider mb-2.5 sm:mb-3 max-w-full text-center">
            <FaDumbbell className="text-xs shrink-0" />
            <span className="sm:hidden">Enciclopedia de Gimnasio • 100% Gratis</span>
            <span className="hidden sm:inline">Pro Fitness Glass • Enciclopedia de Gimnasio 100% Gratis</span>
          </div>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-text-primary leading-tight mb-2.5 sm:mb-3 break-words">
            Mejores Ejercicios de Gimnasio y{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent via-blue-400 to-purple-400">
              Rutinas de Hipertrofia
            </span>
          </h1>
          <p className="text-text-secondary text-xs sm:text-base font-medium leading-relaxed px-1 max-w-2xl mx-auto">
            Domina la técnica exacta de los ejercicios con mayor activación electromiográfica, evita errores lesivos y estructura tu rutina semanal en <strong>Pro Fitness Glass</strong> 100% gratis.
          </p>
        </header>

        {/* Buscador y Filtros Glisse por Grupo Muscular */}
        <div className="flex flex-col gap-3.5 sm:gap-4 mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="flex-1 max-w-full sm:max-w-md">
              <SearchField
                size="lg"
                value={searchQuery}
                onValueChange={setSearchQuery}
                placeholder="Buscar ejercicio o músculo..."
                aria-label="Buscar ejercicio o músculo"
                icon={<FaMagnifyingGlass className="text-xs text-text-tertiary" />}
                className="app-lg-news-search w-full"
              />
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 text-[11px] font-bold text-text-tertiary px-1">
              <span>
                {filteredExercises.length} ejercicio{filteredExercises.length === 1 ? '' : 's'}
                {selectedMuscle !== 'Todos' && <span className="text-accent ml-1">· {selectedMuscle}</span>}
              </span>
            </div>
          </div>

          <GlassSegmentedTabs
            scrollable
            preset="categories"
            size="lg"
            ariaLabel="Filtrar ejercicios por grupo muscular"
            value={selectedMuscle}
            onChange={setSelectedMuscle}
            items={muscleTabs}
          />
        </div>

        {/* Grid de Ejercicios (Liquid Glass ligero sin backdrop-blur por tarjeta) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-12 sm:mb-16">
          {filteredExercises.map((ex) => (
            <article
              key={ex.id}
              id={ex.id}
              className={`${glassCardClass} p-4 sm:p-6 flex flex-col justify-between gap-4 hover:!border-accent/40 transition-colors`}
            >
              <div>
                {/* Cabecera del ejercicio: Músculo + Material */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-accent/15 text-accent text-[10px] sm:text-[11px] font-black uppercase tracking-wider shrink-0">
                    {ex.muscleGroup}
                  </span>
                  <span className="text-[11px] font-bold text-text-tertiary truncate text-right">
                    {ex.equipment}
                  </span>
                </div>

                <h2 className="text-lg sm:text-2xl font-black text-text-primary mb-1.5 leading-snug break-words">
                  <Link to={`/ejercicios/${ex.slug}`} className="hover:text-accent transition-colors">
                    {ex.name}
                  </Link>
                </h2>
                <p className="text-xs font-semibold text-text-secondary mb-3.5 leading-snug">
                  <span className="text-text-tertiary font-bold">Sinergistas:</span> {ex.secondaryMuscles}
                </p>

                {/* Caja de Rango Óptimo y Descanso: adaptada a móvil sin partir palabras */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 sm:p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 mb-4 text-xs">
                  <div className="flex items-start sm:items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-accent/15 text-accent text-[10px] font-black uppercase tracking-wider shrink-0 mt-0.5 sm:mt-0">
                      Rango
                    </span>
                    <span className="font-extrabold text-text-primary text-[11px] sm:text-xs leading-snug">
                      {ex.idealReps}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-text-secondary border-t sm:border-t-0 border-black/5 dark:border-white/5 pt-2 sm:pt-0">
                    <FaStopwatch className="text-accent text-xs shrink-0" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-text-tertiary">Descanso:</span>
                    <span className="font-extrabold text-accent text-xs">{ex.restTime}</span>
                  </div>
                </div>

                {/* Técnica Biomecánica Paso a Paso */}
                <h3 className="text-xs font-black uppercase tracking-wider text-text-primary mb-2.5 flex items-center gap-1.5">
                  <FaCircleCheck className="text-emerald-400 text-xs shrink-0" />
                  <span>Técnica Biomecánica Paso a Paso</span>
                </h3>
                <ol className="space-y-2 text-xs sm:text-sm text-text-secondary font-medium mb-4">
                  {ex.technique.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-accent/15 text-accent flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span className="flex-1">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Error común y botones de acción rápida */}
              <div className="pt-3.5 border-t border-black/5 dark:border-white/10 flex flex-col gap-3">
                <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-text-secondary leading-relaxed">
                  <strong className="text-red-400 inline-flex items-center gap-1.5 font-black uppercase tracking-wider mr-1.5">
                    <FaTriangleExclamation className="text-xs shrink-0" /> Error a evitar:
                  </strong>
                  <span>{ex.commonMistake}</span>
                </div>

                <div className="flex flex-col xs:flex-row items-stretch xs:items-center justify-between gap-2.5 pt-1">
                  <Button
                    type="button"
                    variant="glass"
                    size="sm"
                    data-glisse-refraction="off"
                    onClick={() => navigate(`/ejercicios/${ex.slug}`)}
                    className="app-lg-news-pill !min-h-[38px] !rounded-full !px-4 !text-xs !font-bold !text-accent inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Ver ficha completa</span>
                    <FaArrowRight className="text-[11px] shrink-0" />
                  </Button>
                  <Button
                    type="button"
                    variant="filled"
                    tint="var(--color-accent)"
                    size="sm"
                    data-glisse-refraction="off"
                    onClick={() => navigate(isAuthenticated ? '/routines' : '/register')}
                    className="app-lg-accent-cta !min-h-[38px] !rounded-full !px-4 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Añadir a mi rutina</span>
                    <FaArrowRight className="text-[11px] shrink-0" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Sección de las 3 Mejores Distribuciones de Rutinas Semanales */}
        <section className="mb-12 sm:mb-16">
          <div className="text-center max-w-3xl mx-auto mb-6 sm:mb-8">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/10 ring-1 ring-purple-500/30 text-purple-400 text-[11px] sm:text-xs font-black uppercase tracking-widest mb-3 whitespace-nowrap">
              <FaLayerGroup className="text-xs shrink-0" />
              <span>Estructuras de Entrenamiento Semanal</span>
            </div>
            <h2 className="text-xl sm:text-4xl font-black text-text-primary mb-2.5">
              ¿Qué Rutina de Gimnasio Elegir según tus Días Disponibles?
            </h2>
            <p className="text-xs sm:text-base text-text-secondary font-medium">
              La evidencia científica demuestra que alcanzar una <strong>frecuencia 2</strong> (estimular cada músculo 2 veces por semana) entre <strong>10 y 20 series efectivas semanales</strong> maximiza la síntesis proteica.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {PUBLIC_ROUTINES.map((split) => (
              <div
                key={split.slug}
                className={`${glassCardClass} p-5 sm:p-6 flex flex-col justify-between`}
              >
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-purple-500/15 text-purple-400 text-xs font-black mb-3">
                    {split.days}
                  </span>
                  <h3 className="text-lg sm:text-xl font-black text-text-primary mb-1.5">{split.name}</h3>
                  <p className="text-xs font-bold text-accent mb-2.5">{split.goal}</p>
                  <p className="text-xs sm:text-sm text-text-secondary font-medium leading-relaxed mb-5">{split.desc}</p>
                </div>
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  data-glisse-refraction="off"
                  onClick={() => navigate(`/rutinas/${split.slug}`)}
                  className="app-lg-news-pill w-full !min-h-[42px] !rounded-full !px-4 !text-[11px] sm:!text-xs !font-extrabold uppercase tracking-wider !text-accent inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <span className="truncate">Ver Rutina Día a Día</span>
                  <FaArrowRight className="text-[11px] shrink-0" />
                </Button>
              </div>
            ))}
          </div>
        </section>

        {/* CTA Banner */}
        <div className={`${glassCardClass} p-6 sm:p-10 text-center mb-10`}>
          <h2 className="text-xl sm:text-3xl font-black text-text-primary mb-2.5 text-balance">
            Apunta tus Pesos, Series y Récords con Sobrecarga Progresiva Automática
          </h2>
          <p className="text-xs sm:text-base text-text-secondary font-medium max-w-2xl mx-auto mb-6 text-pretty">
            Accede al catálogo completo con más de 300 ejercicios, temporizador inteligente de descanso, calculadora de 1RM integrada y mapa térmico muscular gratis en Pro Fitness Glass.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button
              type="button"
              variant="filled"
              tint="var(--color-accent)"
              data-glisse-refraction="off"
              onClick={() => navigate(isAuthenticated ? '/routines' : '/register')}
              className="app-lg-accent-cta w-full sm:w-auto !min-h-[48px] !rounded-full !px-7 !text-xs sm:!text-base !font-extrabold !text-[var(--btn-accent-text,#09090b)] inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <FaBolt className="shrink-0 text-xs sm:text-sm" />
              <span className="truncate">{isAuthenticated ? 'Ir a Mis Rutinas' : 'Empezar Gratis en Pro Fitness Glass'}</span>
              <FaArrowRight className="shrink-0 text-xs sm:text-sm" />
            </Button>
          </div>
        </div>
        {/* Espaciador inferior equilibrado: separación armónica con el resto de la web */}
        <PublicPageFooter />
      </main>
    </div>
  );
}
