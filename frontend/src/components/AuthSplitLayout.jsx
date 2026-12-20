/* frontend/src/components/AuthSplitLayout.jsx */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { FaBolt, FaChartLine, FaDumbbell, FaFireFlameCurved, FaHeartPulse, FaShieldHalved } from 'react-icons/fa6';
import { Progress } from 'glisse';
import GlassSegmentedTabs from './GlassSegmentedTabs';
import { preloadViewChunk } from '../App';

const SHOWCASE_MODES = {
  workout: {
    eyebrow: 'SESIÓN EN VIVO · PUSH A',
    title: 'Press Inclinado Mancuernas',
    subtitle: 'Sobrecarga progresiva aplicada automáticamente.',
    metricLabel: 'Progreso de objetivo',
    metricValue: '88%',
    progressValue: 88,
    statLeft: { label: 'Volumen hoy', value: '12.480 kg' },
    statRight: { label: 'Récord 1RM', value: '108 kg' },
    icon: FaDumbbell,
    badgeStyle: {
      background: 'linear-gradient(145deg, #0ea5e9, #2563eb)',
      boxShadow: '0 10px 24px rgba(14, 165, 233, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.55)',
    },
    dotColor: '#38bdf8',
  },
  macros: {
    eyebrow: 'NUTRICIÓN INTELIGENTE · IA',
    title: 'Balance de Calorías y Macros',
    subtitle: 'Ajuste dinámico según tu gasto y entreno diario.',
    metricLabel: 'Proteína diaria',
    metricValue: '178 / 185 g',
    progressValue: 96,
    statLeft: { label: 'Calorías', value: '2.420 kcal' },
    statRight: { label: 'Hidratación', value: '2,8 L' },
    icon: FaFireFlameCurved,
    badgeStyle: {
      background: 'linear-gradient(145deg, #f59e0b, #ea580c)',
      boxShadow: '0 10px 24px rgba(245, 158, 11, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.55)',
    },
    dotColor: '#fbbf24',
  },
  progress: {
    eyebrow: 'ANÁLISIS BIOMECÁNICO',
    title: 'Recuperación y Récords',
    subtitle: 'Mapa térmico muscular y estimación precisa de 1RM.',
    metricLabel: 'Índice de recuperación',
    metricValue: '92%',
    progressValue: 92,
    statLeft: { label: 'Racha activa', value: '14 días' },
    statRight: { label: 'Fatiga SNC', value: 'Óptima' },
    icon: FaHeartPulse,
    badgeStyle: {
      background: 'linear-gradient(145deg, #a855f7, #6366f1)',
      boxShadow: '0 10px 24px rgba(168, 85, 247, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.55)',
    },
    dotColor: '#c084fc',
  },
};

const TabWorkoutIcon = ({ size = 13 }) => <FaDumbbell size={size} className="shrink-0" />;
const TabMacrosIcon = ({ size = 13 }) => <FaFireFlameCurved size={size} className="shrink-0" />;
const TabProgressIcon = ({ size = 13 }) => <FaChartLine size={size} className="shrink-0" />;

/**
 * Contenedor compartido Liquid Glass + Motion Design para Login y Registro.
 * Incluye panel izquierdo interactivo con Glisse en escritorio/tablet y scroll fluido en móvil.
 */
