/* frontend/src/components/AppModeSwitcherModal.jsx */
import React from 'react';
import { Button } from 'glisse';
import {
  Activity,
  Bike,
  Check,
  Dumbbell,
  Flame,
  Footprints,
  Navigation,
  ShieldCheck,
  Sparkles,
  Users,
  Waves,
} from 'lucide-react';
import { FaLock } from 'react-icons/fa6';
import ModalPortal from './ModalPortal';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import useModalLock from '../hooks/useModalLock';
import { APP_MODES, CARDIO_DISCIPLINES, useAppMode } from '../utils/appMode';

function ModeIcon({ modeId, className = 'w-5 h-5' }) {
  switch (modeId) {
    case 'cardio':
      return <Footprints className={className} />;
    case 'trainer':
      return <Users className={className} />;
    case 'admin':
      return <ShieldCheck className={className} />;
    case 'normal':
    default:
      return <Dumbbell className={className} />;
  }
}

function DisciplineIcon({ id, className = 'w-3.5 h-3.5' }) {
  if (id === 'running') return <Footprints className={className} />;
  if (id === 'cycling') return <Bike className={className} />;
  if (id === 'swimming') return <Waves className={className} />;
  if (id === 'mind') return <Sparkles className={className} />;
  if (id === 'hiit') return <Flame className={className} />;
  if (id === 'walking') return <Navigation className={className} />;
  return <Activity className={className} />;
}

export function AppModePill({ userProfile, onClick, compact = false, iconOnly = false, className = '' }) {
  const { appMode, allowedModes, cardioDiscipline } = useAppMode(userProfile);
  if (allowedModes.length <= 1) return null;

  const meta = APP_MODES[appMode] || APP_MODES.normal;
  const activeDiscipline =
    appMode === 'cardio' && cardioDiscipline && cardioDiscipline !== 'all'
      ? CARDIO_DISCIPLINES.find((d) => d.id === cardioDiscipline)
      : null;
  const iconNode = (
    <span className="text-accent shrink-0 flex items-center justify-center">
      {activeDiscipline ? (
        <DisciplineIcon id={activeDiscipline.id} className="w-4 h-4" />
      ) : (
        <ModeIcon modeId={appMode} className="w-4 h-4" />
      )}
    </span>
  );
  const modeTooltip = activeDiscipline
    ? `${meta.label} · ${activeDiscipline.label}`
    : meta.label;

  if (iconOnly) {
    return (
      <Button
        type="button"
        variant="glass"
        size="md"
        onClick={onClick}
        icon={iconNode}
        className={`app-lg-back-btn app-lg-mode-btn shrink-0 ${className}`.trim()}
        title={`Modo actual: ${modeTooltip} (pulsar para cambiar)`}
        aria-label={`Modo actual: ${modeTooltip}. Cambiar modo`}
      />
    );
  }

  return (
    <Button
      type="button"
      variant="glass"
      size={compact ? 'sm' : 'md'}
      onClick={onClick}
      icon={iconNode}
      className={`app-lg-back-btn app-lg-mode-pill shrink-0 ${className}`.trim()}
      title={`Modo actual: ${meta.label} (pulsar para cambiar)`}
      aria-label={`Modo actual: ${meta.label}. Cambiar modo`}
    >
      <span className="truncate max-w-[92px] text-xs font-bold">{meta.shortLabel}</span>
    </Button>
  );
}

export default function AppModeSwitcherModal({ visible, onClose, userProfile, onModeChanged, onRequire2FA }) {
  useModalLock(Boolean(visible));
  const { appMode, allowedModes, setAppMode, cardioDiscipline, setCardioDiscipline } = useAppMode(userProfile);

  if (!visible) return null;

  const isAdminMissing2FA =
    String(userProfile?.role || '').toLowerCase().trim() === 'admin' &&
    !userProfile?.two_factor_enabled;

  const handleSelectMode = (modeId) => {
    if (modeId === 'admin' && isAdminMissing2FA) {
      onClose?.();
      onRequire2FA?.();
      return;
    }
    const applied = setAppMode(modeId);
    onModeChanged?.(applied);
    onClose?.();
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <div
          className="bg-bg-primary w-full sm:max-w-lg rounded-t-[32px] sm:rounded-[32px] ring-1 ring-black/10 dark:ring-white/15 shadow-2xl overflow-hidden animate-[slide-up_0.25s_ease-out]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-5 sm:p-6 pb-3 flex items-center justify-between border-b border-black/5 dark:border-white/10">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-accent">
                  Entorno de la app
                </span>
              </div>
              <h3 className="text-xl font-black text-text-primary mt-0.5">Elegir modo de vista</h3>
            </div>
            <LiquidGlassCloseButton
              onClick={onClose}
              ariaLabel="Cerrar selector de modo"
              title="Cerrar selector de modo"
            />
          </div>

          <div className="p-5 sm:p-6 space-y-3 max-h-[75vh] overflow-y-auto custom-scrollbar">
            {allowedModes.map((modeId) => {
              const meta = APP_MODES[modeId];
              const isSelected = appMode === modeId;
              const lockedBy2FA = modeId === 'admin' && isAdminMissing2FA;
              return (
                <div
                  key={modeId}
                  className={`rounded-2xl border transition-all ${
                    isSelected
                      ? 'border-accent bg-accent/10 shadow-sm'
                      : lockedBy2FA
                        ? 'border-amber-500/35 bg-amber-500/[0.06] hover:bg-amber-500/[0.1]'
                        : 'border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.07]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectMode(modeId)}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-accent text-accent-contrast'
                            : lockedBy2FA
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-accent/15 text-accent'
                        }`}
                      >
                        {lockedBy2FA ? <FaLock size={16} /> : <ModeIcon modeId={modeId} className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-sm sm:text-base text-text-primary">
                            {meta.label}
                          </span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            lockedBy2FA
                              ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                              : 'bg-black/5 dark:bg-white/10 text-text-secondary'
                          }`}>
                            {lockedBy2FA ? 'Requiere 2FA' : meta.badge}
                          </span>
                        </div>
                        <p className="text-xs text-text-secondary mt-0.5 leading-snug">{meta.description}</p>
                      </div>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-accent text-accent-contrast' : 'border border-black/15 dark:border-white/20'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </div>
                  </button>

                  {modeId === 'cardio' && (
                    <div className="px-4 pb-3.5 pt-1 border-t border-black/5 dark:border-white/5 flex flex-wrap gap-1.5">
                      {CARDIO_DISCIPLINES.map((disc) => {
                        const activeDisc = cardioDiscipline === disc.id;
                        return (
                          <button
                            key={disc.id}
                            type="button"
                            onClick={() => {
                              setCardioDiscipline(disc.id);
                              handleSelectMode('cardio');
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                              activeDisc && isSelected
                                ? 'bg-accent text-accent-contrast'
                                : 'bg-black/5 dark:bg-white/10 text-text-secondary hover:text-text-primary'
                            }`}
                          >
                            <DisciplineIcon id={disc.id} className="w-3 h-3" />
                            <span>{disc.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
