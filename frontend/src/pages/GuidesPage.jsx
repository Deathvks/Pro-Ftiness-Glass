/* frontend/src/pages/GuidesPage.jsx */
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button, Slider } from 'glisse';
import {
  FaMugHot,
  FaBolt,
  FaClock,
  FaArrowTrendUp,
  FaBookOpen,
  FaArrowRight,
  FaChevronRight,
  FaCircleCheck,
  FaWandMagicSparkles,
  FaNewspaper,
  FaLayerGroup,
  FaFlask,
} from 'react-icons/fa6';
import LiquidGlassBackButton from '../components/LiquidGlassBackButton';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import PublicPageFooter from '../components/PublicPageFooter';
import PublicToolsNavBar from '../components/PublicToolsNavBar';
import useAppStore from '../store/useAppStore';
import {
  CAFFEINE_PRESETS,
  PRACTICAL_GUIDES,
  calculateCaffeineDeloadPlan,
} from '../data/practicalGuides';

const GUIDE_CATEGORY_TABS = [
  { value: 'Todas', label: 'Todas', icon: FaLayerGroup },
  { value: 'Suplementación', label: 'Suplementos', icon: FaFlask },
  { value: 'Fuerza y Descanso', label: 'Fuerza', icon: FaClock },
];

const ACCENT_MAP = {
  amber: {
    pill: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    iconBg: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  },
  cyan: {
    pill: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    iconBg: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/25',
  },
  emerald: {
    pill: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    iconBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  },
  purple: {
    pill: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    iconBg: 'bg-purple-500/15 text-purple-400 border-purple-500/25',
  },
};

const PHASE_TONES = {
  amber: 'border-amber-500/30 bg-amber-500/[0.08]',
  sky: 'border-sky-500/30 bg-sky-500/[0.08]',
  emerald: 'border-emerald-500/30 bg-emerald-500/[0.08]',
};

const PHASE_BADGES = {
  amber: 'bg-amber-500/20 text-amber-400',
  sky: 'bg-sky-500/20 text-sky-400',
  emerald: 'bg-emerald-500/20 text-emerald-400',
};

const getGuideIcon = (id) => {
  switch (id) {
    case 'protocolo-cafeina':
      return FaMugHot;
    case 'creatina-hidratacion':
      return FaBolt;
    case 'tiempos-descanso':
      return FaClock;
    case 'semana-descarga':
      return FaArrowTrendUp;
    default:
      return FaBookOpen;
  }
};

