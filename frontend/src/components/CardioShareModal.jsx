/* frontend/src/components/CardioShareModal.jsx */
import React, { useMemo, useRef, useState } from 'react';
import { toBlob } from 'html-to-image';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Download, Loader2, Share2, X } from 'lucide-react';
import ModalPortal from './ModalPortal';
import useModalLock from '../hooks/useModalLock';
import useAppStore from '../store/useAppStore';
import { useToast } from '../hooks/useToast';
import { APP_LOGO_BASE64 } from '../assets/logoBase64';
import { formatDurationShort, formatSpeedKmh } from '../utils/cardioAnalytics';

function buildSvgRouteGeometry(path, width = 300, height = 160, padding = 18) {
  if (!Array.isArray(path) || path.length < 2) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  path.forEach(([lat, lng]) => {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  });
  const latSpan = Math.max(0.0002, maxLat - minLat);
  const lngSpan = Math.max(0.0002, maxLng - minLng);
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;
  const scale = Math.min(innerW / lngSpan, innerH / latSpan);
  const offsetX = padding + (innerW - lngSpan * scale) / 2;
  const offsetY = padding + (innerH - latSpan * scale) / 2;

  const coords = path.map(([lat, lng]) => {
    const x = offsetX + (lng - minLng) * scale;
    const y = offsetY + (maxLat - lat) * scale;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });

  return {
    pointsAttr: coords.map(([x, y]) => `${x},${y}`).join(' '),
    start: coords[0],
    end: coords[coords.length - 1],
  };
}

