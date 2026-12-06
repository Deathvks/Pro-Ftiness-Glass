/* frontend/src/pages/GuidesPage.jsx */
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  Coffee,
  Zap,
  Clock,
  TrendingUp,
  BookOpen,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Sparkles,
  Calculator,
  Dumbbell,
  Utensils,
  Newspaper,
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import PublicPageFooter from '../components/PublicPageFooter';
import MaintenanceNoticeBanner from '../components/MaintenanceNoticeBanner';
import useAppStore from '../store/useAppStore';
import {
  CAFFEINE_PRESETS,
  PRACTICAL_GUIDES,
  calculateCaffeineDeloadPlan,
} from '../data/practicalGuides';

const GUIDE_CATEGORIES = ['Todas', 'Suplementación', 'Fuerza y Descanso'];

const ACCENT_MAP = {
  amber: {
    pill: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    iconBg: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    ring: 'ring-amber-500/25',
  },
  cyan: {
    pill: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    iconBg: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/25',
    ring: 'ring-cyan-500/25',
  },
  emerald: {
    pill: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    iconBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    ring: 'ring-emerald-500/25',
  },
  purple: {
    pill: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    iconBg: 'bg-purple-500/15 text-purple-400 border-purple-500/25',
    ring: 'ring-purple-500/25',
  },
};

const PHASE_TONES = {
  amber: 'border-amber-500/30 bg-amber-500/10',
  sky: 'border-sky-500/30 bg-sky-500/10',
  emerald: 'border-emerald-500/30 bg-emerald-500/10',
};

const PHASE_BADGES = {
  amber: 'bg-amber-500/20 text-amber-400',
  sky: 'bg-sky-500/20 text-sky-400',
  emerald: 'bg-emerald-500/20 text-emerald-400',
};

