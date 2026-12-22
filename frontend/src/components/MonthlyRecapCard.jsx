/* frontend/src/components/MonthlyRecapCard.jsx */
import React, { forwardRef, useEffect, useMemo, useState } from 'react';
import { APP_LOGO_BASE64 } from '../assets/logoBase64';
import { getFunWeightComparison, getRandomQuote } from '../utils/funStatsUtils';
import {
  FaCalendarCheck,
  FaDumbbell,
  FaFire,
  FaQuoteLeft,
  FaStopwatch,
  FaTrophy,
  FaUserCircle,
  FaWeightHanging,
} from 'react-icons/fa';
import { TrendingUp } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const BACKEND_HOST =
  (API_BASE_URL.endsWith('/api') ? API_BASE_URL.slice(0, -4) : API_BASE_URL) ||
  'https://api.profitnessglass.es';

const formatDuration = (seconds = 0) => {
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
};

const MonthlyRecapCard = forwardRef(({ recap, userProfile }, ref) => {
  const [imgError, setImgError] = useState(false);

  const username = userProfile?.username || 'Atleta';
  const rawProfileImage =
    userProfile?.profile_image_url ||
    userProfile?.avatar ||
    userProfile?.profile_image ||
    userProfile?.avatar_url;

  const profileImgSrc = useMemo(() => {
    if (!rawProfileImage) return null;
    let url = rawProfileImage;
    if (!url.startsWith('http') && !url.startsWith('data:') && !url.startsWith('blob:')) {
      const separator = url.startsWith('/') ? '' : '/';
      url = `${BACKEND_HOST}${separator}${url}`;
    }
    const isLocalhost = url.includes('localhost') || url.includes('127.0.0.1');
    if (!isLocalhost && url.startsWith('http:')) {
      url = url.replace('http:', 'https:');
    }
    return url;
  }, [rawProfileImage]);

  useEffect(() => {
    setImgError(false);
  }, [profileImgSrc]);

  const weightComp = useMemo(
    () => (recap?.totalVolume > 0 ? getFunWeightComparison(recap.totalVolume) : null),
    [recap?.totalVolume]
  );
  const quote = useMemo(() => getRandomQuote(), [recap?.monthKey]);

  if (!recap) return null;

  return (
    <div
      ref={ref}
      className="relative w-[1080px] h-[1920px] bg-[#06070f] text-white flex flex-col font-sans overflow-hidden"
    >
      {/* Fondos de brillo atmosférico */}
      <div className="absolute top-[-12%] left-[-18%] w-[1350px] h-[1350px] bg-indigo-600/28 rounded-full blur-[220px]" />
      <div className="absolute bottom-[-12%] right-[-18%] w-[1350px] h-[1350px] bg-emerald-500/22 rounded-full blur-[220px]" />
      <div className="absolute top-[40%] left-[25%] w-[850px] h-[850px] bg-amber-500/12 rounded-full blur-[200px]" />
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 2px 2px, rgba(165,180,252,0.75) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/85 z-0" />

      <div className="relative z-10 flex flex-col h-full p-14 pt-20 justify-between">
        {/* Cabecera */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-5">
            <img
              src={APP_LOGO_BASE64}
              alt="Pro Fitness Glass"
              className="w-20 h-20 rounded-[22px] shadow-2xl border border-white/15"
            />
            <div>
              <div className="text-[30px] font-black tracking-tight leading-none">
                Pro Fitness Glass
              </div>
              <div className="text-[20px] font-bold tracking-[0.22em] text-indigo-300 uppercase mt-2">
                WRAPPED MENSUAL
              </div>
            </div>
          </div>

          <div className="px-7 py-3.5 rounded-full bg-white/10 border border-white/15 text-[24px] font-black tracking-wider text-white/95">
            {recap.monthLabel}
          </div>
        </div>

        {/* Bloque de atleta + volumen protagonista */}
        <div className="my-6">
          <div className="flex items-center gap-5 mb-8">
            {profileImgSrc && !imgError ? (
              <img
                src={profileImgSrc}
                alt={username}
                onError={() => setImgError(true)}
                className="w-24 h-24 rounded-full object-cover border-4 border-indigo-400/60 shadow-xl"
              />
            ) : (
              <FaUserCircle className="w-24 h-24 text-white/70" />
            )}
            <div>
              <div className="text-[24px] font-bold text-white/60 uppercase tracking-widest">
                Tu mes en números
              </div>
              <div className="text-[48px] font-black leading-tight text-white">
                @{username}
              </div>
            </div>
          </div>

          <div className="rounded-[48px] bg-white/[0.07] border border-white/15 p-12 backdrop-blur-xl shadow-2xl">
            <div className="flex items-center gap-4 text-emerald-300 text-[26px] font-extrabold uppercase tracking-widest mb-3">
              <FaWeightHanging />
              <span>Volumen total movido</span>
            </div>
            <div className="text-[118px] font-black leading-none tracking-tight text-white">
              {Number(recap.totalVolume || 0).toLocaleString('es-ES')}
              <span className="text-[52px] text-white/60 font-extrabold ml-4">kg</span>
            </div>
            {weightComp && (
              <div className="mt-5 text-[30px] font-bold text-indigo-200 leading-snug">
                {weightComp.text || weightComp}
              </div>
            )}
          </div>
        </div>

        {/* Grid 2x2 de métricas */}
        <div className="grid grid-cols-2 gap-6">
          <div className="rounded-[38px] bg-white/[0.06] border border-white/12 p-9">
            <div className="flex items-center gap-3 text-indigo-300 text-[22px] font-bold uppercase tracking-wider mb-3">
              <FaDumbbell />
              <span>Sesiones</span>
            </div>
            <div className="text-[76px] font-black leading-none">{recap.totalWorkouts}</div>
            <div className="text-[22px] text-white/55 font-semibold mt-2">
              {recap.activeDays} días activos
            </div>
          </div>

          <div className="rounded-[38px] bg-white/[0.06] border border-white/12 p-9">
            <div className="flex items-center gap-3 text-emerald-300 text-[22px] font-bold uppercase tracking-wider mb-3">
              <FaCalendarCheck />
              <span>Constancia</span>
            </div>
            <div className="text-[76px] font-black leading-none">{recap.consistencyPct}%</div>
            <div className="text-[22px] text-white/55 font-semibold mt-2">
              de {recap.daysInPeriod} días del periodo
            </div>
          </div>

          <div className="rounded-[38px] bg-white/[0.06] border border-white/12 p-9">
            <div className="flex items-center gap-3 text-sky-300 text-[22px] font-bold uppercase tracking-wider mb-3">
              <FaStopwatch />
              <span>Tiempo</span>
            </div>
            <div className="text-[64px] font-black leading-none">
              {formatDuration(recap.totalDuration)}
            </div>
            <div className="text-[22px] text-white/55 font-semibold mt-2">
              entrenando este mes
            </div>
          </div>

          <div className="rounded-[38px] bg-white/[0.06] border border-white/12 p-9">
            <div className="flex items-center gap-3 text-orange-300 text-[22px] font-bold uppercase tracking-wider mb-3">
              <FaFire />
              <span>Energía</span>
            </div>
            <div className="text-[64px] font-black leading-none">
              {Number(recap.totalCalories || 0).toLocaleString('es-ES')}
            </div>
            <div className="text-[22px] text-white/55 font-semibold mt-2">kcal quemadas</div>
          </div>
        </div>

        {/* Destacados: Mejor progreso y mejor PR */}
        {(recap.topImproved || recap.bestPr) && (
          <div className="grid grid-cols-1 gap-5 mt-6">
            {recap.topImproved && (
              <div className="rounded-[34px] bg-emerald-500/15 border border-emerald-400/35 px-9 py-7 flex items-center justify-between gap-6">
                <div className="flex items-center gap-5 min-w-0">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/25 flex items-center justify-center shrink-0">
                    <TrendingUp size={34} className="text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[20px] font-black text-emerald-300 uppercase tracking-widest">
                      Mayor progresión del mes
                    </div>
                    <div className="text-[36px] font-black text-white truncate">
                      {recap.topImproved.exerciseName}
                    </div>
                  </div>
                </div>
                <div className="px-6 py-3 rounded-2xl bg-emerald-400 text-slate-950 text-[30px] font-black shrink-0">
                  {recap.topImproved.deltaLabel}
                </div>
              </div>
            )}

            {recap.bestPr && (
              <div className="rounded-[34px] bg-amber-500/15 border border-amber-400/35 px-9 py-7 flex items-center justify-between gap-6">
                <div className="flex items-center gap-5 min-w-0">
                  <div className="w-16 h-16 rounded-2xl bg-amber-500/25 flex items-center justify-center shrink-0">
                    <FaTrophy size={32} className="text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[20px] font-black text-amber-300 uppercase tracking-widest">
                      Mejor marca del mes
                    </div>
                    <div className="text-[36px] font-black text-white truncate">
                      {recap.bestPr.exerciseName}
                    </div>
                  </div>
                </div>
                <div className="px-6 py-3 rounded-2xl bg-amber-400 text-slate-950 text-[30px] font-black shrink-0">
                  {recap.bestPr.weightLabel}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Pie motivador */}
        <div className="mt-8 pt-7 border-t border-white/12 flex items-center justify-between gap-8">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <FaQuoteLeft className="text-indigo-400 text-[28px] shrink-0 mt-1" />
            <p className="text-[24px] font-semibold italic text-white/75 leading-snug">
              {quote}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[20px] font-black text-white/45 tracking-wider">
              profitnessglass.es
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

MonthlyRecapCard.displayName = 'MonthlyRecapCard';
export default MonthlyRecapCard;