export default function AuthSplitLayout({ children, mode = 'login', isRegister = false, mobileHero = null }) {
  const [previewTab, setPreviewTab] = useState(isRegister || mode === 'register' ? 'progress' : 'workout');

  const activePreview = SHOWCASE_MODES[previewTab] || SHOWCASE_MODES.workout;
  const PreviewIcon = activePreview.icon;

  return (
    <div className="auth-container flex flex-col lg:flex-row w-full flex-1 h-full min-h-0 bg-bg-primary overflow-hidden">
      {/* Panel Izquierdo (PC / Tablet horizontal): Showcase Liquid Glass + Motion Design interactivo */}
      <aside
        className="hidden lg:block lg:w-[40%] xl:w-[38%] h-full min-h-0 relative border-r border-glass-border p-6 xl:p-9 overflow-y-auto overflow-x-hidden overscroll-y-contain custom-scrollbar shrink-0 bg-bg-primary"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
      >
        {/* Fondo geométrico + orbes radiales sin filter:blur para 60 FPS constantes */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <div
            className="absolute inset-0 opacity-20"
            style={{ backgroundImage: 'radial-gradient(circle at 1.5px 1.5px, currentColor 1px, transparent 0)', backgroundSize: '26px 26px' }}
          />
          <div
            className="absolute top-[4%] -left-24 w-[380px] h-[380px] rounded-full opacity-35"
            style={{ background: 'radial-gradient(circle, var(--color-accent) 0%, transparent 70%)' }}
          />
          <div
            className="absolute bottom-[2%] -right-24 w-[420px] h-[420px] rounded-full opacity-25"
            style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 65%, #38bdf8) 0%, transparent 70%)' }}
          />
        </div>

        <div className="relative z-10 w-full max-w-[430px] mx-auto flex flex-col items-center pt-4 xl:pt-6 pb-8">
          <div className="pfg-motion-rise flex flex-col items-center text-center" style={{ '--pfg-delay': '40ms' }}>
            <h2 className="text-3xl xl:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-text-primary via-accent to-text-primary mb-3 tracking-tight">
              Pro Fitness Glass
            </h2>

            <div className="mb-5 w-full flex justify-center">
              <div className="app-lg-auth-surface px-5 py-2 rounded-full flex items-center justify-center gap-2 whitespace-nowrap">
                <Sparkles className="text-accent shrink-0" size={15} />
                <span className="text-xs font-black text-accent uppercase tracking-[0.16em]">
                  {isRegister || mode === 'register' ? '100% Gratis y Sin Anuncios' : 'Apple Liquid Glass • Fitness IA'}
                </span>
              </div>
            </div>

            <p className="text-text-secondary text-xs xl:text-sm text-center mb-6 font-medium leading-relaxed max-w-sm">
              {isRegister || mode === 'register'
                ? 'Entrena con sobrecarga progresiva real, controla tus macros con IA y mide cada récord personal en cristal.'
                : 'Tu ecosistema de entrenamiento y nutrición impulsado por datos reales, cristal líquido y velocidad instantánea.'}
            </p>
          </div>

          {/* Showcase Glisse interactivo en vivo dentro del panel de autenticación */}
          <div className="pfg-motion-rise w-full space-y-4" style={{ '--pfg-delay': '120ms' }}>
            <div className="w-full">
              <GlassSegmentedTabs
                preset="compact"
                id="auth-showcase-preview-tabs"
                fullWidth
                size="sm"
                ariaLabel="Vista previa de funciones Pro Fitness Glass"
                value={previewTab}
                onChange={setPreviewTab}
                items={[
                  { value: 'workout', label: 'Entreno', icon: TabWorkoutIcon },
                  { value: 'macros', label: 'Macros', icon: TabMacrosIcon },
                  { value: 'progress', label: '1RM', icon: TabProgressIcon },
                ]}
              />
            </div>

            <div
              key={previewTab}
              data-glisse-refraction="off"
              className="pfg-motion-panel-swap app-lg-auth-card app-lg-specular-card rounded-[28px] p-5 xl:p-6 text-left relative">
              <div className="relative z-10 flex items-center justify-between gap-3 mb-3">
                <span className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-text-secondary">
                  <span
                    className="inline-flex rounded-full h-2 w-2 shrink-0"
                    style={{ backgroundColor: activePreview.dotColor, boxShadow: `0 0 8px ${activePreview.dotColor}` }}
                    aria-hidden="true"
                  />
                  {activePreview.eyebrow}
                </span>

                <div
                  className="w-11 h-11 rounded-[15px] text-white flex items-center justify-center shrink-0 border border-white/30"
                  style={activePreview.badgeStyle}
                  aria-hidden="true">
                  <PreviewIcon size={18} />
                </div>
              </div>

              <h3 className="relative z-10 text-lg xl:text-xl font-black text-text-primary tracking-tight mb-1">
                {activePreview.title}
              </h3>
              <p className="relative z-10 text-xs text-text-secondary font-medium mb-4">
                {activePreview.subtitle}
              </p>

              <div className="relative z-10 space-y-2 mb-4">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-text-secondary">{activePreview.metricLabel}</span>
                  <span className="text-accent font-black">{activePreview.metricValue}</span>
                </div>
                <Progress value={activePreview.progressValue} max={100} aria-label={activePreview.metricLabel} />
              </div>

              <div className="relative z-10 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 px-3.5 py-2.5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-text-tertiary">
                    {activePreview.statLeft.label}
                  </span>
                  <span className="text-sm xl:text-base font-black text-text-primary">
                    {activePreview.statLeft.value}
                  </span>
                </div>
                <div className="rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 px-3.5 py-2.5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-text-tertiary">
                    {activePreview.statRight.label}
                  </span>
                  <span className="text-sm xl:text-base font-black text-text-primary">
                    {activePreview.statRight.value}
                  </span>
                </div>
              </div>
            </div>

            {/* Franja Liquid Glass de beneficios clave */}
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: 'Cristal 120 FPS', icon: FaBolt, tint: 'text-sky-400' },
                { label: 'Macros IA', icon: FaFireFlameCurved, tint: 'text-amber-400' },
                { label: 'Privado RGPD', icon: FaShieldHalved, tint: 'text-emerald-400' },
              ].map((item) => {
                const ItemIcon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="app-lg-auth-surface rounded-[18px] px-2.5 py-2.5 flex flex-col items-center justify-center gap-1.5 text-center">
                    <ItemIcon size={14} className={item.tint} />
                    <span className="text-[10px] font-extrabold text-text-primary leading-tight">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </aside>

      {/* Panel Derecho (Móvil, Tablet y PC) */}
      <div
        className="flex-1 min-h-0 w-full lg:w-[60%] xl:w-[62%] h-full overflow-y-auto overscroll-y-contain relative z-10 bg-bg-primary custom-scrollbar"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
        {/* Resplandor radial ligero sin filter:blur detrás de la tarjeta de autenticación (solo desktop si hay mobileHero) */}
        <div
          className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] sm:w-[680px] h-80 rounded-full opacity-25 ${
            mobileHero ? 'hidden lg:block' : ''
          }`}
          style={{ background: 'radial-gradient(ellipse at center, var(--color-accent) 0%, transparent 70%)' }}
          aria-hidden="true"
        />

        {mobileHero}

        <div
          className={`flex flex-col w-full px-5 sm:px-6 lg:px-8 justify-start items-center ${
            mobileHero
              ? `relative z-20 bg-bg-primary ${
                  isRegister || mode === 'register' ? 'rounded-t-[34px] -mt-8 pt-6' : '-mt-[2px] pt-2'
                } lg:rounded-none lg:mt-0 lg:bg-transparent`
              : ''
          }`}
          style={
            mobileHero
              ? {
                  paddingBottom: 'calc(4.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
                }
              : {
                  paddingTop: 'calc(1rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
                  paddingBottom: 'calc(4.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
                }
          }
        >
          <div className="mx-auto w-full max-w-md md:max-w-lg lg:max-w-md text-center relative z-10 pb-2">
            {children}

            <div className="mt-5 sm:mt-6 text-xs text-text-muted px-2 leading-relaxed">
              {isRegister || mode === 'register'
                ? 'Pro Fitness Glass cumple con el RGPD y la LOPDGDD. Consulta nuestros '
                : 'Al continuar, aceptas nuestros '}
              <Link
                to="/terms"
                onMouseEnter={() => preloadViewChunk('terms')}
                onTouchStart={() => preloadViewChunk('terms')}
                className="text-accent font-semibold hover:underline transition-all"
              >
                Términos de Servicio
              </Link>
              {' '}y nuestra{' '}
              <Link
                to="/privacy"
                onMouseEnter={() => preloadViewChunk('privacyPolicy')}
                onTouchStart={() => preloadViewChunk('privacyPolicy')}
                className="text-accent font-semibold hover:underline transition-all"
              >
                Política de Privacidad
              </Link>
              .
            </div>

            <div className="flex flex-wrap justify-center items-center gap-3 sm:gap-6 mt-4 pt-3 border-t border-glass-border/40 text-xs text-text-secondary">
              <Link
                to="/privacy"
                onMouseEnter={() => preloadViewChunk('privacyPolicy')}
                onTouchStart={() => preloadViewChunk('privacyPolicy')}
                className="hover:text-accent transition-colors font-medium"
              >
                Política de Privacidad
              </Link>
              <span className="opacity-40">•</span>
              <Link
                to="/terms"
                onMouseEnter={() => preloadViewChunk('terms')}
                onTouchStart={() => preloadViewChunk('terms')}
                className="hover:text-accent transition-colors font-medium"
              >
                Términos del Servicio
              </Link>
              <span className="opacity-40">•</span>
              <Link
                to="/aviso-legal"
                onMouseEnter={() => preloadViewChunk('legalNotice')}
                onTouchStart={() => preloadViewChunk('legalNotice')}
                className="hover:text-accent transition-colors font-medium"
              >
                Aviso Legal
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