const getGuideIcon = (id) => {
  switch (id) {
    case 'protocolo-cafeina':
      return Coffee;
    case 'creatina-hidratacion':
      return Zap;
    case 'tiempos-descanso':
      return Clock;
    case 'semana-descarga':
      return TrendingUp;
    default:
      return BookOpen;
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

  const content = (
    <div className={`w-full ${embedded ? 'px-4 py-5 pb-[calc(var(--safe-bottom)+96px)] max-w-5xl mx-auto' : 'min-h-full px-4 sm:px-6 py-6 max-w-6xl mx-auto'} flex flex-col gap-6 animate-[fade-in_0.35s_ease-out]`}>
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
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Gratis
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={handleGoBack}
                className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ring-1 ring-black/10 dark:ring-white/10 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors text-xs font-bold text-text-secondary hover:text-text-primary active:scale-95"
              >
                <ChevronLeft size={14} className="text-accent" />
                <span>{isAuthenticated ? 'Menú' : 'Inicio'}</span>
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-accent text-accent-contrast text-xs font-black shadow-md shadow-accent/25 hover:opacity-90 active:scale-95 transition-all"
                >
                  <span>Empezar Gratis</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          </div>

          <MaintenanceNoticeBanner className="rounded-2xl" />

          <nav
            aria-label="Herramientas públicas"
            className="grid grid-cols-4 gap-1 sm:gap-1.5 p-1 rounded-2xl bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 backdrop-blur-xl max-w-xl w-full overflow-hidden"
          >
            <Link
              to="/calculadora-1rm"
              className="flex items-center justify-center gap-1 py-1.5 px-1 sm:px-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-text-secondary hover:text-text-primary text-[11px] sm:text-xs font-bold transition-colors min-w-0"
            >
              <Calculator size={12} className="text-accent shrink-0" />
              <span className="truncate">1RM</span>
            </Link>
            <Link
              to="/calculadora-calorias-macros"
              className="flex items-center justify-center gap-1 py-1.5 px-1 sm:px-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-text-secondary hover:text-text-primary text-[11px] sm:text-xs font-bold transition-colors min-w-0"
            >
              <Utensils size={12} className="text-emerald-400 shrink-0" />
              <span className="truncate">Macros</span>
            </Link>
            <Link
              to="/ejercicios"
              className="flex items-center justify-center gap-1 py-1.5 px-1 sm:px-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-text-secondary hover:text-text-primary text-[11px] sm:text-xs font-bold transition-colors min-w-0"
            >
              <Dumbbell size={12} className="text-blue-400 shrink-0" />
              <span className="truncate">Ejercicios</span>
            </Link>
            <Link
              to="/noticias"
              className="flex items-center justify-center gap-1 py-1.5 px-1 sm:px-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-text-secondary hover:text-text-primary text-[11px] sm:text-xs font-bold transition-colors min-w-0"
            >
              <Newspaper size={12} className="text-purple-400 shrink-0" />
              <span className="truncate">Noticias</span>
            </Link>
          </nav>
        </header>
      )}

      {/* Embedded Header Back Pill */}
      {embedded && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 ring-1 ring-black/10 dark:ring-white/10 text-xs font-bold text-text-secondary hover:text-text-primary transition-colors active:scale-95 cursor-pointer"
          >
            <ChevronLeft size={14} className="text-accent" />
            <span>Menú</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/noticias')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent/15 text-accent text-xs font-black hover:bg-accent/25 transition-colors active:scale-95 cursor-pointer"
          >
            <Newspaper size={13} />
            <span>Todos los artículos</span>
          </button>
        </div>
      )}

      {/* Intro */}
      <section className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] sm:text-xs font-black uppercase tracking-wider">
          <Sparkles size={12} />
          <span>Guías Científicas Prácticas</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight">
          Protocolo de Cafeína y Rendimiento
        </h1>
        <p className="text-xs sm:text-sm text-text-secondary max-w-2xl leading-relaxed">
          Guías directas y aplicables al instante: descarga de cafeína en 7 días, dosis real de creatina, descansos entre bloques de fuerza y deload.
        </p>
      </section>

      {/* Hero Interactive Caffeine Deload Calculator */}
      <GlassCard className="glass p-4 sm:p-6 rounded-[28px] border-none ring-1 ring-amber-500/30 bg-gradient-to-br from-amber-500/[0.08] via-transparent to-emerald-500/[0.04] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Coffee size={22} />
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

        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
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
                className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-400 shadow-sm'
                    : 'bg-black/5 dark:bg-white/[0.04] border-black/10 dark:border-white/10 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="text-xs font-black text-amber-400">{preset.shortLabel}</div>
                <div className="text-xs font-extrabold text-text-primary truncate">{preset.label}</div>
                <div className="text-[10px] text-text-muted truncate">{preset.detail}</div>
              </button>
            );
          })}
        </div>

        {/* Slider */}
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={40}
            max={600}
            step={10}
            value={deloadPlan.baseMg}
            onChange={(e) => setDailyMg(Number(e.target.value))}
            aria-label="Miligramos diarios de cafeína"
            className="flex-1 accent-amber-400 cursor-pointer"
          />
          <div className="flex items-center gap-1 bg-bg-primary/80 rounded-xl px-2.5 py-1.5 border border-black/10 dark:border-white/10 shrink-0">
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
          <button
            type="button"
            onClick={() => handleOpenArticle('ciclado-de-cafeina-protocolo-cientifico-receptores-adenosina')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-accent-contrast text-xs font-black shadow-md shadow-accent/20 hover:opacity-95 active:scale-95 transition-all cursor-pointer"
          >
            <BookOpen size={14} />
            <span>Leer artículo completo de cafeína</span>
            <ArrowRight size={13} />
          </button>
          <button
            type="button"
            onClick={() => handleOpenArticle('cafeina-preentreno-dosis-milimetrica-rendimiento-fuerza')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-black/10 dark:border-white/10 text-xs font-bold text-text-primary active:scale-95 transition-all cursor-pointer"
          >
            <span>Dosis exacta por peso (mg/kg)</span>
            <ChevronRight size={13} />
          </button>
        </div>
      </GlassCard>

      {/* Filter Bar (single-line scrollable on mobile) */}
      <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 scrollbar-none md:flex-wrap">
        {GUIDE_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-black transition-all cursor-pointer active:scale-95 ${
                active
                  ? 'bg-accent text-accent-contrast shadow-md shadow-accent/20'
                  : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary border border-black/10 dark:border-white/10'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Responsive Guides Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredGuides.map((guide) => {
          const Icon = getGuideIcon(guide.id);
          const styles = ACCENT_MAP[guide.accent] || ACCENT_MAP.amber;
          const isExpanded = expandedId === guide.id;

          return (
            <GlassCard
              key={guide.id}
              className={`glass p-5 rounded-[26px] border-none ring-1 ${styles.ring} flex flex-col justify-between gap-4`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${styles.iconBg}`}>
                      <Icon size={20} />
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
                      <h3 className="text-base sm:text-lg font-black text-text-primary leading-snug">
                        {guide.title}
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                  {guide.summary}
                </p>

                {/* Steps */}
                <div className="space-y-2 pt-1">
                  {(isExpanded ? guide.steps : guide.steps.slice(0, 2)).map((step, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl p-3 bg-black/5 dark:bg-white/[0.04] border border-black/5 dark:border-white/5"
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
                        <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span>{rule}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-black/5 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => handleOpenArticle(guide.articleSlug)}
                  className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-black/10 dark:border-white/10 text-xs font-bold text-text-primary transition-all active:scale-95 cursor-pointer"
                >
                  <BookOpen size={14} className="text-accent shrink-0" />
                  <span className="truncate">Artículo científico</span>
                </button>
                {guide.inAppAction && (
                  <button
                    type="button"
                    onClick={() => handleInAppAction(guide.inAppAction.view)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-accent/15 hover:bg-accent/25 text-accent text-xs font-black transition-all active:scale-95 cursor-pointer"
                  >
                    <span>{guide.inAppAction.label}</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </GlassCard>
          );
        })}
      </div>

      {!embedded && <PublicPageFooter />}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-bg-primary overflow-y-auto overflow-x-hidden custom-scrollbar"
      style={{
        WebkitOverflowScrolling: 'touch',
        touchAction: 'pan-y',
        paddingTop: 'var(--safe-top, env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(var(--safe-bottom, env(safe-area-inset-bottom, 0px)) + 2rem)',
      }}
    >
      {content}
    </div>
  );
}
