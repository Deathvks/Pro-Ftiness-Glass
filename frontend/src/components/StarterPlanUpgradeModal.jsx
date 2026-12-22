/* frontend/src/components/StarterPlanUpgradeModal.jsx */
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Dumbbell, MessageCircle, PlayCircle, Sparkles, Timer } from 'lucide-react';
import { Button } from 'glisse';
import ModalPortal from './ModalPortal';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import useModalLock from '../hooks/useModalLock';
import useAppStore from '../store/useAppStore';
import { ackStarterUpgrade, getStarterUpgradeStatus } from '../services/routineService';

const GOAL_LABELS = {
  gain: 'ganar masa muscular',
  lose: 'perder grasa',
  recomp: 'recomposición corporal',
  maintain: 'mantenerte en forma y salud',
};

export default function StarterPlanUpgradeModal({ onNavigateRoutines, onOpenAI, onNavigateAsesoria, blocked = false }) {
  const userId = useAppStore((s) => s.userProfile?.id);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  const visible = Boolean(status?.pending) && !blocked;
  useModalLock(visible);

  useEffect(() => {
    if (!userId) {
      setStatus(null);
      return undefined;
    }
    let cancelled = false;
    getStarterUpgradeStatus()
      .then((res) => {
        if (!cancelled && res?.pending) {
          setStatus(res);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!visible) return null;

  const handleAction = async (next) => {
    if (busy) return;
    setBusy(true);
    try {
      await ackStarterUpgrade().catch(() => {});
      await useAppStore.getState().refreshRoutines?.().catch?.(() => {});
    } finally {
      setStatus(null);
      setBusy(false);
    }
    if (next === 'routines' && onNavigateRoutines) onNavigateRoutines();
    if (next === 'ai' && onOpenAI) onOpenAI();
    if (next === 'asesoria' && onNavigateAsesoria) onNavigateAsesoria();
  };

  const goalText = GOAL_LABELS[status?.goal] || 'tu objetivo';

  return (
    <ModalPortal onClose={() => handleAction('close')}>
      <div
        onClick={() => handleAction('close')}
        className="fixed inset-0 z-[140] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-bg-primary rounded-t-[28px] sm:rounded-[28px] p-5 pb-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:p-6 max-w-md w-full shadow-2xl border border-glass-border max-h-[88vh] overflow-y-auto custom-scrollbar text-left"
        >
          {/* Tirador visual solo en móvil */}
          <div className="sm:hidden w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25 mx-auto mb-3.5" />

          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
                <Dumbbell size={22} />
              </span>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-accent">
                  <CheckCircle2 size={11} /> Plan Inicial mejorado
                </span>
                <h2 className="text-lg sm:text-xl font-black text-text-primary leading-tight mt-0.5">
                  Actualizamos tus 3 rutinas
                </h2>
              </div>
            </div>
            <LiquidGlassCloseButton
              onClick={() => handleAction('close')}
              ariaLabel="Cerrar"
              className="shrink-0"
            />
          </div>

          <p className="text-sm text-text-secondary leading-relaxed">
            Hemos revisado a conciencia tu plan de inicio para <span className="font-bold text-text-primary">{goalText}</span> y lo hemos sustituido por una programación más equilibrada, segura e inteligente.
          </p>

          <div className="mt-4 space-y-2.5">
            <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border">
              <PlayCircle size={18} className="text-accent shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-text-primary">Vídeos e imágenes en cada ejercicio</p>
                <p className="text-[11px] text-text-secondary leading-snug mt-0.5">
                  Ahora todos los ejercicios están vinculados al catálogo con demostración visual y notas de técnica.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border">
              <Timer size={18} className="text-sky-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-text-primary">Descansos y selección más inteligente</p>
                <p className="text-[11px] text-text-secondary leading-snug mt-0.5">
                  Ajustamos series, repeticiones y descansos reales según cada ejercicio, sin movimientos avanzados innecesarios.
                </p>
              </div>
            </div>
          </div>

          {Array.isArray(status?.routineNames) && status.routineNames.length > 0 && (
            <div className="mt-3.5 px-3 py-2.5 rounded-2xl bg-accent/[0.06] border border-accent/15">
              <p className="text-[10px] font-black uppercase tracking-wider text-accent mb-1">
                Tus rutinas actualizadas
              </p>
              <ul className="space-y-0.5">
                {status.routineNames.map((name) => (
                  <li key={name} className="text-xs font-bold text-text-primary truncate">
                    • {name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recomendación IA + Entrenador Personal */}
          <div className="mt-4 space-y-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction('ai')}
              className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-violet-500/10 hover:bg-violet-500/15 border border-violet-500/20 text-left transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-violet-500/20 text-violet-500 flex items-center justify-center shrink-0">
                <Sparkles size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-text-primary">¿Quieres algo aún más tuyo? Créala con IA</p>
                <p className="text-[11px] text-text-secondary">Genera una rutina según tu equipo, días y nivel.</p>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction('asesoria')}
              className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/20 text-left transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
                <MessageCircle size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-text-primary">¿Tienes dudas o no sabes continuar?</p>
                <p className="text-[11px] text-text-secondary">Habla directamente con el entrenador personal.</p>
              </div>
            </button>
          </div>

          <div className="mt-5">
            <Button
              type="button"
              variant="filled"
              tint="var(--color-accent)"
              disabled={busy}
              onClick={() => handleAction('routines')}
              className="w-full !rounded-2xl !py-3 !text-sm !font-black !text-[var(--btn-accent-text,#09090b)]"
            >
              {busy ? 'Actualizando…' : 'Aceptar y ver mis rutinas'}
            </Button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
