/* frontend/src/pages/PublicExerciseDetailPage.jsx */
import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button } from 'glisse';
import {
  FaDumbbell,
  FaStopwatch,
  FaCircleCheck,
  FaTriangleExclamation,
  FaCalculator,
  FaLayerGroup,
  FaArrowRight,
  FaBolt,
  FaBookOpen,
  FaArrowTrendUp,
  FaCodeBranch,
  FaCircleQuestion,
} from 'react-icons/fa6';
import LiquidGlassBackButton from '../components/LiquidGlassBackButton';
import PublicPageFooter from '../components/PublicPageFooter';
import { PUBLIC_EXERCISES, PUBLIC_ROUTINES, findExerciseBySlug } from '../data/fitnessCatalog';
import useAppStore from '../store/useAppStore';

const BASE_URL = 'https://profitnessglass.es';

export default function PublicExerciseDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const exercise = findExerciseBySlug(slug);

  if (!exercise) {
    return (
      <div className="fixed inset-0 z-50 bg-bg-primary text-text-primary overflow-y-auto px-4 py-16 text-center flex flex-col items-center justify-center gap-4 custom-scrollbar">
        <Helmet>
          <title>Ejercicio no encontrado | Pro Fitness Glass</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="w-16 h-16 rounded-3xl flex items-center justify-center bg-amber-500/10 text-amber-500 border border-amber-500/20">
          <FaDumbbell className="text-3xl" />
        </div>
        <h1 className="text-2xl font-black text-text-primary">Ejercicio no encontrado</h1>
        <p className="text-text-secondary text-sm max-w-md">
          El ejercicio que buscas no existe o ha cambiado de ruta. Explora nuestra guía técnica completa.
        </p>
        <Link
          to="/ejercicios"
          className="px-6 py-2.5 rounded-full bg-accent text-accent-contrast font-bold text-xs shadow-md shadow-accent/20"
        >
          Ver todos los ejercicios
        </Link>
      </div>
    );
  }

  const canonicalUrl = `${BASE_URL}/ejercicios/${exercise.slug}`;
  const fullTitle = `${exercise.seoTitle} | Pro Fitness Glass`;
  const relatedExercises = (exercise.relatedSlugs || [])
    .map((s) => findExerciseBySlug(s))
    .filter(Boolean);
  const matchingRoutines = PUBLIC_ROUTINES.filter((r) =>
    r.schedule.some((day) => day.exercises.some((item) => item.slug === exercise.slug))
  );

  const faqItems =
    exercise.faqs && exercise.faqs.length > 0
      ? exercise.faqs
      : [
          {
            q: `¿Cuántas repeticiones y series hacer en ${exercise.shortName}?`,
            a: `Trabaja en un rango de ${exercise.idealReps}, dejando RIR 1-2 y descansando ${exercise.restTime} entre series.`,
          },
        ];

  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: exercise.name,
        description: exercise.seoDescription,
        inLanguage: 'es-ES',
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
        author: { '@type': 'Organization', name: 'Equipo Científico Pro Fitness Glass', url: BASE_URL },
        publisher: {
          '@type': 'Organization',
          name: 'Pro Fitness Glass',
          logo: { '@type': 'ImageObject', url: `${BASE_URL}/logo.webp` },
        },
      },
      {
        '@type': 'HowTo',
        name: `Cómo hacer ${exercise.name}`,
        description: exercise.seoDescription,
        supply: [{ '@type': 'HowToSupply', name: exercise.equipment }],
        step: exercise.technique.map((text, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          text,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqItems.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inicio', item: BASE_URL },
          { '@type': 'ListItem', position: 2, name: 'Ejercicios', item: `${BASE_URL}/ejercicios` },
          { '@type': 'ListItem', position: 3, name: exercise.shortName, item: canonicalUrl },
        ],
      },
    ],
  };

  const glassCardClass =
    'landing-liquid-glass app-lg-specular-card rounded-[24px] sm:rounded-[28px] border border-glass-border bg-bg-secondary/45';

  return (
    <div
      className="landing-page fixed inset-0 z-50 bg-bg-primary text-text-primary overflow-y-auto overflow-x-hidden custom-scrollbar"
      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
    >
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 32% at 50% 0%, var(--color-accent-transparent), transparent 72%)',
        }}
      />
      <Helmet>
        <title>{fullTitle}</title>
        <meta name="description" content={exercise.seoDescription} />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
        <link rel="canonical" href={canonicalUrl} />
        <link rel="alternate" hrefLang="es" href={canonicalUrl} />
        <link rel="alternate" hrefLang="x-default" href={canonicalUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={fullTitle} />
        <meta property="og:description" content={exercise.seoDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={`${BASE_URL}/og-preview.jpg`} />
        <script type="application/ld+json">{JSON.stringify(schemaGraph)}</script>
      </Helmet>

      <main
        className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pb-12"
        style={{
          paddingTop: 'calc(var(--safe-top, env(safe-area-inset-top, 0px)) + 1.25rem)',
          paddingBottom: 'calc(var(--safe-bottom, env(safe-area-inset-bottom, 0px)) + 2.5rem)',
        }}
      >

        <nav aria-label="Ruta de navegación" className="flex items-center justify-between gap-2 pb-5">
          <div className="flex items-center gap-2.5">
            <LiquidGlassBackButton
              size="md"
              onClick={() => navigate('/ejercicios')}
              data-glisse-refraction="off"
              ariaLabel="Todos los ejercicios"
              title="Todos los ejercicios"
            />
            <span className="text-xs sm:text-sm font-bold text-text-secondary">Todos los Ejercicios</span>
          </div>
          <Button
            type="button"
            variant="glass"
            size="sm"
            data-glisse-refraction="off"
            onClick={() => navigate('/calculadora-1rm')}
            className="app-lg-news-pill !min-h-[36px] !rounded-full !px-4 !text-xs !font-bold !text-accent inline-flex items-center gap-1.5"
          >
            <FaCalculator className="text-[11px] shrink-0" />
            <span>Calculadora 1RM</span>
          </Button>
        </nav>

        <header className="mb-6">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-black uppercase tracking-wider">
              {exercise.muscleGroup}
            </span>
            <span className="px-3 py-1 rounded-full bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs font-bold text-text-secondary">
              {exercise.difficulty}
            </span>
            <span className="px-3 py-1 rounded-full bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs font-bold text-text-secondary">
              {exercise.equipment}
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-text-primary tracking-tight leading-tight mb-3">
            {exercise.name}: Técnica, Músculos y Errores
          </h1>
          <p className="text-sm sm:text-base text-text-secondary font-medium leading-relaxed">
            {exercise.seoDescription}
          </p>
        </header>

        {exercise.quickAnswer && (
          <section className="p-5 sm:p-6 rounded-[24px] bg-accent/10 border border-accent/25 mb-6">
            <h2 className="text-sm font-black uppercase tracking-wider text-accent mb-2">
              Lo esencial en 10 segundos
            </h2>
            <p className="text-sm sm:text-base text-text-primary leading-relaxed font-medium">
              {exercise.quickAnswer}
            </p>
          </section>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
          <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10">
            <p className="text-[11px] font-black uppercase tracking-wider text-text-tertiary mb-1">Sinergistas</p>
            <p className="text-xs sm:text-sm font-bold text-text-primary">{exercise.secondaryMuscles}</p>
          </div>
          <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10">
            <p className="text-[11px] font-black uppercase tracking-wider text-text-tertiary mb-1">Rango Óptimo</p>
            <p className="text-xs sm:text-sm font-bold text-accent">{exercise.idealReps}</p>
          </div>
          <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10">
            <p className="text-[11px] font-black uppercase tracking-wider text-text-tertiary mb-1 flex items-center gap-1.5">
              <FaStopwatch className="text-accent text-xs shrink-0" />
              <span>Descanso Recomendado</span>
            </p>
            <p className="text-xs sm:text-sm font-bold text-text-primary">{exercise.restTime}</p>
          </div>
        </section>

        <section className="p-5 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 mb-6">
          <h2 className="text-lg sm:text-xl font-black text-text-primary mb-4 flex items-center gap-2">
            <FaCircleCheck className="text-emerald-400 shrink-0" />
            <span>Cómo hacer {exercise.shortName} paso a paso</span>
          </h2>
          <ol className="space-y-3 text-sm sm:text-base text-text-secondary font-medium">
            {exercise.technique.map((step, i) => (
              <li key={i} className="flex items-start gap-3 leading-relaxed">
                <span className="w-6 h-6 rounded-full bg-accent/15 text-accent flex items-center justify-center text-xs font-black shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        {exercise.biomechanicsGuide && exercise.biomechanicsGuide.length > 0 && (
          <section className="p-5 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 mb-6 space-y-3">
            <h2 className="text-lg sm:text-xl font-black text-text-primary flex items-center gap-2">
              <FaBookOpen className="text-sky-400 shrink-0" />
              <span>Biomecánica práctica y por qué funciona</span>
            </h2>
            {exercise.biomechanicsGuide.map((para, idx) => (
              <p key={idx} className="text-sm sm:text-base text-text-secondary leading-relaxed">
                {para}
              </p>
            ))}
          </section>
        )}

        <section className="p-5 sm:p-6 rounded-[24px] bg-red-500/10 border border-red-500/20 mb-6">
          <h2 className="text-base sm:text-lg font-black text-red-400 mb-3 flex items-center gap-2">
            <FaTriangleExclamation className="shrink-0" />
            <span>Errores más frecuentes y cómo corregirlos</span>
          </h2>
          {exercise.mistakesList && exercise.mistakesList.length > 0 ? (
            <div className="space-y-3">
              {exercise.mistakesList.map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-2xl bg-black/10 dark:bg-black/25 border border-red-500/15">
                  <p className="text-sm font-bold text-text-primary mb-1">
                    {idx + 1}. {item.mistake}
                  </p>
                  <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                    <strong className="text-emerald-400">Cómo corregirlo:</strong> {item.fix}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-text-secondary leading-relaxed">{exercise.commonMistake}</p>
          )}
        </section>

        {exercise.progressionProtocol && (
          <section className="p-5 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 mb-6 space-y-3">
            <h2 className="text-lg sm:text-xl font-black text-text-primary flex items-center gap-2">
              <FaArrowTrendUp className="text-emerald-400 shrink-0" />
              <span>Cómo progresar y calentar en {exercise.shortName}</span>
            </h2>
            <p className="text-sm sm:text-base text-text-secondary leading-relaxed">
              <strong className="text-text-primary">Aproximación recomendada:</strong> {exercise.progressionProtocol.warmup}
            </p>
            <p className="text-sm sm:text-base text-text-secondary leading-relaxed">
              <strong className="text-text-primary">Regla de progresión:</strong> {exercise.progressionProtocol.rule}
            </p>
            <p className="text-sm sm:text-base text-text-secondary leading-relaxed">
              <strong className="text-text-primary">Esfuerzo y descanso:</strong> {exercise.progressionProtocol.rirTarget}
            </p>
          </section>
        )}

        {exercise.variations && exercise.variations.length > 0 && (
          <section className="p-5 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 mb-6">
            <h2 className="text-lg sm:text-xl font-black text-text-primary mb-4 flex items-center gap-2">
              <FaCodeBranch className="text-purple-400 shrink-0" />
              <span>Variantes útiles si buscas alternativas</span>
            </h2>
            <div className="grid grid-cols-1 gap-3">
              {exercise.variations.map((v, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.03] border border-black/10 dark:border-white/10">
                  <p className="text-sm sm:text-base font-black text-text-primary mb-1">{v.name}</p>
                  <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">{v.whenToUse}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="p-5 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 mb-8">
          <h2 className="text-lg sm:text-xl font-black text-text-primary mb-4 flex items-center gap-2">
            <FaCircleQuestion className="text-accent shrink-0" />
            <span>Preguntas frecuentes sobre {exercise.shortName}</span>
          </h2>
          <div className="space-y-4">
            {faqItems.map((item, idx) => (
              <div key={idx} className="border-b last:border-b-0 border-black/10 dark:border-white/10 pb-3 last:pb-0">
                <h3 className="text-sm sm:text-base font-black text-text-primary mb-1">{item.q}</h3>
                <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {exercise.references && exercise.references.length > 0 && (
          <section className="p-5 rounded-2xl bg-black/5 dark:bg-white/[0.03] border border-black/10 dark:border-white/10 mb-8">
            <h2 className="text-sm font-black uppercase tracking-wider text-text-tertiary mb-2.5">
              Referencias científicas consultadas
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm text-text-secondary">
              {exercise.references.map((ref, idx) => (
                <li key={idx}>
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent hover:underline font-medium"
                  >
                    {ref.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {matchingRoutines.length > 0 && (
          <section className="mb-8">
            <h2 className="text-lg font-black text-text-primary mb-3 flex items-center gap-2">
              <FaLayerGroup className="text-purple-400 shrink-0" />
              <span>Rutinas donde se entrena {exercise.shortName}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchingRoutines.map((routine) => (
                <Link
                  key={routine.slug}
                  to={`/rutinas/${routine.slug}`}
                  className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 hover:border-accent/40 transition-colors flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="text-[11px] font-black text-purple-400 uppercase">{routine.days}</span>
                    <p className="text-sm font-black text-text-primary">{routine.shortName}</p>
                  </div>
                  <FaArrowRight className="text-accent text-xs shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {relatedExercises.length > 0 && (
          <section className="mb-8">
            <h2 className="text-lg font-black text-text-primary mb-3">Otros ejercicios relacionados</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {relatedExercises.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/ejercicios/${rel.slug}`}
                  className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 hover:border-accent/40 transition-colors"
                >
                  <span className="text-[10px] font-black uppercase text-accent">{rel.muscleGroup}</span>
                  <p className="text-sm font-black text-text-primary mt-0.5">{rel.shortName}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className={`${glassCardClass} p-6 sm:p-8 text-center mb-10`}>
          <h2 className="text-xl font-black text-text-primary mb-2 text-balance">
            Registra tus series de {exercise.shortName} gratis
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary mb-5 text-pretty">
            Calcula tu 1RM y aplica sobrecarga progresiva en cada sesión sin límites en Pro Fitness Glass.
          </p>
          <Button
            type="button"
            variant="filled"
            tint="var(--color-accent)"
            data-glisse-refraction="off"
            onClick={() => navigate(isAuthenticated ? '/routines' : '/register')}
            className="app-lg-accent-cta !min-h-[46px] !rounded-full !px-7 !text-xs sm:!text-sm !font-extrabold !text-[var(--btn-accent-text,#09090b)] inline-flex items-center gap-2"
          >
            <FaBolt className="text-xs shrink-0" />
            <span>{isAuthenticated ? 'Añadir a mis rutinas' : 'Empezar gratis ahora'}</span>
          </Button>
        </div>

        <PublicPageFooter />
      </main>
    </div>
  );
}