export default function GuidesPage({ embedded = false, setView, onBack }) {
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);

  const [category, setCategory] = useState('Todas');
  const [dailyMg, setDailyMg] = useState(200);
  const [expandedId, setExpandedId] = useState('protocolo-cafeina');

  const deloadPlan = useMemo(() => calculateCaffeineDeloadPlan(dailyMg), [dailyMg]);

  const filteredGuides = useMemo(() => {
    if (category === 'Todas') return PRACTICAL_GUIDES;
    return PRACTICAL_GUIDES.filter((g) => g.category === category);
  }, [category]);

  const handleOpenArticle = (slug) => {
    if (!slug) return;
    navigate(`/noticias/${slug}`);
  };

  const handleInAppAction = (viewName) => {
    if (!viewName) return;
    if (!isAuthenticated) {
      navigate('/register');
      return;
    }
    if (setView) {
      setView(viewName);
      return;
    }
    navigate(`/${viewName}`);
  };

  const handleGoBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (setView) {
      setView('hub');
      return;
    }
    navigate(isAuthenticated ? '/hub' : '/');
  };

  const glassSurfaceClass =
    'landing-liquid-glass app-lg-specular-card rounded-[28px] border border-glass-border bg-bg-secondary/45';

  const content = (
    <div
      className={`w-full relative z-10 ${
        embedded
          ? 'px-4 py-5 pb-[calc(var(--safe-bottom)+96px)] max-w-5xl mx-auto'
          : 'min-h-full px-4 sm:px-6 py-6 max-w-6xl mx-auto'
      } flex flex-col gap-6 animate-[fade-in_0.35s_ease-out]`}
    >
      <Helmet>
        <title>Guías Prácticas de Cafeína, Creatina y Fuerza | Pro Fitness Glass</title>
        <meta
          name="description"
          content="Protocolo científico de descarga de cafeína en 7 días, dosis real de creatina, descansos entre bloques de fuerza y semanas de deload."
        />
        <link rel="canonical" href="https://profitnessglass.es/guias" />
      </Helmet>

      {/* Public Header when rendered standalone at /guias */}
      {!embedded && (
        <header className="flex flex-col gap-3.5 pt-1">
          <div className="flex items-center justify-between gap-2.5 w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <LiquidGlassBackButton
                size="md"
                onClick={handleGoBack}
                data-glisse-refraction="off"
                ariaLabel={isAuthenticated ? 'Volver al menú' : 'Volver al inicio'}
                title={isAuthenticated ? 'Volver al menú' : 'Volver al inicio'}
              />
              <Link
                to="/"
                className="inline-flex items-center gap-2 group cursor-pointer min-w-0"
                title="Pro Fitness Glass"
              >
                <img
                  src="/icons/icon-96.png"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/logo.webp';
                  }}
                  alt="Logo Pro Fitness Glass"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-contain shadow-xs ring-1 ring-black/10 dark:ring-white/10 shrink-0"
                />
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-black text-sm sm:text-base tracking-tight text-text-primary truncate">
                    Pro Fitness Glass
                  </span>
                  <span className="hidden xs:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Gratis
                  </span>
                </div>
              </Link>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {!isAuthenticated && (
                <Button
                  type="button"
                  variant="filled"
                  tint="var(--color-accent)"
                  size="sm"
                  data-glisse-refraction="off"
                  onClick={() => navigate('/register')}
                  className="app-lg-accent-cta !min-h-[36px] !rounded-full !px-4 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="sm:hidden">Empezar</span>
                  <span className="hidden sm:inline">Empezar Gratis</span>
                  <FaArrowRight size={11} />
                </Button>
              )}
            </div>
          </div>

          <PublicToolsNavBar active="guias" className="max-w-2xl" />
        </header>
      )}

      {/* Embedded Header Back Pill */}
      {embedded && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <LiquidGlassBackButton
              size="sm"
              onClick={handleGoBack}
              data-glisse-refraction="off"
              ariaLabel="Volver al menú"
            />
            <span className="text-xs font-extrabold text-text-secondary">Menú</span>
          </div>
          <Button
            type="button"
            variant="glass"
            size="sm"
            data-glisse-refraction="off"
            onClick={() => navigate('/noticias')}
            className="app-lg-news-pill !min-h-[34px] !rounded-full !px-3.5 !text-xs !font-bold !text-accent inline-flex items-center gap-1.5"
          >
            <FaNewspaper size={12} />
            <span>Todos los artículos</span>
          </Button>
        </div>
      )}

      {/* Intro */}
      <section className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] sm:text-xs font-black uppercase tracking-wider">
          <FaWandMagicSparkles size={11} />
          <span>Guías Científicas Prácticas</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black text-text-primary tracking-tight text-balance">
          Protocolo de Cafeína y Rendimiento
        </h1>
        <p className="text-xs sm:text-sm text-text-secondary max-w-2xl leading-relaxed text-pretty">
          Guías directas y aplicables al instante: descarga de cafeína en 7 días, dosis real de creatina, descansos entre bloques de fuerza y semanas de deload.
        </p>
      </section>

      {/* Hero Interactive Caffeine Deload Calculator */}
      <section className={`${glassSurfaceClass} p-4 sm:p-6 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <FaMugHot size={19} />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                Calculadora interactiva · 7 Días
              </span>
              <h2 className="text-base sm:text-xl font-black text-text-primary leading-tight">
                Protocolo de Descarga de Cafeína
              </h2>
            </div>
          </div>
          <span className="self-start sm:self-center px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-400 font-black text-xs sm:text-sm tabular-nums shrink-0">
            Tu dosis actual: {deloadPlan.baseMg} mg/día
          </span>
        </div>

        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed text-pretty">
          No dobles el scoop ni cortes a 0 mg de golpe: selecciona tu consumo actual para ver cuánto tomar cada 3 días y recuperar el efecto sin dolor de cabeza ni bajar marcas.
        </p>

        {/* Presets */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {CAFFEINE_PRESETS.map((preset) => {
            const isSelected = deloadPlan.baseMg === preset.mg;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setDailyMg(preset.mg)}
                className={`p-2.5 sm:p-3 rounded-2xl border text-left transition-all cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-400 shadow-sm'
                    : 'bg-black/5 dark:bg-white/[0.04] border-glass-border hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="text-xs font-black text-amber-400">{preset.shortLabel}</div>
                <div className="text-xs font-extrabold text-text-primary truncate">{preset.label}</div>
                <div className="text-[10px] text-text-muted truncate">{preset.detail}</div>
              </button>
            );
          })}
        </div>

        {/* Deslizante Glisse */}
        <div className="flex items-center gap-3 pt-1">
          <div className="flex-1 min-w-0 px-1">
            <Slider
              min={40}
              max={600}
              step={10}
              value={deloadPlan.baseMg}
              onValueChange={(nextVal) => setDailyMg(Math.round(nextVal))}
              aria-label="Miligramos diarios de cafeína"
              style={{ '--lg-fill': '#f59e0b', '--lg-ring': 'rgba(245, 158, 11, 0.42)' }}
            />
          </div>
          <div className="flex items-center gap-1 bg-bg-primary/85 rounded-xl px-2.5 py-2 border border-glass-border shrink-0">
            <input
              type="number"
              min={40}
              max={600}
              step={10}
              value={dailyMg}
              onChange={(e) => setDailyMg(e.target.value)}
              className="w-12 bg-transparent text-right text-xs font-black text-text-primary focus:outline-none tabular-nums"
            />
            <span className="text-[11px] font-bold text-text-muted">mg</span>
          </div>
        </div>

        {/* 3-phase breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {deloadPlan.phases.map((phase) => (
            <div
              key={phase.id}
              className={`rounded-2xl p-4 border ${PHASE_TONES[phase.tone]} flex flex-col justify-between gap-2`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-text-primary">{phase.days}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${PHASE_BADGES[phase.tone]}`}>
                    {phase.badge}
                  </span>
                </div>
                <div className="text-2xl font-black text-text-primary tabular-nums">
                  {phase.targetMg} <span className="text-xs font-bold text-text-secondary">mg/día</span>
                </div>
                <div className="text-[11px] font-bold text-text-primary/90">{phase.equivalent}</div>
              </div>
              <p className="text-[11px] text-text-secondary leading-relaxed">{phase.tip}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <Button
            type="button"
            variant="filled"
            tint="var(--color-accent)"
            data-glisse-refraction="off"
            onClick={() => handleOpenArticle('ciclado-de-cafeina-protocolo-cientifico-receptores-adenosina')}
            className="app-lg-accent-cta !min-h-[42px] !rounded-full !px-5 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] inline-flex items-center gap-2"
          >
            <FaBookOpen size={12} />
            <span>Leer artículo completo de cafeína</span>
            <FaArrowRight size={11} />
          </Button>
          <Button
            type="button"
            variant="glass"
            data-glisse-refraction="off"
            onClick={() => handleOpenArticle('cafeina-preentreno-dosis-milimetrica-rendimiento-fuerza')}
            className="app-lg-news-pill !min-h-[42px] !rounded-full !px-4 !text-xs !font-bold !text-text-primary inline-flex items-center gap-1.5"
          >
            <span>Dosis exacta por peso (mg/kg)</span>
            <FaChevronRight size={11} />
          </Button>
        </div>
      </section>

      {/* Pestañas deslizantes Glisse (TabBar) */}
      <div className="py-1">
        <GlassSegmentedTabs
          scrollable
          preset="filters"
          size="lg"
          ariaLabel="Categorías de guías prácticas"
          value={category}
          onChange={setCategory}
          items={GUIDE_CATEGORY_TABS}
        />
      </div>

      {/* Responsive Guides Grid (Liquid Glass ligero sin backdrop-blur por tarjeta) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredGuides.map((guide) => {
          const Icon = getGuideIcon(guide.id);
          const styles = ACCENT_MAP[guide.accent] || ACCENT_MAP.amber;
          const isExpanded = expandedId === guide.id;

          return (
            <article
              key={guide.id}
              className={`${glassSurfaceClass} p-5 flex flex-col justify-between gap-4`}
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${styles.iconBg}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${styles.pill}`}>
                        {guide.badge}
                      </span>
                      <span className="text-[11px] font-bold text-text-muted">
                        {guide.category} · {guide.readTime}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-text-primary leading-snug text-balance">
                      {guide.title}
                    </h3>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-text-secondary leading-relaxed text-pretty">
                  {guide.summary}
                </p>

                {/* Steps */}
                <div className="space-y-2 pt-1">
                  {(isExpanded ? guide.steps : guide.steps.slice(0, 2)).map((step, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl p-3 bg-black/5 dark:bg-white/[0.04] border border-glass-border"
                    >
                      <p className="text-xs font-extrabold text-text-primary">{step.title}</p>
                      <p className="text-[11px] sm:text-xs text-text-secondary mt-0.5 leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  ))}
                </div>

                {guide.steps.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : guide.id)}
                    className="text-xs font-black text-accent hover:underline cursor-pointer"
                  >
                    {isExpanded ? 'Ver menos pasos' : `Ver los ${guide.steps.length} pasos completos`}
                  </button>
                )}

                {/* Rules */}
                {isExpanded && Array.isArray(guide.keyRules) && (
                  <div className="rounded-2xl p-3 bg-emerald-500/10 border border-emerald-500/20 space-y-1.5">
                    {guide.keyRules.map((rule, rIdx) => (
                      <div key={rIdx} className="flex items-start gap-2 text-[11px] sm:text-xs text-text-primary">
                        <FaCircleCheck size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span>{rule}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-glass-border/60">
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  data-glisse-refraction="off"
                  onClick={() => handleOpenArticle(guide.articleSlug)}
                  className="app-lg-news-pill flex-1 min-w-[160px] !min-h-[40px] !rounded-full !px-4 !text-xs !font-bold !text-text-primary inline-flex items-center justify-center gap-1.5"
                >
                  <FaBookOpen size={12} className="text-accent shrink-0" />
                  <span className="truncate">Artículo científico</span>
                </Button>
                {guide.inAppAction && (
                  <Button
                    type="button"
                    variant="filled"
                    tint="var(--color-accent)"
                    size="sm"
                    data-glisse-refraction="off"
                    onClick={() => handleInAppAction(guide.inAppAction.view)}
                    className="app-lg-accent-cta !min-h-[40px] !rounded-full !px-4 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] inline-flex items-center gap-1.5"
                  >
                    <span>{guide.inAppAction.label}</span>
                    <FaArrowRight size={11} />
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {!embedded && <PublicPageFooter />}
    </div>
  );

  if (embedded) {
    return <div className="landing-page">{content}</div>;
  }

  return (
    <div
      className="landing-page fixed inset-0 z-50 bg-bg-primary overflow-y-auto overflow-x-hidden custom-scrollbar"
      style={{
        WebkitOverflowScrolling: 'touch',
        touchAction: 'pan-y',
        paddingTop: 'var(--safe-top, env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(var(--safe-bottom, env(safe-area-inset-bottom, 0px)) + 2rem)',
      }}
    >
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 32% at 50% 0%, rgba(245, 158, 11, 0.08), transparent 72%)',
        }}
      />
      {content}
    </div>
  );
}
