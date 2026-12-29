/* frontend/src/components/BiometricLockOverlay.jsx */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { App as CapApp } from '@capacitor/app';
import { Button } from 'glisse';
import { FaFingerprint, FaLock, FaRightFromBracket, FaShieldHalved } from 'react-icons/fa6';
import Spinner from './Spinner';
import {
  checkBiometricAvailability,
  isBiometricPlatformSupported,
  readBiometricSettings,
  verifyBiometricIdentity,
} from '../services/biometricLockService';
import { consumeReloadUnlockBypass } from '../utils/appRecovery';

export default function BiometricLockOverlay({ isAuthenticated, userId, onLogout }) {
  const supported = isBiometricPlatformSupported();
  const [locked, setLocked] = useState(() => {
    if (!supported || !isAuthenticated || !userId) return false;
    if (!readBiometricSettings(userId).enabled) return false;
    return !consumeReloadUnlockBypass();
  });
  const [unlocking, setUnlocking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sensorLabel, setSensorLabel] = useState('Huella o rostro');

  const isPromptingRef = useRef(false);
  const lastBackgroundAtRef = useRef(null);
  const lastUnlockedAtRef = useRef(0);
  const prevUserIdRef = useRef(userId);
  const hasAutoPromptedRef = useRef(false);

  const attemptUnlock = useCallback(async () => {
    if (!supported || isPromptingRef.current) return;
    isPromptingRef.current = true;
    setUnlocking(true);
    setErrorMsg('');

    try {
      const avail = await checkBiometricAvailability();
      if (!avail.isAvailable) {
        // Si el usuario quitó su huella/PIN del sistema operativo, no lo dejamos bloqueado para siempre
        setLocked(false);
        return;
      }
      setSensorLabel(avail.label);

      const res = await verifyBiometricIdentity({
        title: 'Pro Fitness Glass',
        subtitle: avail.label,
        reason: 'Desbloquea la app para ver tus entrenamientos y datos',
        allowCredentialOnly: !avail.hasBiometricEnrollment && avail.deviceIsSecure,
      });

      if (res.success) {
        lastUnlockedAtRef.current = Date.now();
        lastBackgroundAtRef.current = null;
        hasAutoPromptedRef.current = false;
        setLocked(false);
      } else if (!res.cancelled) {
        setErrorMsg(res.error || 'No se pudo verificar tu identidad. Inténtalo de nuevo.');
      }
    } finally {
      setUnlocking(false);
      setTimeout(() => {
        isPromptingRef.current = false;
      }, 350);
    }
  }, [supported]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__pfg_bio_is_locked = locked;
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.__pfg_bio_is_locked = false;
      }
    };
  }, [locked]);

  // Evaluar bloqueo al iniciar sesión / cambiar usuario (cold start)
  useEffect(() => {
    if (!supported) return;
    if (!isAuthenticated || !userId) {
      setLocked(false);
      hasAutoPromptedRef.current = false;
      prevUserIdRef.current = null;
      return;
    }

    if (prevUserIdRef.current !== userId) {
      prevUserIdRef.current = userId;
      const cfg = readBiometricSettings(userId);
      if (cfg.enabled) {
        if (consumeReloadUnlockBypass()) {
          lastUnlockedAtRef.current = Date.now();
          lastBackgroundAtRef.current = null;
          setLocked(false);
        } else {
          hasAutoPromptedRef.current = false;
          setLocked(true);
        }
      } else {
        consumeReloadUnlockBypass();
        setLocked(false);
      }
    }
  }, [supported, isAuthenticated, userId]);

  // Auto-disparar el prompt biométrico una vez cuando se bloquea
  useEffect(() => {
    if (!locked || !supported || hasAutoPromptedRef.current) return;
    hasAutoPromptedRef.current = true;
    const timer = setTimeout(() => {
      void attemptUnlock();
    }, 180);
    return () => clearTimeout(timer);
  }, [locked, supported, attemptUnlock]);

  // Bloquear al volver de segundo plano según el timeout configurado
  useEffect(() => {
    if (!supported || !isAuthenticated || !userId) return undefined;

    let handle = null;
    const setup = async () => {
      handle = await CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isPromptingRef.current) return;

        const cfg = readBiometricSettings(userId);
        if (!cfg.enabled) {
          setLocked(false);
          lastBackgroundAtRef.current = null;
          return;
        }

        if (!isActive) {
          if (lastBackgroundAtRef.current === null) {
            lastBackgroundAtRef.current = Date.now();
          }
          return;
        }

        // Volviendo a primer plano
        const sinceUnlock = Date.now() - lastUnlockedAtRef.current;
        if (sinceUnlock < 1200) {
          lastBackgroundAtRef.current = null;
          return;
        }

        const bgAt = lastBackgroundAtRef.current;
        lastBackgroundAtRef.current = null;
        if (bgAt === null) return;

        const awaySeconds = (Date.now() - bgAt) / 1000;
        if (awaySeconds >= cfg.timeoutSeconds) {
          hasAutoPromptedRef.current = false;
          setLocked(true);
        }
      });
    };

    void setup();
    return () => {
      if (handle) void handle.remove();
    };
  }, [supported, isAuthenticated, userId]);

  if (!locked || !isAuthenticated || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[1000000] bg-bg-primary flex flex-col items-center justify-between px-6 py-10 pt-[calc(2.5rem+var(--safe-top,env(safe-area-inset-top,0px)))] pb-[calc(2rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] text-center overflow-hidden">
      {/* Resplandor de fondo */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, var(--color-accent) 0%, transparent 58%)',
        }}
      />

      {/* Cabecera */}
      <div className="relative z-10 flex items-center gap-2.5 px-4 py-2 rounded-full bg-black/5 dark:bg-white/5 border border-glass-border">
        <FaLock size={12} className="text-accent" />
        <span className="text-[11px] font-black uppercase tracking-[0.18em] text-text-secondary">
          App bloqueada
        </span>
      </div>

      {/* Centro */}
      <div className="relative z-10 flex flex-col items-center max-w-xs w-full">
        <img
          src="/logo.webp"
          alt="Pro Fitness Glass"
          className="w-16 h-16 rounded-2xl shadow-lg mb-6"
        />

        <div className="relative mb-7">
          <div
            aria-hidden="true"
            className="absolute -inset-4 rounded-full bg-accent/15 animate-pulse"
          />
          <button
            type="button"
            disabled={unlocking}
            onClick={() => void attemptUnlock()}
            aria-label="Desbloquear con biometría"
            className="relative w-24 h-24 rounded-full bg-accent/15 border-2 border-accent/45 text-accent flex items-center justify-center shadow-xl active:scale-95 transition-transform cursor-pointer"
          >
            {unlocking ? <Spinner size={30} /> : <FaFingerprint size={44} />}
          </button>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-text-primary">
          Pro Fitness Glass
        </h1>
        <p className="text-sm font-medium text-text-secondary mt-2 leading-relaxed">
          Usa tu <span className="text-text-primary font-bold">{sensorLabel.toLowerCase()}</span> para acceder a tus entrenamientos y datos.
        </p>

        {errorMsg && (
          <div className="mt-4 px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-xs font-semibold text-red-500 w-full">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Acciones inferiores */}
      <div className="relative z-10 w-full max-w-xs space-y-3">
        <Button
          type="button"
          variant="filled"
          size="lg"
          tint="var(--color-accent)"
          data-glisse-refraction="off"
          disabled={unlocking}
          onClick={() => void attemptUnlock()}
          className="w-full !min-h-[52px] !rounded-2xl font-black justify-center gap-2 !text-[var(--btn-accent-text,#09090b)]"
        >
          <FaFingerprint size={17} />
          <span>{unlocking ? 'Verificando…' : 'Desbloquear'}</span>
        </Button>

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-text-secondary hover:text-text-primary flex items-center justify-center gap-2 transition-colors"
          >
            <FaRightFromBracket size={12} />
            <span>Cerrar sesión</span>
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 text-[10px] font-semibold text-text-secondary opacity-70 pt-1">
          <FaShieldHalved size={10} />
          <span>Verificación local segura</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
