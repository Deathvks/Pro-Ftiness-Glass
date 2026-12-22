/* frontend/src/components/RoutineAIGeneratorModal.jsx */
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Dumbbell,
  Info,
  Loader2,
  PlayCircle,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Wand2,
  Zap,
} from 'lucide-react';
import { Button } from 'glisse';
import ModalPortal from './ModalPortal';
import GlassSegmentedTabs from './GlassSegmentedTabs';
import LiquidGlassBackButton, { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import { generateRoutineWithAI } from '../services/aiService';
import useAppStore from '../store/useAppStore';
import useModalLock from '../hooks/useModalLock';

const LEVEL_ITEMS = [
  { value: 'principiante', label: 'Principiante' },
  { value: 'intermedio', label: 'Intermedio' },
  { value: 'avanzado', label: 'Avanzado' },
];

const EQUIPMENT_ITEMS = [
  { value: 'gym', label: 'Gimnasio' },
  { value: 'dumbbells', label: 'Mancuernas' },
  { value: 'bodyweight', label: 'Corporal' },
];

const DURATION_ITEMS = [
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '60 min' },
  { value: '75', label: '75 min' },
];

const FOCUS_OPTIONS = [
  'Full Body',
  'Pecho',
  'Espalda',
  'Pierna',
  'Hombros',
  'Brazos',
  'Glúteo',
  'Core',
];

