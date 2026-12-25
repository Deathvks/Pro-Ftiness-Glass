/* frontend/src/components/SudoModal.jsx */
import React, { useEffect, useState } from 'react';
import { Button, Input } from 'glisse';
import { startAuthentication } from '@simplewebauthn/browser';
import {
  FaEnvelope,
  FaFingerprint,
  FaLock,
  FaMobileScreenButton,
  FaShieldHalved,
} from 'react-icons/fa6';
import ModalPortal from './ModalPortal';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import Spinner from './Spinner';
import useModalLock from '../hooks/useModalLock';
import { useToast } from '../hooks/useToast';
import useSudoStore from '../store/sudoStore';
import apiClient from '../services/apiClient';
import { isPasskeySupported } from '../services/passkeyService';

export default function SudoModal() {
  const isOpen = useSudoStore((state) => state.isOpen);
  const resolveVerification = useSudoStore((state) => state.resolveVerification);
  const cancelVerification = useSudoStore((state) => state.cancelVerification);
  const { addToast } = useToast();

  useModalLock(isOpen);

  const [loadingMethods, setLoadingMethods] = useState(true);
  const [methods, setMethods] = useState({
    hasPassword: false,
    twoFactorEnabled: false,
    twoFactorMethod: null,
    hasPasskeys: false,
    email: '',
  });
  const [activeMethod, setActiveMethod] = useState('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [error, setError] = useState('');

  const passkeySupported = isPasskeySupported();

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingMethods(true);
    setPassword('');
    setCode('');
    setError('');
    setEmailSent(false);

    apiClient('/auth/sudo/methods', { method: 'GET', _sudoRetried: true })
      .then((data) => {
        if (!active) return;
        const next = {
          hasPassword: Boolean(data?.hasPassword),
          twoFactorEnabled: Boolean(data?.twoFactorEnabled),
          twoFactorMethod: data?.twoFactorMethod || null,
          hasPasskeys: Boolean(data?.hasPasskeys),
          email: data?.email || '',
        };
        setMethods(next);
        if (next.hasPasskeys && passkeySupported) {
          setActiveMethod('passkey');
        } else if (next.hasPassword) {
          setActiveMethod('password');
        } else if (next.twoFactorEnabled && next.twoFactorMethod === 'app') {
          setActiveMethod('app');
        } else {
          setActiveMethod('email');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'No se pudieron cargar los métodos de confirmación.');
      })
      .finally(() => {
        if (active) setLoadingMethods(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, passkeySupported]);

  if (!isOpen) return null;

  const canUsePasskey = methods.hasPasskeys && passkeySupported;
  const canUsePassword = methods.hasPassword;
  const canUseApp = methods.twoFactorEnabled && methods.twoFactorMethod === 'app';

  const handlePasskeyConfirm = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { options } = await apiClient('/auth/sudo/passkey/options', {
        method: 'POST',
        body: {},
        _sudoRetried: true,
      });
      const assertion = await startAuthentication({ optionsJSON: options });
      const res = await apiClient('/auth/sudo/passkey/verify', {
        method: 'POST',
        body: { response: assertion },
        _sudoRetried: true,
      });
      resolveVerification(res.sudoToken, res.expiresAt);
      addToast('Identidad confirmada (10 min)', 'success');
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') {
        setError('Verificación cancelada. Puedes intentarlo de nuevo o usar otro método.');
      } else {
        setError(err?.message || 'No se pudo confirmar con Passkey.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordConfirm = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!password) {
      setError('Introduce tu contraseña actual.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await apiClient('/auth/sudo/verify-password', {
        method: 'POST',
        body: { password },
        _sudoRetried: true,
      });
      resolveVerification(res.sudoToken, res.expiresAt);
      addToast('Identidad confirmada (10 min)', 'success');
    } catch (err) {
      setError(err?.message || 'Contraseña incorrecta.');
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmailCode = async () => {
    if (sendingEmail) return;
    setSendingEmail(true);
    setError('');
    try {
      await apiClient('/auth/sudo/email-code', {
        method: 'POST',
        body: {},
        _sudoRetried: true,
      });
      setEmailSent(true);
      addToast('Código enviado a tu correo.', 'success');
    } catch (err) {
      setError(err?.message || 'No se pudo enviar el código.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handle2FAConfirm = async (e, methodType) => {
    e.preventDefault();
    if (busy) return;
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 6) {
      setError('Introduce los 6 dígitos del código.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await apiClient('/auth/sudo/verify-2fa', {
        method: 'POST',
        body: { code: clean, method: methodType },
        _sudoRetried: true,
      });
      resolveVerification(res.sudoToken, res.expiresAt);
      addToast('Identidad confirmada (10 min)', 'success');
    } catch (err) {
      setError(err?.message || 'Código incorrecto.');
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const methodTabs = [
    canUsePasskey && { id: 'passkey', label: 'Passkey', icon: FaFingerprint },
    canUsePassword && { id: 'password', label: 'Contraseña', icon: FaLock },
    canUseApp && { id: 'app', label: '2FA App', icon: FaMobileScreenButton },
    { id: 'email', label: 'Email', icon: FaEnvelope },
  ].filter(Boolean);

  return (
    <ModalPortal onClose={!busy ? cancelVerification : undefined}>
      <div
        onClick={!busy ? cancelVerification : undefined}
        className="fixed inset-0 z-[150] bg-black/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-[fade-in_0.18s_ease-out]"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-[32px] sm:rounded-[28px] bg-bg-primary border border-glass-border shadow-2xl overflow-hidden pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] sm:pb-0 animate-[slide-up_0.22s_ease-out]"
        >
          {/* Tirador móvil */}
          <div className="w-11 h-1.5 bg-black/15 dark:bg-white/25 rounded-full mx-auto mt-3.5 sm:hidden shrink-0" />

          {/* Header */}
          <div className="px-5 py-4 border-b border-glass-border flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-500 flex items-center justify-center shrink-0">
                <FaShieldHalved size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-text-primary leading-tight truncate">
                  Confirma tu identidad
                </h3>
                <p className="text-xs font-medium text-text-secondary truncate mt-0.5">
                  Acción sensible · Válido 10 minutos
                </p>
              </div>
            </div>
            <LiquidGlassCloseButton size="md" onClick={cancelVerification} data-glisse-refraction="off" />
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto space-y-4">
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              Para proteger tu cuenta frente a accesos en un dispositivo desbloqueado, verifica que eres tú antes de continuar.
            </p>

            {loadingMethods ? (
              <div className="flex justify-center py-8">
                <Spinner size={28} />
              </div>
            ) : (
              <>
                {methodTabs.length > 1 && (
                  <div className="flex gap-1.5 p-1 rounded-2xl bg-black/5 dark:bg-white/5 border border-glass-border overflow-x-auto">
                    {methodTabs.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeMethod === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setActiveMethod(tab.id);
                            setError('');
                          }}
                          className={`flex-1 min-w-[74px] flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                            isActive
                              ? 'bg-accent text-accent-contrast shadow-sm'
                              : 'text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          <Icon size={12} />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {error && (
                  <div className="rounded-xl px-3.5 py-2.5 bg-red-500/10 border border-red-500/25 text-red-400 text-xs font-semibold">
                    {error}
                  </div>
                )}

                {activeMethod === 'passkey' && canUsePasskey && (
                  <div className="space-y-3 pt-1">
                    <Button
                      type="button"
                      variant="filled"
                      size="lg"
                      loading={busy}
                      disabled={busy}
                      onClick={handlePasskeyConfirm}
                      icon={!busy ? <FaFingerprint size={18} /> : undefined}
                      className="w-full justify-center rounded-2xl font-black"
                    >
                      Confirmar con Passkey / Face ID
                    </Button>
                  </div>
                )}

                {activeMethod === 'password' && canUsePassword && (
                  <form onSubmit={handlePasswordConfirm} className="space-y-3">
                    <Input
                      type="password"
                      autoComplete="current-password"
                      placeholder="Tu contraseña actual"
                      icon={<FaLock size={14} />}
                      size="lg"
                      value={password}
                      onValueChange={(val) => {
                        setPassword(val);
                        if (error) setError('');
                      }}
                    />
                    <Button
                      type="submit"
                      variant="filled"
                      size="lg"
                      loading={busy}
                      disabled={busy || !password}
                      className="w-full justify-center rounded-2xl font-black"
                    >
                      Confirmar y continuar
                    </Button>
                  </form>
                )}

                {activeMethod === 'app' && canUseApp && (
                  <form onSubmit={(e) => handle2FAConfirm(e, 'app')} className="space-y-3">
                    <Input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="Código de 6 dígitos (App 2FA)"
                      icon={<FaMobileScreenButton size={14} />}
                      size="lg"
                      value={code}
                      onValueChange={(val) => {
                        setCode(val.replace(/\D/g, '').slice(0, 6));
                        if (error) setError('');
                      }}
                    />
                    <Button
                      type="submit"
                      variant="filled"
                      size="lg"
                      loading={busy}
                      disabled={busy || code.length !== 6}
                      className="w-full justify-center rounded-2xl font-black"
                    >
                      Verificar código
                    </Button>
                  </form>
                )}

                {activeMethod === 'email' && (
                  <form onSubmit={(e) => handle2FAConfirm(e, 'email')} className="space-y-3">
                    <Button
                      type="button"
                      variant="glass"
                      size="md"
                      loading={sendingEmail}
                      disabled={sendingEmail || busy}
                      onClick={handleSendEmailCode}
                      icon={!sendingEmail ? <FaEnvelope size={14} /> : undefined}
                      className="w-full justify-center rounded-xl font-bold"
                    >
                      {emailSent ? 'Reenviar código al correo' : `Enviar código a ${methods.email || 'tu correo'}`}
                    </Button>
                    <Input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="Código de 6 dígitos"
                      icon={<FaEnvelope size={14} />}
                      size="lg"
                      value={code}
                      onValueChange={(val) => {
                        setCode(val.replace(/\D/g, '').slice(0, 6));
                        if (error) setError('');
                      }}
                    />
                    <Button
                      type="submit"
                      variant="filled"
                      size="lg"
                      loading={busy}
                      disabled={busy || code.length !== 6}
                      className="w-full justify-center rounded-2xl font-black"
                    >
                      Verificar código
                    </Button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