export default function CardioShareModal({ session, onClose }) {
  useModalLock(Boolean(session));
  const cardRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();
  const userProfile = useAppStore((state) => state.userProfile);

  const routeSvg = useMemo(() => buildSvgRouteGeometry(session?.path), [session?.path]);

  if (!session) return null;

  const dateText = session.date
    ? session.date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
    : '';
  const username = userProfile?.username ? `@${userProfile.username}` : userProfile?.name || 'Atleta';

  const primaryStatLabel =
    session.discipline === 'mind' || session.discipline === 'hiit'
      ? 'Duración'
      : session.discipline === 'swimming'
      ? 'Distancia'
      : session.distanceMeters > 0
      ? 'Distancia'
      : 'Duración';
  const primaryStatValue =
    session.discipline === 'mind' || session.discipline === 'hiit'
      ? formatDurationShort(session.durationSeconds)
      : session.distanceLabel;

  const secondaryStatLabel =
    session.discipline === 'cycling' && session.avgSpeedKmh > 0
      ? 'Vel. media'
      : session.discipline === 'swimming'
      ? 'Ritmo /100m'
      : session.paceSecPerKm > 0
      ? 'Ritmo medio'
      : session.boxingRounds > 0
      ? 'Asaltos'
      : session.intervalRounds > 0
      ? 'Rondas'
      : session.sessionFocus
      ? 'Enfoque'
      : session.rpe > 0
      ? 'Esfuerzo'
      : 'Calorías';

  const secondaryStatValue =
    session.discipline === 'cycling' && session.avgSpeedKmh > 0
      ? formatSpeedKmh(session.avgSpeedKmh)
      : session.discipline === 'swimming'
      ? session.swimPaceLabel || '—'
      : session.paceSecPerKm > 0
      ? session.paceLabel
      : session.boxingRounds > 0
      ? `${session.boxingRounds}×${session.boxingRoundMin || 3} min`
      : session.intervalRounds > 0
      ? `${session.intervalRounds} rondas`
      : session.sessionFocus
      ? session.sessionFocus
      : session.rpe > 0
      ? `${session.rpe}/10`
      : `${session.calories} kcal`;

  const thirdStatLabel = primaryStatLabel === 'Duración' ? 'Calorías' : 'Tiempo';
  const thirdStatValue =
    primaryStatLabel === 'Duración'
      ? `${session.calories} kcal`
      : formatDurationShort(session.durationSeconds);

  const generatePngBlob = async () => {
    if (!cardRef.current) throw new Error('No se encontró la tarjeta');
    await toBlob(cardRef.current, { pixelRatio: 2, backgroundColor: '#090d16' }).catch(() => null);
    const blob = await toBlob(cardRef.current, { pixelRatio: 2, backgroundColor: '#090d16' });
    if (!blob) throw new Error('No se pudo renderizar la imagen');
    return blob;
  };

  const handleShare = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await generatePngBlob();
      const shareText = `Pro Fitness Glass · ${session.name} (${primaryStatValue} · ${formatDurationShort(session.durationSeconds)})`;

      if (Capacitor.isNativePlatform()) {
        const reader = new FileReader();
        const base64Data = await new Promise((resolve, reject) => {
          reader.onloadend = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        const fileName = `pfg_cardio_${Date.now()}.png`;
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        });
        await Share.share({
          title: session.name,
          text: shareText,
          files: [saved.uri],
          dialogTitle: 'Compartir sesión',
        });
        return;
      }

      const file = new File([blob], `pfg-cardio-${Date.now()}.png`, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: session.name, text: shareText, files: [file] });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Imagen guardada para compartir', 'success');
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error(err);
        addToast('No se pudo generar la imagen', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await generatePngBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pfg-sesion-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Tarjeta descargada en PNG', 'success');
    } catch {
      addToast('Error al descargar la imagen', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 !pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top,0px)))] sm:p-4 animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <div
          className="bg-bg-primary mt-auto sm:mt-0 w-full sm:max-w-md max-h-[calc(100dvh-var(--safe-top,env(safe-area-inset-top,0px))-1rem)] sm:max-h-[92vh] overflow-y-auto rounded-t-[32px] rounded-b-none sm:rounded-[32px] ring-1 ring-white/15 shadow-2xl animate-[slide-up_0.25s_ease-out] sm:animate-[scale-in_0.2s_ease-out]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pt-3 flex justify-center sm:hidden">
            <span className="h-1.5 w-12 rounded-full bg-black/15 dark:bg-white/25" />
          </div>
          <div className="px-5 py-3 sm:py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
            <h3 className="text-base font-black text-text-primary truncate">Compartir sesión</h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar tarjeta"
              className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-secondary hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 pb-[calc(1.5rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-5 flex flex-col items-center gap-4">
            <div
              ref={cardRef}
              className="w-full max-w-[330px] rounded-[28px] overflow-hidden p-5 text-white relative border border-white/15 shadow-xl"
              style={{
                background: 'linear-gradient(155deg, #0b1220 0%, #111827 55%, #090d16 100%)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2 min-w-0">
                  <img src={APP_LOGO_BASE64} alt="PFG" className="w-6 h-6 rounded-md object-contain shrink-0" />
                  <span className="text-[11px] font-black tracking-wider uppercase text-white/80 truncate">
                    Pro Fitness Glass
                  </span>
                </div>
                <span className="text-[10px] font-bold text-white/55 shrink-0">{dateText}</span>
              </div>

              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 truncate">
                {username}
              </p>
              <h4 className="text-xl font-black tracking-tight text-white mt-0.5 truncate">{session.name}</h4>

              {routeSvg ? (
                <div className="my-4 rounded-2xl bg-white/[0.04] border border-white/10 p-2">
                  <svg viewBox="0 0 300 160" className="w-full h-36">
                    <polyline
                      fill="none"
                      stroke="#22c55e"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={routeSvg.pointsAttr}
                    />
                    <circle cx={routeSvg.start[0]} cy={routeSvg.start[1]} r="5" fill="#38bdf8" />
                    <circle cx={routeSvg.end[0]} cy={routeSvg.end[1]} r="5.5" fill="#22c55e" stroke="#fff" strokeWidth="2" />
                  </svg>
                </div>
              ) : (
                <div className="my-4 rounded-2xl bg-white/[0.04] border border-white/10 py-5 px-4 text-center space-y-2">
                  <div className="flex items-center justify-center gap-1.5">
                    {session.sessionContextLabel && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[9px] font-black uppercase tracking-wider whitespace-nowrap">
                        {session.sessionContextLabel}
                      </span>
                    )}
                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/50 whitespace-nowrap">
                      {primaryStatLabel}
                    </span>
                  </div>
                  <p className="text-4xl font-black text-emerald-400 tracking-tight">{primaryStatValue}</p>
                  {session.summaryBadges?.length > 0 && (
                    <div className="flex items-center justify-center gap-1.5 overflow-hidden pt-1">
                      {session.summaryBadges.slice(0, 3).map((b, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-extrabold text-white/80 whitespace-nowrap truncate max-w-[110px]"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  )}
                  {session.userNote && (
                    <p className="text-[11px] font-medium text-white/70 truncate px-2">“{session.userNote}”</p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.06] p-3 text-center">
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-white/55 truncate">{primaryStatLabel}</p>
                  <p className="text-sm font-black text-white mt-0.5 truncate">{primaryStatValue}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-white/55 truncate">{secondaryStatLabel}</p>
                  <p className="text-sm font-black text-emerald-400 mt-0.5 truncate">{secondaryStatValue}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-white/55 truncate">{thirdStatLabel}</p>
                  <p className="text-sm font-black text-white mt-0.5 truncate">{thirdStatValue}</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 w-full max-w-[330px]">
              <button
                type="button"
                disabled={busy}
                onClick={handleShare}
                className="flex-1 py-3 px-4 rounded-2xl bg-accent text-accent-contrast font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-accent/25 active:scale-95 transition-all disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                <span>Compartir</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDownload}
                aria-label="Descargar PNG"
                className="py-3 px-4 rounded-2xl bg-black/5 dark:bg-white/10 text-text-primary font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>PNG</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
