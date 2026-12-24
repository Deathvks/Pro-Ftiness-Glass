/* frontend/src/components/GymPassPromoModal.jsx */
import React, { useEffect, useState } from 'react';
import {
  FaQrcode,
  FaBuilding,
  FaWifi,
  FaExpand,
  FaShieldHalved,
  FaArrowRight,
  FaWandMagicSparkles,
} from 'react-icons/fa6';
import { Button } from 'glisse';
import ModalPortal from './ModalPortal';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import useModalLock from '../hooks/useModalLock';
import useAppStore from '../store/useAppStore';

const PROMO_SEEN_PREFIX = 'has_seen_gym_pass_promo_v1_';
const PROMO_ELIGIBLE_PREFIX = 'pfg_gym_pass_promo_eligible_';

export default function GymPassPromoModal({ onConfigurePass, onAddGym, blocked = false }) {
  const userProfile = useAppStore((s) => s.userProfile);
  const userId = userProfile?.id;
  const hasGymConfigured = Boolean(userProfile?.gym_data);

  const [eligible, setEligible] = useState(false);
  const [delayReady, setDelayReady] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const checkEligibility = (uid) => {
    if (!uid) return false;
    try {
      const seen = localStorage.getItem(`${PROMO_SEEN_PREFIX}${uid}`) === 'true';
      const isEligible = localStorage.getItem(`${PROMO_ELIGIBLE_PREFIX}${uid}`) === 'true';
      return !seen && isEligible;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    if (!userId) {
      setEligible(false);
      return undefined;
    }

    const sync = () => {
      const shouldShow = checkEligibility(userId);
      setEligible(shouldShow);
      if (shouldShow) {
        setDelayReady(false);
        const timer = setTimeout(() => setDelayReady(true), 900);
        return timer;
      }
      return null;
    };

    let activeTimer = sync();
    const onReady = () => {
      if (activeTimer) clearTimeout(activeTimer);
      activeTimer = sync();
    };

    window.addEventListener('pfg-gym-pass-promo-ready', onReady);
    return () => {
      if (activeTimer) clearTimeout(activeTimer);
      window.removeEventListener('pfg-gym-pass-promo-ready', onReady);
    };
  }, [userId]);

  // Abrir solo cuando NO haya otro modal bloqueándolo; una vez abierto, no se auto-cierra
  // porque isGlobalModalOpen detecta a este propio modal en el DOM (eso causaba un bucle).
  useEffect(() => {
    if (eligible && delayReady && !blocked && !isOpen) {
      setIsOpen(true);
    }
  }, [eligible, delayReady, blocked, isOpen]);

  useEffect(() => {
    if (!userId && isOpen) {
      setIsOpen(false);
    }
  }, [userId, isOpen]);

  const visible = isOpen;
  useModalLock(visible);

  if (!visible) return null;

  const markSeen = () => {
    if (!userId) return;
    try {
      localStorage.setItem(`${PROMO_SEEN_PREFIX}${userId}`, 'true');
      localStorage.removeItem(`${PROMO_ELIGIBLE_PREFIX}${userId}`);
    } catch {}
    setEligible(false);
    setDelayReady(false);
    setIsOpen(false);
  };

  const handleClose = () => {
    markSeen();
  };

  const handleConfigurePass = () => {
    markSeen();
    onConfigurePass?.();
  };

  const handleAddGym = () => {
    markSeen();
    onAddGym?.();
  };

  return (
    <ModalPortal onClose={handleClose}>
      <div
        onClick={handleClose}
        className="fixed inset-0 z-[135] bg-black/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.25s_ease-out]"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative overflow-hidden bg-bg-primary rounded-t-[30px] sm:rounded-[30px] p-5 pb-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:p-6 max-w-md w-full shadow-2xl border border-accent/25 max-h-[90vh] overflow-y-auto custom-scrollbar text-left animate-[slide-up_0.3s_cubic-bezier(0.22,1,0.36,1)]"
        >
          {/* Glow decorativo superior */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-40 rounded-full bg-accent/25 blur-3xl"
          />

          {/* Tirador visual solo en móvil */}
          <div className="sm:hidden w-11 h-1.5 rounded-full bg-black/15 dark:bg-white/25 mx-auto mb-3.5 relative z-10" />

          <div className="relative z-10">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-13 h-13 p-3 rounded-2xl bg-accent/15 text-accent ring-1 ring-accent/35 shadow-lg shadow-accent/20 shrink-0">
                  <FaQrcode size={26} />
                </div>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent/15 text-accent text-[10px] font-black uppercase tracking-wider mb-1">
                    <FaWandMagicSparkles size={9} /> Nuevo en Explorar
                  </span>
                  <h2 className="text-xl font-black text-text-primary leading-tight">
                    Tu Pase de Gym en la app
                  </h2>
                </div>
              </div>
              <LiquidGlassCloseButton onClick={handleClose} ariaLabel="Cerrar" className="shrink-0" />
            </div>

            <p className="text-sm text-text-secondary leading-relaxed">
              Guarda tu <strong className="text-text-primary">QR o código de barras estático</strong> y añade tu gimnasio para entrar al torno en un segundo, incluso sin cobertura.
            </p>

            {/* 3 ventajas compactas */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="flex sm:flex-col items-center sm:items-start gap-2.5 sm:gap-1.5 p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border">
                <FaWifi size={15} className="text-accent shrink-0" />
                <span className="text-xs font-bold text-text-primary leading-tight">100% offline</span>
              </div>
              <div className="flex sm:flex-col items-center sm:items-start gap-2.5 sm:gap-1.5 p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border">
                <FaExpand size={15} className="text-sky-500 shrink-0" />
                <span className="text-xs font-bold text-text-primary leading-tight">Pantalla blanca nítida</span>
              </div>
              <div className="flex sm:flex-col items-center sm:items-start gap-2.5 sm:gap-1.5 p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-glass-border">
                <FaShieldHalved size={15} className="text-emerald-500 shrink-0" />
                <span className="text-xs font-bold text-text-primary leading-tight">Solo en tu móvil</span>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-text-muted leading-relaxed">
              También puedes añadir tu gimnasio en tu perfil para conectar con gente que entrena allí. (No válido para QR dinámicos ni apps que bloquean capturas, como Fitness Park.)
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <Button
                type="button"
                variant="filled"
                tint="var(--color-accent)"
                data-glisse-refraction="off"
                className="app-lg-accent-cta w-full !rounded-2xl !min-h-[48px] !py-3.5 !font-extrabold !text-sm !text-[var(--btn-accent-text,#09090b)] flex items-center justify-center gap-2 shadow-lg shadow-accent/25"
                onClick={handleConfigurePass}
              >
                <FaQrcode size={16} />
                Configurar mi pase QR
                <FaArrowRight size={14} />
              </Button>

              {!hasGymConfigured && (
                <button
                  type="button"
                  onClick={handleAddGym}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] text-text-primary font-bold text-sm transition-colors"
                >
                  <FaBuilding size={14} className="text-accent" />
                  Añadir mi gimnasio al perfil
                </button>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="w-full py-2.5 text-xs font-semibold text-text-muted hover:text-text-primary transition-colors"
              >
                Ahora no (lo encontrarás en Explorar)
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