const RoutineAIGeneratorModal = ({ isOpen, onClose, onGenerate }) => {
  useModalLock(isOpen);

  const userProfile = useAppStore((state) => state.userProfile);
  const isAdmin = userProfile?.role === 'admin';

  const scrollBodyRef = useRef(null);
  const [showInfo, setShowInfo] = useState(false);
  const [level, setLevel] = useState('intermedio');
  const [equipment, setEquipment] = useState('gym');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [focus, setFocus] = useState([]);
  const [userPrompt, setUserPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const [remainingUses, setRemainingUses] = useState(() => {
    const saved = localStorage.getItem('ai_remaining_uses');
    return saved !== null ? parseInt(saved, 10) : null;
  });

  const [dailyLimit, setDailyLimit] = useState(() => {
    const saved = localStorage.getItem('ai_daily_limit');
    return saved !== null ? parseInt(saved, 10) : null;
  });

  useEffect(() => {
    if (!isOpen) {
      setShowInfo(false);
      return;
    }
    const lastDate = localStorage.getItem('ai_last_date');
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
    if (lastDate && lastDate !== today) {
      localStorage.removeItem('ai_remaining_uses');
      localStorage.removeItem('ai_daily_limit');
      setRemainingUses(null);
      setDailyLimit(null);
      setError(null);
    }
    localStorage.setItem('ai_last_date', today);
  }, [isOpen]);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [showInfo, isOpen]);

  if (!isOpen) return null;

  const isLimitReached =
    !isAdmin && (remainingUses === 0 || (error && error.toLowerCase().includes('agotado')));

  const canSubmit = !isLoading && !isLimitReached && (focus.length > 0 || userPrompt.trim().length >= 3);

  const toggleFocus = (item) => {
    setFocus((prev) => {
      if (item === 'Full Body') {
        return prev.includes('Full Body') ? [] : ['Full Body'];
      }
      const withoutFull = prev.filter((x) => x !== 'Full Body');
      return withoutFull.includes(item)
        ? withoutFull.filter((x) => x !== item)
        : [...withoutFull, item];
    });
  };

  const handleGenerate = async () => {
    if (!canSubmit) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await generateRoutineWithAI({
        prompt: userPrompt.trim(),
        level,
        equipment,
        durationMinutes,
        focus,
      });

      if (res.remaining !== undefined) setRemainingUses(res.remaining);
      if (res.limit !== undefined) setDailyLimit(res.limit);

      const generated = res?.routine;
      if (!generated || !Array.isArray(generated.exercises) || generated.exercises.length === 0) {
        throw new Error('La IA no devolvió ejercicios válidos. Intenta concretar un poco más.');
      }

      const formattedRoutine = {
        ...generated,
        exercises: generated.exercises.map((ex, idx) => ({
          ...ex,
          tempId: `temp_ai_${Date.now()}_${idx}`,
          exercise_list_id: ex.exercise_list_id || ex.id,
          sets: Number(ex.sets) || 3,
          reps: String(ex.reps || '10-12'),
          rest_seconds: Number(ex.rest_seconds) || 90,
          exercise_order: idx,
        })),
      };

      onGenerate(formattedRoutine);
      onClose();
      setUserPrompt('');
      setFocus([]);
    } catch (err) {
      const data = err?.response?.data || {};
      const errorMsg = data.error || err?.message || 'Error al generar la rutina.';
      setError(errorMsg);
      if (data.remaining !== undefined) setRemainingUses(data.remaining);
      if (data.limit !== undefined) setDailyLimit(data.limit);
      if (!isAdmin && (errorMsg.includes('agotado') || errorMsg.includes('Límite'))) {
        setRemainingUses(0);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]"
        onClick={!isLoading ? onClose : undefined}
      >
        <div
          className="w-full max-w-lg mt-auto sm:mt-0 pb-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-0 rounded-t-[32px] rounded-b-none sm:rounded-[32px] shadow-2xl flex flex-col max-h-[90vh] border border-glass-border bg-bg-primary animate-[slide-up_0.3s_ease-out] sm:animate-[scale-in_0.3s_ease-out]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drag handle solo móvil */}
          <div className="w-12 h-1.5 bg-black/10 dark:bg-white/20 rounded-full mx-auto mt-3.5 sm:hidden shrink-0" />

          {/* Header */}
          <div className="px-5 py-4 border-b border-glass-border flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {showInfo ? (
                <LiquidGlassBackButton
                  onClick={() => setShowInfo(false)}
                  size="md"
                  ariaLabel="Volver"
                  title="Volver"
                  data-glisse-refraction="off"
                />
              ) : (
                <div className="p-2 rounded-xl bg-accent text-accent-contrast shadow-lg shadow-accent/20 shrink-0">
                  <Wand2 className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg font-bold leading-tight text-text-primary truncate">
                  {showInfo ? 'Cómo funciona la IA' : 'Generar con IA'}
                </h2>
                <span className="text-xs font-medium text-text-secondary block truncate mt-0.5">
                  {showInfo ? 'Todo lo que debes saber' : 'Adaptada a tu perfil'}
                </span>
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
                  aria-label="Información sobre cómo funciona la IA"
                  title="Cómo funciona la IA"
                  icon={<Info size={18} strokeWidth={2.3} />}
                  className="app-lg-back-btn shrink-0"
                />
              )}
              <LiquidGlassCloseButton onClick={onClose} disabled={isLoading} size="md" />
            </div>
          </div>

          {/* Body scrollable sin barra visible */}
          <div ref={scrollBodyRef} className="p-5 space-y-4 overflow-y-auto no-scrollbar">
            {showInfo ? (
              <div className="space-y-3 text-left">
                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-3">
                  <UserCheck size={18} className="text-accent shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">Tiene en cuenta tu perfil real</h3>
                    <p className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5">
                      Usa automáticamente tu objetivo (ganar masa, perder grasa, recomp o salud), edad, sexo, peso, el nivel/equipo/tiempo que elijas y tus entrenamientos de los últimos 7 días para evitar repetir fatiga reciente.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-3">
                  <PlayCircle size={18} className="text-sky-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">100% ejercicios reales con vídeo</h3>
                    <p className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5">
                      Solo selecciona ejercicios existentes en el catálogo de Pro Fitness Glass por ID numérico: nunca inventa ejercicios fantasma y cada uno incluye su vídeo, imagen y pista de técnica.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-3">
                  <Dumbbell size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">Reglas reales de entrenamiento</h3>
                    <p className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5">
                      Ordena básicos compuestos primero y aislamiento/core al final; aplica descansos acordes a la demanda (120–150 s pesados, 90 s moderados, 45–60 s accesorios); evita duplicados y movimientos avanzados si marcas nivel principiante.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-3">
                  <Clock size={18} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">Consejos y límites</h3>
                    <ul className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5 space-y-1">
                      <li>• Indica molestias o máquinas que no tienes en el cuadro de texto libre.</li>
                      <li>• Genera <strong>1 sesión por consulta</strong> (entre 4 y 8 ejercicios según duración).</li>
                      <li>• Tienes hasta <strong>5 consultas diarias</strong> (recarga a medianoche, espera de 30 s entre envíos).</li>
                    </ul>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
                  <ShieldAlert size={18} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-black text-text-primary">Seguridad y entrenador personal</h3>
                    <p className="text-[11.5px] text-text-secondary leading-relaxed mt-0.5">
                      La IA es una herramienta orientativa y no sustituye una valoración médica ni el seguimiento de un entrenador personal. Si tienes lesiones o buscas un plan semanal a medida, escríbenos en <strong>Asesoría</strong>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowInfo(false)}
                  className="w-full py-3 rounded-2xl font-black text-sm bg-accent text-bg-secondary hover:opacity-95 transition-opacity cursor-pointer"
                >
                  Entendido, crear mi rutina
                </button>
              </div>
            ) : (
              <>
                {isAdmin && (
                  <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-bold flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                    <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      <Sparkles size={13} className="shrink-0" />
                      <span>Modo Admin Activo</span>
                    </div>
                    <span className="bg-purple-500/20 px-2 py-0.5 rounded-md font-extrabold text-[10px] uppercase tracking-wider whitespace-nowrap">
                      Gemini 3.6 Flash
                    </span>
                  </div>
                )}

                {/* Nivel */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-text-secondary">Nivel</p>
                  <GlassSegmentedTabs
                    items={LEVEL_ITEMS}
                    value={level}
                    onChange={(val) => { if (!isLoading && !isLimitReached) setLevel(val); }}
                    fullWidth
                    size="sm"
                    ariaLabel="Nivel de experiencia"
                  />
                </div>

                {/* Equipo */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-text-secondary">Equipo disponible</p>
                  <GlassSegmentedTabs
                    items={EQUIPMENT_ITEMS}
                    value={equipment}
                    onChange={(val) => { if (!isLoading && !isLimitReached) setEquipment(val); }}
                    fullWidth
                    size="sm"
                    ariaLabel="Equipo disponible"
                  />
                </div>

                {/* Duración */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-text-secondary">Duración aproximada</p>
                  <GlassSegmentedTabs
                    items={DURATION_ITEMS}
                    value={String(durationMinutes)}
                    onChange={(val) => { if (!isLoading && !isLimitReached) setDurationMinutes(Number(val)); }}
                    fullWidth
                    size="sm"
                    ariaLabel="Duración aproximada"
                  />
                </div>

                {/* Enfoque muscular (selección múltiple con botones Glisse) */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-text-secondary">
                    Enfoque muscular <span className="font-medium normal-case opacity-70">(puedes elegir varios)</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {FOCUS_OPTIONS.map((item) => {
                      const active = focus.includes(item);
                      return (
                        <Button
                          key={item}
                          type="button"
                          variant={active ? 'filled' : 'glass'}
                          tint={active ? 'var(--color-accent)' : undefined}
                          size="sm"
                          data-glisse-refraction="off"
                          disabled={isLoading || isLimitReached}
                          onClick={() => toggleFocus(item)}
                          className={`!rounded-full !px-3.5 !py-1.5 !text-xs !min-h-0 !h-auto transition-all ${
                            active
                              ? '!font-extrabold !shadow-md !text-[var(--btn-accent-text,#09090b)]'
                              : '!font-bold !text-text-secondary'
                          }`}
                        >
                          {item}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* Notas libres opcionales */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-text-secondary">
                    Detalles extra <span className="font-medium normal-case opacity-70">(opcional si eliges enfoque)</span>
                  </p>
                  <textarea
                    value={userPrompt}
                    onChange={(e) => setUserPrompt(e.target.value)}
                    disabled={isLoading || isLimitReached}
                    placeholder="Ej: Tengo molestia en el hombro derecho, prefiero poleas o máquinas..."
                    className={`w-full p-3.5 rounded-2xl border border-glass-border bg-bg-secondary text-text-primary placeholder-text-muted resize-none h-24 text-sm focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all ${
                      isLimitReached ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                {error && (
                  <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 flex gap-2.5 items-start">
                    <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-red-500 leading-snug">{error}</p>
                  </div>
                )}

                {remainingUses !== null && !isAdmin && !error && (
                  <div
                    className={`p-3.5 rounded-2xl border ${
                      remainingUses === 0 ? 'bg-red-500/5 border-red-500/20' : 'bg-accent/5 border-accent/20'
                    } flex items-center justify-between`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`p-2 rounded-xl ${
                          remainingUses === 0 ? 'bg-red-500/10 text-red-500' : 'bg-accent/10 text-accent'
                        }`}
                      >
                        <Zap className="w-4 h-4" />
                      </div>
                      <div>
                        <h4
                          className={`text-xs font-black tracking-wide uppercase ${
                            remainingUses === 0 ? 'text-red-500' : 'text-text-primary'
                          }`}
                        >
                          Créditos IA
                        </h4>
                        <span className="text-[10px] text-text-secondary font-semibold block">
                          Recarga a medianoche
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex items-baseline gap-0.5 bg-black/5 dark:bg-white/5 px-3 py-1 rounded-lg">
                      <span className={`text-xl font-black ${remainingUses === 0 ? 'text-red-500' : 'text-accent'}`}>
                        {remainingUses}
                      </span>
                      {dailyLimit && (
                        <span className="text-xs font-bold opacity-60 text-text-secondary">
                          /{dailyLimit}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={!canSubmit}
                  className={`w-full p-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all ${
                    !canSubmit
                      ? 'bg-gray-500/20 text-gray-400 cursor-not-allowed border border-transparent'
                      : 'bg-accent text-bg-secondary hover:shadow-lg hover:shadow-accent/30 hover:-translate-y-0.5 cursor-pointer'
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" /> Diseñando tu sesión...
                    </>
                  ) : isLimitReached ? (
                    <>
                      <AlertCircle className="w-5 h-5" /> Límite alcanzado
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" /> Generar rutina
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};

export default RoutineAIGeneratorModal;
