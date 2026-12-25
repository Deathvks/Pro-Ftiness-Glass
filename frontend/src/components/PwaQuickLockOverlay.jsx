/* frontend/src/components/PwaQuickLockOverlay.jsx */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'glisse';
import { FaFingerprint, FaRightFromBracket, FaShieldHalved } from 'react-icons/fa6';
import useSudoStore from '../store/sudoStore';
import {
  isPwaQuickLockSupported,
  readPwaQuickLockSettings,
  verifyWithPasskeyForUnlock,
} from '../services/pwaQuickLockService';

export default function PwaQuickLockOverlay({ isAuthenticated, userId, onLogout }) {
  const supported = isPwaQuickLockSupported();
  const [settings, setSettings] = useState(() => readPwaQuickLockSettings(userId));
  const [isLocked, setIsLocked] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const hiddenAtRef = useRef(null);

  useEffect(() => {
    setSettings(readPwaQuickLockSettings(userId));
    setIsLocked(false);
    hiddenAtRef.current = null;
  }, [userId]);

  useEffect(() => {
    const onSettingsChanged = (event) => {
      if (!event?.detail) return;
      if (String(event.detail.userId) !== String(userId)) return;
      setSettings(event.detail.settings);
      if (!event.detail.settings?.enabled) {
        setIsLocked(false);
        setError('');
        hiddenAtRef.current = null;
      }
    };
    window.addEventListener('pfg:pwa-lock-settings-changed', onSettingsChanged);
    return () => window.removeEventListener('pfg:pwa-lock-settings-changed', onSettingsChanged);
  }, [userId]);

  useEffect(() => {
    if (!supported || !isAuthenticated || !userId || !settings.enabled) return undefined;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        return;
      }
      if (document.visibilityState === 'visible' && hiddenAtRef.current) {
        const elapsedMs = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (elapsedMs >= settings.timeoutSeconds * 1000) {
          setError('');
          setIsLocked(true);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [supported, isAuthenticated, userId, settings.enabled, settings.timeoutSeconds]);

  const handleUnlock = useCallback(async () => {
    if (verifying) return;
    setVerifying(true);
    setError('');
    try {
      const result = await verifyWithPasskeyForUnlock();
      if (result.success) {
        if (result.sudoToken) {
          useSudoStore.getState().setSudoToken(result.sudoToken, result.expiresAt);
        }
        setIsLocked(false);
        setError('');
      } else if (!result.cancelled) {
        setError(result.error || 'No se pudo verificar tu Passkey.');
      }
    } finally {
      setVerifying(false);
    }
  }, [verifying]);

  if (!supported || !isAuthenticated || !isLocked) return null;

  return (
    <div className="fixed inset-0 z-[200] bg-bg-primary/95 backdrop-blur-2xl flex items-center justify-center p-6 animate-[fade-in_0.18s_ease-out]">
      <div className="w-full max-w-sm rounded-[32px] border border-glass-border bg-bg-primary/80 shadow-2xl p-7 text-center flex flex-col items-center gap-5">
        <div className="relative">
          <div className="w-20 h-20 rounded-3xl bg-accent/15 border border-accent/30 text-accent flex items-center justify-center shadow-lg shadow-accent/15">
            <FaFingerprint size={38} />
          </div>
          <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-bg-primary border border-glass-border text-emerald-500 flex items-center justify-center">
            <FaShieldHalved size={13} />
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl font-black text-text-primary tracking-tight">
            Sesión bloqueada
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
            Por tu seguridad, confirma con tu Passkey (Face ID, Touch ID o huella) para volver a entrar.
          </p>
        </div>

        {error && (
          <div className="w-full rounded-xl px-3.5 py-2.5 bg-red-500/10 border border-red-500/25 text-red-400 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="w-full flex flex-col gap-2.5 pt-1">
          <Button
            type="button"
            variant="filled"
            size="lg"
            loading={verifying}
            disabled={verifying}
            onClick={handleUnlock}
            icon={!verifying ? <FaFingerprint size={17} /> : undefined}
            className="w-full justify-center rounded-2xl font-black"
          >
            Desbloquear con Passkey
          </Button>
          <button
            type="button"
            onClick={() => {
              setIsLocked(false);
              onLogout?.();
            }}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-text-secondary hover:text-red-400 hover:bg-red-500/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <FaRightFromBracket size={12} />
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
}
