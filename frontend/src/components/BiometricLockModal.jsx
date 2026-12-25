/* frontend/src/components/BiometricLockModal.jsx */
import React, { useEffect, useState } from 'react';
import { Button, Switch } from 'glisse';
import {
  FaCircleCheck,
  FaClock,
  FaFingerprint,
  FaLock,
  FaLockOpen,
  FaMobileScreenButton,
  FaShieldHalved,
  FaTriangleExclamation,
} from 'react-icons/fa6';
import ModalPortal from './ModalPortal';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import Spinner from './Spinner';
import useModalLock from '../hooks/useModalLock';
import { useToast } from '../hooks/useToast';
import {
  BIOMETRIC_TIMEOUT_OPTIONS,
  checkBiometricAvailability,
  isBiometricPlatformSupported,
  readBiometricSettings,
  saveBiometricSettings,
  verifyBiometricIdentity,
} from '../services/biometricLockService';

export default function BiometricLockModal({ isOpen, onClose, userId, onSettingsChange }) {
  useModalLock(isOpen);
  const { addToast } = useToast();

  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [availability, setAvailability] = useState({
    supported: isBiometricPlatformSupported(),
    isAvailable: false,
    label: 'Comprobando sensor…',
    hasBiometricEnrollment: false,
    deviceIsSecure: false,
  });
  const [settings, setSettings] = useState(() => readBiometricSettings(userId));

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setSettings(readBiometricSettings(userId));
    setChecking(true);
    checkBiometricAvailability()
      .then((res) => {
        if (active) setAvailability(res);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, userId]);

  if (!isOpen) return null;

  const canConfigure = availability.supported && availability.isAvailable && !checking;

  const handleToggle = async () => {
    if (busy || !canConfigure) return;
    const enabling = !settings.enabled;
    setBusy(true);
    try {
      const verify = await verifyBiometricIdentity({
        title: enabling ? 'Activar bloqueo biométrico' : 'Desactivar bloqueo biométrico',
        subtitle: availability.label,
        reason: enabling
          ? 'Confirma tu identidad para activar el bloqueo de la app'
          : 'Confirma tu identidad para desactivar el bloqueo',
        allowCredentialOnly: !availability.hasBiometricEnrollment && availability.deviceIsSecure,
      });

      if (!verify.success) {
        if (!verify.cancelled) {
          addToast(verify.error || 'No se pudo verificar tu identidad.', 'error');
        }
        return;
      }

      const updated = saveBiometricSettings(userId, {
        ...settings,
        enabled: enabling,
      });
      setSettings(updated);
      onSettingsChange?.(updated);
      addToast(
        enabling
          ? 'Bloqueo biométrico activado en este dispositivo'
          : 'Bloqueo biométrico desactivado',
        'success'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTimeoutChange = (timeoutSeconds) => {
    if (busy) return;
    const updated = saveBiometricSettings(userId, {
      ...settings,
      timeoutSeconds,
    });
    setSettings(updated);
    onSettingsChange?.(updated);
  };

  const handleTest = async () => {
    if (busy || !canConfigure) return;
    setBusy(true);
    try {
      const verify = await verifyBiometricIdentity({
        title: 'Probar desbloqueo',
        subtitle: availability.label,
        reason: 'Verifica que tu huella o rostro funcionan correctamente',
        allowCredentialOnly: !availability.hasBiometricEnrollment && availability.deviceIsSecure,
      });
      if (verify.success) {
        addToast('¡Verificación correcta!', 'success');
      } else if (!verify.cancelled) {
        addToast(verify.error || 'No se pudo completar la prueba.', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={!busy ? onClose : undefined}
        className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-[32px] sm:rounded-[28px] bg-bg-primary border border-glass-border shadow-2xl overflow-hidden pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-0 animate-[slide-up_0.25s_ease-out]"
        >
          {/* Tirador móvil */}
          <div className="w-11 h-1.5 bg-black/15 dark:bg-white/25 rounded-full mx-auto mt-3.5 sm:hidden shrink-0" />

          {/* Header */}
          <div className="px-5 py-4 border-b border-glass-border flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/25 text-accent flex items-center justify-center shrink-0">
                <FaFingerprint size={19} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-text-primary leading-tight truncate">
                  Huella o rostro
                </h3>
                <p className="text-xs font-medium text-text-secondary truncate mt-0.5">
                  Bloqueo rápido en este dispositivo
                </p>
              </div>
            </div>
            <LiquidGlassCloseButton size="md" onClick={onClose} data-glisse-refraction="off" />
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto space-y-4">
            {/* Estado del sensor */}
            <div
              className={`rounded-2xl p-4 border flex items-start gap-3 ${
                checking
                  ? 'bg-black/5 dark:bg-white/5 border-glass-border'
                  : availability.supported && availability.isAvailable
                  ? 'bg-emerald-500/10 border-emerald-500/25'
                  : 'bg-amber-500/10 border-amber-500/25'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  checking
                    ? 'bg-black/10 dark:bg-white/10 text-text-secondary'
                    : availability.supported && availability.isAvailable
                    ? 'bg-emerald-500/20 text-emerald-500'
                    : 'bg-amber-500/20 text-amber-500'
                }`}
              >
                {checking ? (
                  <Spinner size={16} />
                ) : !availability.supported ? (
                  <FaMobileScreenButton size={16} />
                ) : availability.isAvailable ? (
                  <FaCircleCheck size={16} />
                ) : (
                  <FaTriangleExclamation size={16} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-text-primary leading-snug">
                  {checking
                    ? 'Comprobando disponibilidad…'
                    : !availability.supported
                    ? 'Disponible en la app Android'
                    : availability.isAvailable
                    ? availability.label
                    : 'Configura un bloqueo en tu móvil'}
                </div>
                <p className="text-xs font-medium text-text-secondary mt-0.5 leading-relaxed">
                  {checking
                    ? 'Detectando el sensor biométrico del dispositivo.'
                    : !availability.supported
                    ? 'Abre Pro Fitness Glass desde la app instalada para proteger tu cuenta con huella o reconocimiento facial.'
                    : availability.isAvailable
                    ? availability.hasBiometricEnrollment
                      ? 'Listo para bloquear y desbloquear la app con tu biometría.'
                      : 'No hay huella/rostro registrado; se usará tu PIN o patrón.'
                    : 'Activa una huella dactilar, reconocimiento facial o PIN en los Ajustes de Android y vuelve aquí.'}
                </p>
              </div>
            </div>

            {/* Interruptor principal */}
            <div
              onClick={canConfigure && !busy ? handleToggle : undefined}
              className={`rounded-2xl p-4 border border-glass-border flex items-center justify-between gap-3 transition-colors select-none ${
                canConfigure && !busy
                  ? 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer'
                  : 'bg-black/5 dark:bg-white/5 opacity-60 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    settings.enabled ? 'bg-accent/15 text-accent' : 'bg-black/10 dark:bg-white/10 text-text-secondary'
                  }`}
                >
                  {settings.enabled ? <FaLock size={16} /> : <FaLockOpen size={16} />}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-text-primary leading-tight">
                    Bloquear app al abrir
                  </div>
                  <div className="text-xs font-medium text-text-secondary mt-0.5">
                    {settings.enabled ? 'Protección activa en este móvil' : 'Desactivado actualmente'}
                  </div>
                </div>
              </div>
              <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 shrink-0">
                {busy && <Spinner size={14} />}
                <Switch
                  checked={Boolean(settings.enabled)}
                  onCheckedChange={() => {
                    if (canConfigure && !busy) void handleToggle();
                  }}
                  disabled={!canConfigure || busy}
                  aria-label="Bloquear app al abrir"
                />
              </div>
            </div>

            {/* Tiempo de espera antes de pedir desbloqueo */}
            <div className={`space-y-2.5 ${!settings.enabled ? 'opacity-55' : ''}`}>
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-text-secondary px-1">
                <FaClock size={12} className="text-accent" />
                <span>Pedir desbloqueo al volver tras</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BIOMETRIC_TIMEOUT_OPTIONS.map((opt) => {
                  const active = settings.timeoutSeconds === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={busy || !availability.supported}
                      onClick={() => handleTimeoutChange(opt.value)}
                      className={`py-2.5 px-2 rounded-xl text-xs font-extrabold border transition-all active:scale-95 ${
                        active
                          ? 'bg-accent text-accent-contrast border-accent shadow-sm'
                          : 'bg-black/5 dark:bg-white/5 text-text-secondary border-glass-border hover:bg-black/10 dark:hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nota de privacidad */}
            <div className="flex items-start gap-2.5 px-1 text-[11px] font-medium text-text-secondary leading-relaxed">
              <FaShieldHalved size={13} className="text-accent shrink-0 mt-0.5" />
              <span>
                Tu huella o rostro nunca sale de tu móvil: la verificación la gestiona únicamente el sistema operativo Android.
              </span>
            </div>

            {/* Botones de acción */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {canConfigure && (
                <Button
                  type="button"
                  variant="glass"
                  size="md"
                  data-glisse-refraction="off"
                  disabled={busy}
                  onClick={handleTest}
                  className="w-full sm:flex-1 !rounded-2xl font-bold justify-center gap-2"
                >
                  <FaFingerprint size={14} />
                  <span>Probar</span>
                </Button>
              )}
              <Button
                type="button"
                variant="filled"
                size="md"
                tint="var(--color-accent)"
                data-glisse-refraction="off"
                onClick={onClose}
                className="w-full sm:flex-1 !rounded-2xl font-extrabold justify-center !text-[var(--btn-accent-text,#09090b)]"
              >
                Listo
              </Button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
