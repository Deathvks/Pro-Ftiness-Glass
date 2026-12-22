/* frontend/src/components/WrappedMonthPicker.jsx */
import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const parseMonthKey = (key) => {
  const [yStr, mStr] = String(key || '').split('-');
  const year = parseInt(yStr, 10) || new Date().getFullYear();
  const monthIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));
  return { year, monthIdx, short: SHORT_MONTHS[monthIdx] };
};

export default function WrappedMonthPicker({ months = [], activeKey, onSelect }) {
  const [open, setOpen] = useState(false);

  const activeIdx = useMemo(
    () => Math.max(0, months.findIndex((m) => m.key === activeKey)),
    [months, activeKey]
  );
  const activeMonth = months[activeIdx] || months[0];

  const groupedByYear = useMemo(() => {
    const map = new Map();
    for (const m of months) {
      const { year, monthIdx, short } = parseMonthKey(m.key);
      if (!map.has(year)) map.set(year, []);
      map.get(year).push({ ...m, monthIdx, short });
    }
    return [...map.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, items]) => ({
        year,
        items: items.sort((a, b) => a.monthIdx - b.monthIdx),
      }));
  }, [months]);

  if (!Array.isArray(months) || months.length <= 1 || !activeMonth) return null;

  // months viene ordenado DESC (más reciente primero en índice 0)
  const canGoPrev = activeIdx < months.length - 1; // mes más antiguo
  const canGoNext = activeIdx > 0; // mes más reciente

  const stepMonth = (delta) => {
    const target = months[activeIdx + delta];
    if (target) onSelect(target.key);
  };

  return (
    <div className="relative z-20 flex flex-col items-center shrink-0">
      <div className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-md p-1 shadow-lg">
        <button
          type="button"
          onClick={() => stepMonth(1)}
          disabled={!canGoPrev}
          aria-label="Mes anterior"
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/85 hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
        >
          <ChevronLeft size={16} />
        </button>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="px-3.5 h-8 rounded-full flex items-center gap-2 text-xs font-black tracking-wider text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
        >
          <CalendarDays size={13} className="text-emerald-300 shrink-0" />
          <span>{activeMonth.label}</span>
          <ChevronDown
            size={14}
            className={`text-white/70 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>

        <button
          type="button"
          onClick={() => stepMonth(-1)}
          disabled={!canGoNext}
          aria-label="Mes siguiente"
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/85 hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {open && (
        <div
          className="mt-2 w-[280px] sm:w-[320px] max-h-[260px] overflow-y-auto custom-scrollbar rounded-3xl bg-[#101322]/95 border border-white/15 backdrop-blur-xl p-3.5 shadow-2xl space-y-3"
          onClick={(e) => e.stopPropagation()}
        >
          {groupedByYear.map(({ year, items }) => (
            <div key={year}>
              <div className="text-[10px] font-black uppercase tracking-widest text-white/45 px-1 mb-1.5">
                {year}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {items.map((m) => {
                  const isActive = m.key === activeMonth.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        onSelect(m.key);
                        setOpen(false);
                      }}
                      className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white text-slate-950 shadow-md'
                          : 'bg-white/[0.08] text-white/85 hover:bg-white/18'
                      }`}
                    >
                      {m.short}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
