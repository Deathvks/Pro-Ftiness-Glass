/* frontend/src/components/CaffeineProtocolModal.jsx */
import React, { useMemo, useState } from 'react';
import { Coffee, X, Zap, AlertTriangle, ArrowRight, BookOpen, CheckCircle2, Sparkles } from 'lucide-react';
import ModalPortal from './ModalPortal';
import useModalLock from '../hooks/useModalLock';
import { CAFFEINE_PRESETS, calculateCaffeineDeloadPlan } from '../data/practicalGuides';

const TONE_CLASSES = {
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
  sky: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
};

const BADGE_CLASSES = {
  amber: 'bg-amber-500/20 text-amber-300',
  sky: 'bg-sky-500/20 text-sky-300',
  emerald: 'bg-emerald-500/20 text-emerald-300',
};

export default function CaffeineProtocolModal({ onClose, onOpenGuides, onOpenArticle }) {
  useModalLock();

  const [dailyMg, setDailyMg] = useState(200);
  const plan = useMemo(() => calculateCaffeineDeloadPlan(dailyMg), [dailyMg]);

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[115] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-bg-primary rounded-t-[28px] sm:rounded-[32px] ring-1 ring-black/10 dark:ring-white/15 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-[slide-up_0.25s_ease-out]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6 sm:py-5 border-b border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                <Coffee size={22} />
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-400">
                  <Sparkles size={11} />
                  Guía Científica · 7 Días
                </span>
                <h2 className="text-lg sm:text-xl font-black text-text-primary tracking-tight truncate">
                  Protocolo de Cafeína
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar guía de cafeína"
              className="p-2.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-text-primary transition-colors active:scale-95 shrink-0 cursor-pointer"
            >
              <X size={20} strokeWidth={2.5} />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 pb-[calc(1.5rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] space-y-5 custom-scrollbar">
            {/* Explanation */}
            <div className="rounded-2xl p-4 bg-black/5 dark:bg-white/[0.04] border border-black/5 dark:border-white/10 space-y-2">
              <p className="text-xs font-black uppercase tracking-wider text-amber-400">
                ¿Por qué ya no te hace efecto?
              </p>
              <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                Cuando tomas cafeína a diario, tu cerebro fabrica <strong className="text-text-primary">más receptores de cansancio</strong> para compensar. Pasar a 0 mg de golpe provoca dolor de cabeza y caída de marcas. La solución real es esta <strong className="text-text-primary">descarga escalonada de 7 días</strong>.
              </p>
            </div>

            {/* Interactive Calculator */}
            <div className="rounded-2xl p-4 sm:p-5 bg-black/5 dark:bg-white/[0.04] border border-amber-500/25 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-text-primary">
                    Calculadora de descarga (-50% cada 3 días)
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Elige tu dosis diaria actual o ajusta los miligramos:
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-black text-sm tabular-nums">
                  {plan.baseMg} mg/día
                </span>
              </div>

              {/* Presets */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CAFFEINE_PRESETS.map((preset) => {
                  const active = plan.baseMg === preset.mg;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setDailyMg(preset.mg)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer active:scale-95 ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-text-primary shadow-sm'
                          : 'bg-black/5 dark:bg-white/5 border-black/5 dark:border-white/10 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10'
                      }`}
                    >
                      <div className="text-xs font-black text-amber-400">{preset.shortLabel}</div>
                      <div className="text-[11px] font-bold truncate text-text-primary">{preset.label}</div>
                    </button>
                  );
                })}
              </div>

              {/* Slider + numeric input */}
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={40}
                  max={600}
                  step={10}
                  value={plan.baseMg}
                  onChange={(e) => setDailyMg(Number(e.target.value))}
                  aria-label="Miligramos diarios de cafeína"
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
                <div className="flex items-center gap-1 bg-bg-primary rounded-xl px-2.5 py-1.5 border border-black/10 dark:border-white/10 shrink-0">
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

              {/* 3-Step Protocol Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {plan.phases.map((phase) => (
                  <div
                    key={phase.id}
                    className={`rounded-2xl p-3.5 border ${TONE_CLASSES[phase.tone]} flex flex-col justify-between gap-2`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-black text-text-primary">{phase.days}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${BADGE_CLASSES[phase.tone]}`}>
                          {phase.badge}
                        </span>
                      </div>
                      <div className="text-2xl font-black tracking-tight text-text-primary tabular-nums">
                        {phase.targetMg} <span className="text-xs font-bold opacity-80">mg</span>
                      </div>
                      <div className="text-[11px] font-bold opacity-95">{phase.equivalent}</div>
                    </div>
                    <p className="text-[11px] text-text-secondary leading-snug">{phase.tip}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Extra reminders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl p-3.5 bg-red-500/10 border border-red-500/25 flex items-start gap-2.5">
                <AlertTriangle size={18} className="text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-black text-text-primary">Evita el error de cortar a 0</p>
                  <p className="text-[11px] text-text-secondary mt-0.5 leading-relaxed">
                    Dejarla de golpe genera dolor de cabeza y bajón de marcas. Reducir al 50% evita el síndrome de abstinencia.
                  </p>
                </div>
              </div>
              <div className="rounded-2xl p-3.5 bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5">
                <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-black text-text-primary">Controla intensidad y descanso</p>
                  <p className="text-[11px] text-text-secondary mt-0.5 leading-relaxed">
                    No uses estimulantes para tapar malos descansos entre bloques de fuerza: registra tus cargas reales.
                  </p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGuides?.();
                }}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border border-black/10 dark:border-white/10 text-xs sm:text-sm font-black text-text-primary transition-all active:scale-95 cursor-pointer"
              >
                <BookOpen size={16} className="text-accent" />
                <span>Ver todas las guías</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenArticle?.('ciclado-de-cafeina-protocolo-cientifico-receptores-adenosina');
                }}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-accent text-accent-contrast text-xs sm:text-sm font-black shadow-lg shadow-accent/25 hover:opacity-95 transition-all active:scale-95 cursor-pointer"
              >
                <Zap size={16} />
                <span>Artículo científico completo</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
