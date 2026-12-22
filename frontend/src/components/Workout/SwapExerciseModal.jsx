/* frontend/src/components/Workout/SwapExerciseModal.jsx */
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Dumbbell,
  Info,
  Loader2,
  Repeat,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Button } from 'glisse';
import ModalPortal from '../ModalPortal';
import GlassSegmentedTabs from '../GlassSegmentedTabs';
import LiquidGlassBackButton, { LiquidGlassCloseButton } from '../LiquidGlassBackButton';
import useModalLock from '../../hooks/useModalLock';
import { swapExerciseWithAI } from '../../services/aiService';

const EQUIPMENT_ITEMS = [
  { value: 'any', label: 'Cualquiera' },
  { value: 'dumbbells', label: 'Mancuernas' },
  { value: 'bodyweight', label: 'Corporal' },
];

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const BACKEND_HOST =
  (API_BASE_URL.endsWith('/api') ? API_BASE_URL.slice(0, -4) : API_BASE_URL) ||
  'https://api.profitnessglass.es';

const resolveMedia = (path) => {
  if (!path) return null;
  if (path.startsWith('http') || path.startsWith('data:')) return path;
  return `${BACKEND_HOST}${path.startsWith('/') ? '' : '/'}${path}`;
};

export default function SwapExerciseModal({ exercise, onClose, onSelectAlternative, onOpenManualSearch }) {
  useModalLock(Boolean(exercise));

  const scrollBodyRef = useRef(null);
  const [equipment, setEquipment] = useState('any');
  const [showInfo, setShowInfo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alternatives, setAlternatives] = useState([]);
  const [cached, setCached] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
  }, [showInfo]);

  useEffect(() => {
    if (!exercise) return undefined;
    let active = true;
    setLoading(true);
    setError(null);
    setAlternatives([]);
    swapExerciseWithAI({
      exerciseId: exercise.exercise_list_id || exercise.id || null,
      exerciseName: exercise.name || '',
      muscleGroup: exercise.muscle_group || exercise.target || '',
      equipment,
    })
      .then((res) => {
        if (!active) return;
        setAlternatives(Array.isArray(res?.alternatives) ? res.alternatives : []);
        setCached(Boolean(res?.cached));
      })
      .catch((err) => {
        if (!active) return;
        const msg = err?.response?.data?.error || err?.message || 'No se pudieron obtener alternativas.';
        setError(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [exercise, equipment]);

  if (!exercise) return null;

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-t-[32px] sm:rounded-[28px] bg-bg-primary border border-glass-border shadow-2xl overflow-hidden pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-0 animate-[slide-up_0.25s_ease-out]"
        >
          {/* Tirador solo móvil */}
          <div className="w-11 h-1.5 bg-black/15 dark:bg-white/25 rounded-full mx-auto mt-3.5 sm:hidden shrink-0" />

          {/* Header */}
          <div className="px-5 py-4 border-b border-glass-border flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {showInfo ? (
                <LiquidGlassBackButton
                  size="md"
                  onClick={() => setShowInfo(false)}
                  data-glisse-refraction="off"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-accent text-accent-contrast flex items-center justify-center shadow-lg shadow-accent/20 shrink-0">
                  <Repeat size={19} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-base sm:text-lg font-bold leading-tight text-text-primary truncate">
                  {showInfo ? 'Sustituto rápido IA' : 'Máquina ocupada'}
                </h3>
                <p className="text-xs font-medium text-text-secondary truncate mt-0.5">
                  {showInfo ? 'Cómo funciona' : `Alternativas a ${exercise.name}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!showInfo && (
                <Button
                  type="button"
                  variant="glass"
                  size="md"
                  data-glisse-refraction="off"
                  onClick={() => setShowInfo(true)}
                  aria-label="Información del sustituto rápido"
                  icon={<Info size={18} strokeWidth={2.3} />}
                  className="app-lg-back-btn shrink-0"
                />
              )}
              <LiquidGlassCloseButton onClick={onClose} size="md" />
            </div>
          </div>

          {/* Body */}
          <div ref={scrollBodyRef} className="p-5 space-y-4 overflow-y-auto no-scrollbar flex-1">
            {showInfo ? (
              <div className="space-y-3 text-left">
                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-2.5">
                  <Sparkles size={17} className="text-accent shrink-0 mt-0.5" />
                  <p className="text-xs text-text-secondary leading-relaxed">
                    La IA busca <strong className="text-text-primary">3 ejercicios reales de tu catálogo</strong> (con vídeo e imagen) que trabajen el mismo músculo y patrón de movimiento.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-2.5">
                  <Zap size={17} className="text-emerald-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-text-secondary leading-relaxed">
                    <strong className="text-text-primary">Caché inteligente:</strong> cuando un ejercicio ya ha sido consultado recientemente, las alternativas salen al instante y <strong className="text-text-primary">no gastan tu cupo diario</strong>.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="filled"
                  tint="var(--color-accent)"
                  onClick={() => setShowInfo(false)}
                  className="w-full !rounded-2xl !py-3 !text-sm !font-black !text-[var(--btn-accent-text,#09090b)]"
                >
                  Volver a alternativas
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-text-secondary">
                    Equipo disponible ahora
                  </p>
                  <GlassSegmentedTabs
                    items={EQUIPMENT_ITEMS}
                    value={equipment}
                    onChange={setEquipment}
                    fullWidth
                    size="sm"
                    ariaLabel="Filtrar equipo para alternativa"
                  />
                </div>

                {cached && !loading && alternatives.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-[11px] font-bold">
                    <Zap size={12} /> Instantáneo · sin gastar créditos
                  </div>
                )}

                {loading ? (
                  <div className="py-10 flex flex-col items-center gap-2.5 text-text-secondary">
                    <Loader2 size={24} className="animate-spin text-accent" />
                    <span className="text-xs font-semibold">Buscando 3 equivalentes en el catálogo...</span>
                  </div>
                ) : error ? (
                  <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-start gap-2.5">
                    <AlertCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
                    <p className="text-xs text-red-500 leading-relaxed">{error}</p>
                  </div>
                ) : alternatives.length === 0 ? (
                  <div className="py-8 text-center text-xs text-text-secondary">
                    No encontramos alternativas automáticas. Usa la búsqueda manual de abajo.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {alternatives.map((alt) => {
                      const img = resolveMedia(alt.image_url_start);
                      return (
                        <div
                          key={alt.id}
                          className="p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-center gap-3"
                        >
                          <div className="w-14 h-14 rounded-xl bg-black/10 dark:bg-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                            {img ? (
                              <img src={img} alt={alt.name} className="w-full h-full object-cover" />
                            ) : (
                              <Dumbbell size={20} className="text-text-muted" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-extrabold text-text-primary leading-snug truncate">
                              {alt.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              {alt.muscle_group && (
                                <span className="text-[10px] font-bold text-text-secondary">
                                  {alt.muscle_group}
                                </span>
                              )}
                              {alt.equipment && (
                                <span className="px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[10px] font-bold text-text-secondary">
                                  {alt.equipment}
                                </span>
                              )}
                            </div>
                            {alt.reason && (
                              <p className="text-[11px] text-text-secondary leading-snug mt-1">
                                {alt.reason}
                              </p>
                            )}
                          </div>

                          <Button
                            type="button"
                            variant="filled"
                            tint="var(--color-accent)"
                            size="sm"
                            data-glisse-refraction="off"
                            onClick={() => onSelectAlternative(alt)}
                            className="!rounded-full !px-3.5 !py-1.5 !text-xs !font-black !shrink-0 !text-[var(--btn-accent-text,#09090b)]"
                          >
                            Usar
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <Button
                  type="button"
                  variant="glass"
                  data-glisse-refraction="off"
                  onClick={onOpenManualSearch}
                  icon={<Search size={15} />}
                  className="w-full !rounded-2xl !py-3 !text-xs !font-bold !text-text-primary"
                >
                  Buscar manualmente en el catálogo
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
