/* frontend/src/components/nutrition/MealTextAIModal.jsx */
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Info,
  Loader2,
  Plus,
  Zap,
} from 'lucide-react';
import { FaUtensils, FaLightbulb } from 'react-icons/fa6';
import { Button } from 'glisse';
import ModalPortal from '../ModalPortal';
import GlassSegmentedTabs from '../GlassSegmentedTabs';
import LiquidGlassBackButton, { LiquidGlassCloseButton } from '../LiquidGlassBackButton';
import useModalLock from '../../hooks/useModalLock';
import { parseMealTextWithAI, suggestMealWithAI } from '../../services/aiService';

const MODE_ITEMS = [
  { value: 'parse', label: 'Describir comida' },
  { value: 'suggest', label: '¿Qué como hoy?' },
];

const MEAL_TYPE_ITEMS = [
  { value: 'breakfast', label: 'Desayuno' },
  { value: 'lunch', label: 'Almuerzo' },
  { value: 'dinner', label: 'Cena' },
  { value: 'snack', label: 'Snack' },
];

export default function MealTextAIModal({
  isOpen,
  onClose,
  defaultMealType = 'dinner',
  initialMode = 'parse',
  remainingMacros = { calories: 500, protein_g: 35, carbs_g: 45, fats_g: 15 },
  onAddFoods,
}) {
  useModalLock(isOpen);

  const scrollBodyRef = useRef(null);
  const [mode, setMode] = useState(initialMode || 'parse');
  const [mealType, setMealType] = useState(defaultMealType || 'dinner');
  const [showInfo, setShowInfo] = useState(false);

  const [textInput, setTextInput] = useState('');
  const [preferences, setPreferences] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const [parsedItems, setParsedItems] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(new Set());
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    if (isOpen) {
      setShowInfo(false);
      setError(null);
      if (defaultMealType) setMealType(defaultMealType);
      setMode(initialMode === 'suggest' ? 'suggest' : 'parse');
    }
  }, [isOpen, defaultMealType, initialMode]);

  useEffect(() => {
    if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
  }, [showInfo, mode]);

  if (!isOpen) return null;

  const handleParse = async () => {
    if (textInput.trim().length < 3 || loading) return;
    setLoading(true);
    setError(null);
    setParsedItems([]);
    try {
      const res = await parseMealTextWithAI(textInput.trim());
      const items = Array.isArray(res?.items) ? res.items : [];
      setParsedItems(items);
      setSelectedIdx(new Set(items.map((_, i) => i)));
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'No se pudo analizar la comida.');
    } finally {
      setLoading(false);
    }
  };

  const handleSuggest = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    setSuggestions([]);
    try {
      const res = await suggestMealWithAI({
        mealType,
        remainingMacros,
        preferences: preferences.trim(),
      });
      setSuggestions(Array.isArray(res?.suggestions) ? res.suggestions : []);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'No se pudieron generar ideas.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmParsed = async () => {
    const chosen = parsedItems.filter((_, i) => selectedIdx.has(i));
    if (chosen.length === 0 || saving) return;
    setSaving(true);
    try {
      await onAddFoods(chosen, mealType);
      setParsedItems([]);
      setTextInput('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleAddSuggestion = async (s) => {
    if (saving) return;
    setSaving(true);
    try {
      await onAddFoods(
        [
          {
            description: s.title,
            weight_g: s.weight_g || 250,
            calories: s.calories || 0,
            protein_g: s.protein_g || 0,
            carbs_g: s.carbs_g || 0,
            fats_g: s.fats_g || 0,
            sugars_g: s.sugars_g || 0,
          },
        ],
        mealType
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const toggleItem = (idx) => {
    setSelectedIdx((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const totalChosenKcal = parsedItems
    .filter((_, i) => selectedIdx.has(i))
    .reduce((sum, i) => sum + (Number(i.calories) || 0), 0);

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={!loading && !saving ? onClose : undefined}
        className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-t-[32px] sm:rounded-[28px] bg-bg-primary border border-glass-border shadow-2xl overflow-hidden pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-0 animate-[slide-up_0.25s_ease-out]"
        >
          {/* Tirador móvil */}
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
                  <FaUtensils size={17} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-base sm:text-lg font-bold leading-tight text-text-primary truncate">
                  {showInfo ? 'Cómo funciona' : 'Asistente de Comidas IA'}
                </h3>
                <p className="text-xs font-medium text-text-secondary truncate mt-0.5">
                  {showInfo ? 'Estimaciones y consejos' : 'Registra por texto o pide ideas'}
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
                  aria-label="Información del asistente de comidas IA"
                  icon={<Info size={18} strokeWidth={2.3} />}
                  className="app-lg-back-btn shrink-0"
                />
              )}
              <LiquidGlassCloseButton onClick={onClose} disabled={loading || saving} size="md" />
            </div>
          </div>

          {/* Body */}
          <div ref={scrollBodyRef} className="p-5 space-y-4 overflow-y-auto no-scrollbar flex-1">
            {showInfo ? (
              <div className="space-y-3 text-left">
                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-2.5">
                  <FaUtensils size={15} className="text-accent shrink-0 mt-0.5" />
                  <p className="text-xs text-text-secondary leading-relaxed">
                    <strong className="text-text-primary">Describir comida:</strong> escribe lo que comiste en lenguaje natural y la IA estima gramos, calorías y macros de cada alimento para añadirlos en 1 toque.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border flex items-start gap-2.5">
                  <FaLightbulb size={15} className="text-emerald-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-text-secondary leading-relaxed">
                    <strong className="text-text-primary">¿Qué como hoy?:</strong> lee los macros que te faltan para cerrar el día y te propone 3 platos rápidos y realistas acordes a tu objetivo.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
                  <Zap size={17} className="text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-text-secondary leading-relaxed">
                    Los macros son <strong className="text-text-primary">estimaciones aproximadas</strong> (comprueba etiquetas si buscas máxima precisión). Comparte el límite diario de <strong>5 consultas IA</strong> (recarga a medianoche).
                  </p>
                </div>
                <Button
                  type="button"
                  variant="filled"
                  tint="var(--color-accent)"
                  data-glisse-refraction="off"
                  onClick={() => setShowInfo(false)}
                  className="w-full !rounded-2xl !py-3 !text-sm !font-black !text-accent-contrast"
                >
                  Entendido
                </Button>
              </div>
            ) : (
              <>
                <div data-no-modal-swipe="true" className="w-full">
                  <GlassSegmentedTabs
                    id="meal-text-ai-mode-tabs"
                    items={MODE_ITEMS}
                    value={mode}
                    onChange={(next) => {
                      setMode(next);
                      setError(null);
                    }}
                    fullWidth
                    size="sm"
                    ariaLabel="Modo del asistente de comidas"
                  />
                </div>

                <div className="space-y-1.5" data-no-modal-swipe="true">
                  <p className="text-[11px] font-black uppercase tracking-wider text-text-secondary">
                    Guardar en
                  </p>
                  <GlassSegmentedTabs
                    id="meal-text-ai-meal-tabs"
                    items={MEAL_TYPE_ITEMS}
                    value={mealType}
                    onChange={setMealType}
                    fullWidth
                    size="sm"
                    ariaLabel="Comida del día"
                  />
                </div>

                {mode === 'parse' ? (
                  <div className="space-y-3">
                    <textarea
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      disabled={loading || saving}
                      placeholder="Ej: 2 huevos cocidos, una tostada integral con medio aguacate y un café con leche semidesnatada"
                      className="w-full p-3.5 rounded-2xl border border-black/15 dark:border-white/20 bg-black/[0.04] dark:bg-white/[0.07] text-text-primary placeholder:text-text-secondary/75 resize-none h-24 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-accent/50"
                    />

                    <Button
                      type="button"
                      variant="filled"
                      tint="var(--color-accent)"
                      data-glisse-refraction="off"
                      disabled={loading || saving || textInput.trim().length < 3}
                      onClick={handleParse}
                      className="w-full !rounded-2xl !py-3 !text-sm !font-black !text-accent-contrast"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Estimando macros...</span>
                      ) : (
                        <span className="inline-flex items-center gap-2"><FaUtensils size={13} /> Analizar comida</span>
                      )}
                    </Button>

                    {parsedItems.length > 0 && (
                      <div className="space-y-2.5 pt-1">
                        <p className="text-[11px] font-black uppercase tracking-wider text-text-secondary">
                          Alimentos detectados (toca para incluir/quitar)
                        </p>
                        {parsedItems.map((item, idx) => {
                          const active = selectedIdx.has(idx);
                          return (
                            <button
                              key={`${item.description}-${idx}`}
                              type="button"
                              onClick={() => toggleItem(idx)}
                              className={`w-full p-3 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                                active
                                  ? 'bg-accent/10 border-accent/40'
                                  : 'bg-black/[0.03] dark:bg-white/[0.04] border-glass-border opacity-60'
                              }`}
                            >
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                                  active ? 'bg-accent border-accent text-accent-contrast' : 'border-glass-border'
                                }`}
                              >
                                {active && <Check size={14} strokeWidth={3} />}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-extrabold text-text-primary truncate">
                                  {item.description}
                                </p>
                                <p className="text-[11px] font-semibold text-text-secondary tabular-nums mt-0.5">
                                  {item.weight_g} g · P {item.protein_g}g · C {item.carbs_g}g · G {item.fats_g}g
                                </p>
                              </div>
                              <span className="text-sm font-black text-accent tabular-nums shrink-0">
                                {item.calories} kcal
                              </span>
                            </button>
                          );
                        })}

                        <Button
                          type="button"
                          variant="filled"
                          tint="var(--color-accent)"
                          data-glisse-refraction="off"
                          disabled={saving || selectedIdx.size === 0}
                          onClick={handleConfirmParsed}
                          className="w-full !rounded-2xl !py-3 !text-sm !font-black !text-accent-contrast"
                        >
                          {saving
                            ? 'Guardando...'
                            : `Añadir ${selectedIdx.size} ${selectedIdx.size === 1 ? 'alimento' : 'alimentos'} (${totalChosenKcal} kcal)`}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-4 gap-2 p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border text-center">
                      <div>
                        <p className="text-[10px] font-bold text-text-secondary uppercase">Restan</p>
                        <p className="text-sm font-black text-accent tabular-nums">{Math.max(0, Math.round(remainingMacros.calories || 0))}</p>
                        <p className="text-[9px] text-text-muted">kcal</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-text-secondary uppercase">Prot</p>
                        <p className="text-sm font-black text-text-primary tabular-nums">{Math.max(0, Math.round(remainingMacros.protein_g || 0))}g</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-text-secondary uppercase">Carbs</p>
                        <p className="text-sm font-black text-text-primary tabular-nums">{Math.max(0, Math.round(remainingMacros.carbs_g || 0))}g</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-text-secondary uppercase">Grasas</p>
                        <p className="text-sm font-black text-text-primary tabular-nums">{Math.max(0, Math.round(remainingMacros.fats_g || 0))}g</p>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={preferences}
                      onChange={(e) => setPreferences(e.target.value)}
                      disabled={loading || saving}
                      placeholder="Opcional: rápido, sin cocinar, vegetariano, pollo..."
                      className="w-full px-3.5 py-3 rounded-2xl border border-black/15 dark:border-white/20 bg-black/[0.04] dark:bg-white/[0.07] text-text-primary placeholder:text-text-secondary/75 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-accent/50"
                    />

                    <Button
                      type="button"
                      variant="filled"
                      tint="var(--color-accent)"
                      data-glisse-refraction="off"
                      disabled={loading || saving}
                      onClick={handleSuggest}
                      className="w-full !rounded-2xl !py-3 !text-sm !font-black !text-accent-contrast"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Pensando 3 ideas...</span>
                      ) : (
                        <span className="inline-flex items-center gap-2"><FaLightbulb size={14} /> Sugerir 3 ideas</span>
                      )}
                    </Button>

                    {suggestions.length > 0 && (
                      <div className="space-y-2.5 pt-1">
                        {suggestions.map((s, idx) => (
                          <div
                            key={`${s.title}-${idx}`}
                            className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-extrabold text-text-primary leading-snug">{s.title}</p>
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-text-secondary mt-0.5">
                                  <Clock size={11} /> {s.prep_minutes} min · {s.calories} kcal
                                </span>
                              </div>
                              <Button
                                type="button"
                                variant="filled"
                                tint="var(--color-accent)"
                                size="sm"
                                data-glisse-refraction="off"
                                disabled={saving}
                                onClick={() => handleAddSuggestion(s)}
                                icon={<Plus size={14} strokeWidth={3} />}
                                className="!rounded-full !px-3 !py-1.5 !text-xs !font-black !shrink-0 !text-accent-contrast"
                              >
                                Añadir
                              </Button>
                            </div>
                            <p className="text-xs text-text-secondary leading-relaxed">{s.description}</p>
                            <p className="text-[11px] font-bold text-text-secondary tabular-nums">
                              P {s.protein_g}g · C {s.carbs_g}g · G {s.fats_g}g
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-start gap-2">
                    <AlertCircle size={17} className="text-red-500 shrink-0 mt-0.5" />
                    <p className="text-xs text-red-500 leading-snug">{error}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
