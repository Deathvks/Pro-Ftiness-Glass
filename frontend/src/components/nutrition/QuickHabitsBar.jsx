/* frontend/src/components/nutrition/QuickHabitsBar.jsx */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Flame, Loader2, Plus, Zap } from 'lucide-react';
import GlassCard from '../GlassCard';
import apiClient from '../../services/apiClient';

const MEAL_LABELS = {
  breakfast: 'Desayuno',
  lunch: 'Almuerzo',
  dinner: 'Cena',
  snack: 'Snacks',
};

let _habitsCache = { key: null, ts: 0, data: null };

export default function QuickHabitsBar({
  userId,
  nutritionLog = [],
  favoriteMeals = [],
  recentMeals = [],
  targetCalories = 0,
  targetProtein = 0,
  currentCalories = 0,
  currentProtein = 0,
  onQuickAdd,
}) {
  const cacheKey = `${userId || ''}|${nutritionLog.length}`;
  const [habitsData, setHabitsData] = useState(() =>
    _habitsCache.key === cacheKey ? _habitsCache.data : null
  );
  const [addingKey, setAddingKey] = useState(null);
  const [justAddedKey, setJustAddedKey] = useState(null);
  const lockRef = useRef(new Set());

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    const now = Date.now();
    if (_habitsCache.key === cacheKey && now - _habitsCache.ts < 30000 && _habitsCache.data) {
      setHabitsData(_habitsCache.data);
      return undefined;
    }

    apiClient('/nutrition/habits')
      .then((res) => {
        if (!active || !res) return;
        _habitsCache = { key: cacheKey, ts: Date.now(), data: res };
        setHabitsData(res);
      })
      .catch(() => {
        // Fallback silencioso a favoritos/recientes locales
      });
    return () => {
      active = false;
    };
  }, [userId, cacheKey]);

  const items = useMemo(() => {
    const serverList = Array.isArray(habitsData?.habituals) ? habitsData.habituals : [];
    if (serverList.length > 0) return serverList;

    const merged = [];
    const seen = new Set();
    const pushClean = (raw, idx, prefix) => {
      const desc = String(raw?.description || '').trim();
      if (!desc) return;
      const key = `${desc.toLowerCase()}__${raw?.meal_type || 'snack'}`;
      if (seen.has(key)) return;
      seen.add(key);
      merged.push({
        key: `${prefix}-${idx}-${key}`,
        description: desc,
        meal_type: ['breakfast', 'lunch', 'dinner', 'snack'].includes(raw?.meal_type)
          ? raw.meal_type
          : habitsData?.suggestedMealType || 'snack',
        calories: Math.round((parseFloat(raw?.calories) || 0) * 10) / 10,
        protein_g: Math.round((parseFloat(raw?.protein_g) || 0) * 10) / 10,
        carbs_g: Math.round((parseFloat(raw?.carbs_g) || 0) * 10) / 10,
        fats_g: Math.round((parseFloat(raw?.fats_g) || 0) * 10) / 10,
        sugars_g: Math.round((parseFloat(raw?.sugars_g) || 0) * 10) / 10,
        weight_g: raw?.weight_g ? parseFloat(raw.weight_g) : null,
        calories_per_100g: raw?.calories_per_100g ?? null,
        protein_per_100g: raw?.protein_per_100g ?? null,
        carbs_per_100g: raw?.carbs_per_100g ?? null,
        fat_per_100g: raw?.fat_per_100g ?? null,
        sugars_per_100g: raw?.sugars_per_100g ?? null,
        micronutrients: raw?.micronutrients ?? null,
        count: 0,
      });
    };

    favoriteMeals.forEach((m, i) => pushClean(m, i, 'fav'));
    recentMeals.forEach((m, i) => pushClean(m, i, 'rec'));
    return merged.slice(0, 6);
  }, [habitsData, favoriteMeals, recentMeals]);

  if (items.length === 0) return null;

  const streak = Number(habitsData?.nutritionStreak) || 0;
  const hasCalTarget = targetCalories > 0;
  const hasProtTarget = targetProtein > 0;
  const calPct = hasCalTarget ? Math.min(100, Math.round((currentCalories / targetCalories) * 100)) : 0;
  const protPct = hasProtTarget ? Math.min(100, Math.round((currentProtein / targetProtein) * 100)) : 0;
  const calLeft = hasCalTarget ? Math.max(0, Math.round(targetCalories - currentCalories)) : 0;
  const protLeft = hasProtTarget ? Math.max(0, Math.round(targetProtein - currentProtein)) : 0;
  const dayClosed =
    (hasCalTarget || hasProtTarget) &&
    (!hasCalTarget || currentCalories >= targetCalories * 0.9) &&
    (!hasProtTarget || currentProtein >= targetProtein * 0.9);

  const handleTap = async (item) => {
    if (!onQuickAdd || lockRef.current.has(item.key)) return;
    lockRef.current.add(item.key);
    setAddingKey(item.key);
    try {
      const payload = {
        description: item.description,
        meal_type: item.meal_type,
        calories: item.calories,
        protein_g: item.protein_g,
        carbs_g: item.carbs_g,
        fats_g: item.fats_g,
        sugars_g: item.sugars_g || 0,
        weight_g: item.weight_g || null,
        calories_per_100g: item.calories_per_100g ?? null,
        protein_per_100g: item.protein_per_100g ?? null,
        carbs_per_100g: item.carbs_per_100g ?? null,
        fat_per_100g: item.fat_per_100g ?? null,
        sugars_per_100g: item.sugars_per_100g ?? null,
        micronutrients: item.micronutrients ?? null,
      };
      await onQuickAdd(payload, item.meal_type);
      setJustAddedKey(item.key);
      setTimeout(() => {
        setJustAddedKey((prev) => (prev === item.key ? null : prev));
      }, 1500);
    } finally {
      lockRef.current.delete(item.key);
      setAddingKey((prev) => (prev === item.key ? null : prev));
    }
  };

  return (
    <GlassCard className="glass mb-6 p-4 sm:p-5 rounded-[26px] border border-glass-border shadow-sm min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-accent-transparent border border-accent-border flex items-center justify-center text-accent shrink-0">
            <Zap size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-text-primary leading-tight">
                Tus habituales · 1 toque
              </h3>
              {streak > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-orange-500/15 text-orange-500 border border-orange-500/25">
                  <Flame size={10} fill="currentColor" />
                  {streak} {streak === 1 ? 'día seguido' : 'días seguidos'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-text-secondary font-medium mt-0.5">
              Pulsa cualquiera para añadirlo al instante a su comida habitual.
            </p>
          </div>
        </div>

        {(hasCalTarget || hasProtTarget) && (
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl border text-[11px] font-bold self-start sm:self-auto shrink-0 ${
              dayClosed
                ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                : 'bg-black/[0.03] dark:bg-white/[0.05] border-glass-border text-text-secondary'
            }`}
          >
            {dayClosed ? (
              <>
                <Check size={12} strokeWidth={3} />
                <span>¡Día encaminado!</span>
              </>
            ) : (
              <span>
                {hasCalTarget ? `${calLeft.toLocaleString('es-ES')} kcal` : ''}
                {hasCalTarget && hasProtTarget ? ' · ' : ''}
                {hasProtTarget ? `${protLeft}g P restantes` : ''}
              </span>
            )}
          </div>
        )}
      </div>

      {(hasCalTarget || hasProtTarget) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3.5">
          {hasCalTarget && (
            <div>
              <div className="flex justify-between text-[10px] font-bold text-text-secondary mb-1">
                <span>Calorías del día</span>
                <span className="tabular-nums text-text-primary">{calPct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-500"
                  style={{ width: `${calPct}%` }}
                />
              </div>
            </div>
          )}
          {hasProtTarget && (
            <div>
              <div className="flex justify-between text-[10px] font-bold text-text-secondary mb-1">
                <span>Proteína del día</span>
                <span className="tabular-nums text-text-primary">{protPct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${protPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible no-scrollbar">
        {items.map((item) => {
          const isAdding = addingKey === item.key;
          const isDone = justAddedKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              disabled={isAdding}
              onClick={() => handleTap(item)}
              className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-2xl border text-left transition-all cursor-pointer active:scale-95 disabled:opacity-60 ${
                isDone
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-600 dark:text-emerald-400'
                  : 'bg-black/[0.03] dark:bg-white/[0.05] border-glass-border hover:border-accent-border hover:bg-accent-transparent text-text-primary'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                  isDone ? 'bg-emerald-500 text-white' : 'bg-accent-transparent text-accent'
                }`}
              >
                {isAdding ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : isDone ? (
                  <Check size={12} strokeWidth={3} />
                ) : (
                  <Plus size={13} strokeWidth={2.5} />
                )}
              </span>
              <div className="min-w-0 max-w-[190px]">
                <div className="text-xs font-bold leading-tight truncate">{item.description}</div>
                <div className="text-[10px] font-semibold text-text-secondary leading-tight mt-0.5 truncate">
                  {Math.round(item.calories)} kcal · {Math.round(item.protein_g)}g P ·{' '}
                  {MEAL_LABELS[item.meal_type] || 'Comida'}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </GlassCard>
  );
}
