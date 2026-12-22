/* frontend/src/components/Admin/AdminRetentionCohorts.jsx */
import React, { useEffect, useState } from 'react';
import { BarChart3, ShieldCheck, RefreshCw } from 'lucide-react';
import apiClient from '../../services/apiClient';
import Spinner from '../Spinner';

const fmtPct = (cell) => {
  if (!cell || cell.pct === null || cell.pct === undefined) return '—';
  return `${cell.pct}%`;
};

const pctColorClass = (pct) => {
  if (pct === null || pct === undefined) return 'text-text-muted';
  if (pct >= 45) return 'text-emerald-500';
  if (pct >= 20) return 'text-amber-500';
  return 'text-rose-500';
};

export default function AdminRetentionCohorts() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient('/admin/retention-cohorts');
      setData(res);
    } catch {
      setError('No se pudieron cargar las cohortes de retención.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="rounded-[26px] bg-bg-primary/60 ring-1 ring-black/5 dark:ring-white/10 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-2xl bg-indigo-500/15 text-indigo-500 shrink-0">
            <BarChart3 size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-black text-text-primary">
                Cohortes reales D1 · D7 · D30 (90 días)
              </h3>
              {data?.fatigueCap && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
                  <ShieldCheck size={11} />
                  Tope push: máx. {data.fatigueCap.dailyCap}/24h · {data.fatigueCap.cappedLast24h} frenadas hoy
                </span>
              )}
            </div>
            <p className="text-xs text-text-secondary mt-0.5">
              Compara qué acciones disparan la vuelta real de los usuarios (sin contar admins).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="self-start sm:self-auto p-2.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary cursor-pointer disabled:opacity-50"
          title="Recargar cohortes"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin text-accent' : ''} />
        </button>
      </div>

      {loading && !data ? (
        <div className="flex justify-center py-6"><Spinner size={24} /></div>
      ) : error && !data ? (
        <p className="text-xs font-semibold text-rose-500 py-2">{error}</p>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-glass-border p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                Cohorte 90d
              </div>
              <div className="text-xl font-black text-text-primary mt-0.5">
                {data.overall?.total ?? 0}
              </div>
              <div className="text-[10px] text-text-secondary font-medium">cuentas analizadas</div>
            </div>
            {(['d1', 'd7', 'd30']).map((k) => {
              const cell = data.overall?.[k];
              return (
                <div
                  key={k}
                  className="rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-glass-border p-3"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                    Retención {k.toUpperCase()}
                  </div>
                  <div className={`text-xl font-black mt-0.5 ${pctColorClass(cell?.pct)}`}>
                    {fmtPct(cell)}
                  </div>
                  <div className="text-[10px] text-text-secondary font-medium">
                    {cell?.retained ?? 0}/{cell?.eligible ?? 0} elegibles
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(data.segments || []).map((seg) => (
              <div
                key={seg.id}
                className="rounded-2xl border border-glass-border bg-black/[0.025] dark:bg-white/[0.03] p-3.5 space-y-2"
              >
                <div className="text-xs font-black text-text-primary">{seg.label}</div>
                {[seg.positive, seg.negative].map((grp) => (
                  <div
                    key={grp.label}
                    className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="font-semibold text-text-secondary truncate min-w-[100px]">
                      {grp.label} <span className="opacity-70">({grp.total})</span>
                    </span>
                    <div className="flex items-center gap-3 font-mono font-black">
                      <span className={pctColorClass(grp.d1?.pct)}>D1 {fmtPct(grp.d1)}</span>
                      <span className={pctColorClass(grp.d7?.pct)}>D7 {fmtPct(grp.d7)}</span>
                      <span className={pctColorClass(grp.d30?.pct)}>D30 {fmtPct(grp.d30)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {Array.isArray(data.weeklyCohorts) && data.weeklyCohorts.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[380px]">
                <thead>
                  <tr className="border-b border-black/5 dark:border-white/10 text-[10px] uppercase tracking-wider text-text-secondary">
                    <th className="py-2 pr-3 font-bold">Semana alta</th>
                    <th className="py-2 px-2 font-bold text-right">Altas</th>
                    <th className="py-2 px-2 font-bold text-right">D1</th>
                    <th className="py-2 px-2 font-bold text-right">D7</th>
                    <th className="py-2 pl-2 font-bold text-right">D30</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5 text-xs">
                  {data.weeklyCohorts.map((w) => (
                    <tr key={w.weekKey}>
                      <td className="py-2 pr-3 font-bold text-text-primary">{w.label}</td>
                      <td className="py-2 px-2 text-right font-semibold text-text-secondary">{w.total}</td>
                      <td className={`py-2 px-2 text-right font-black ${pctColorClass(w.d1?.pct)}`}>{fmtPct(w.d1)}</td>
                      <td className={`py-2 px-2 text-right font-black ${pctColorClass(w.d7?.pct)}`}>{fmtPct(w.d7)}</td>
                      <td className={`py-2 pl-2 text-right font-black ${pctColorClass(w.d30?.pct)}`}>{fmtPct(w.d30)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
