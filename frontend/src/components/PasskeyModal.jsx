/* frontend/src/components/PasskeyModal.jsx */
import React, { useEffect, useState, useCallback } from 'react';
import { Button, Input, Switch } from 'glisse';
import {
  FaCircleCheck,
  FaClock,
  FaCloud,
  FaFingerprint,
  FaKey,
  FaLock,
  FaPlus,
  FaShieldHalved,
  FaTrash,
  FaTriangleExclamation,
} from 'react-icons/fa6';
import ModalPortal from './ModalPortal';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import Spinner from './Spinner';
import useModalLock from '../hooks/useModalLock';
import { useToast } from '../hooks/useToast';
import {
  deletePasskey,
  isPasskeySupported,
  listPasskeys,
  registerPasskey,
} from '../services/passkeyService';
import {
  PWA_LOCK_TIMEOUT_OPTIONS,
  isPwaQuickLockSupported,
  readPwaQuickLockSettings,
  savePwaQuickLockSettings,
  verifyWithPasskeyForUnlock,
} from '../services/pwaQuickLockService';

const formatDate = (value) => {
  if (!value) return 'Nunca';
  try {
    return new Date(value).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
};

export default function PasskeyModal({ isOpen, onClose, userId, onCountChange }) {
  useModalLock(isOpen);
  const { addToast } = useToast();

  const supported = isPasskeySupported();
  const quickLockSupported = isPwaQuickLockSupported();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [lockBusy, setLockBusy] = useState(false);
  const [passkeys, setPasskeys] = useState([]);
  const [newName, setNewName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [lockSettings, setLockSettings] = useState(() => readPwaQuickLockSettings(userId));

  const loadPasskeys = useCallback(async () => {
    setLoading(true);
    try {
      const items = await listPasskeys();
      setPasskeys(items);
      onCountChange?.(items.length);
    } catch (err) {
      addToast(err?.message || 'No se pudieron cargar tus Passkeys.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, onCountChange]);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDeleteId(null);
    setNewName('');
    setLockSettings(readPwaQuickLockSettings(userId));
    loadPasskeys();
  }, [isOpen, userId, loadPasskeys]);

  if (!isOpen) return null;

  const handleAdd = async (e) => {
    if (e) e.preventDefault();
    if (busy || !supported) return;
    setBusy(true);
    try {
      const res = await registerPasskey(newName);
      setNewName('');
      const created = res?.passkey;
      if (created) {
        setPasskeys((prev) => {
          const next = [created, ...prev];
          onCountChange?.(next.length);
          return next;
        });
      } else {
        await loadPasskeys();
      }
      addToast('Passkey añadida. Ya puedes entrar con Face ID o huella.', 'success');
    } catch (err) {
      if (!err?.cancelled) {
        addToast(err?.message || 'No se pudo registrar la Passkey.', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await deletePasskey(id);
      let remaining = 0;
      setPasskeys((prev) => {
        const next = prev.filter((item) => item.id !== id);
        remaining = next.length;
        onCountChange?.(next.length);
        return next;
      });
      if (remaining === 0 && lockSettings.enabled && userId) {
        const updated = savePwaQuickLockSettings(userId, { ...lockSettings, enabled: false });
        setLockSettings(updated);
      }
      setConfirmDeleteId(null);
      addToast('Passkey eliminada de tu cuenta.', 'success');
    } catch (err) {
      addToast(err?.message || 'No se pudo eliminar la Passkey.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleQuickLock = async () => {
    if (lockBusy || !quickLockSupported || !userId || passkeys.length === 0) return;
    const enabling = !lockSettings.enabled;
    setLockBusy(true);
    try {
      const check = await verifyWithPasskeyForUnlock();
      if (!check.success) {
        if (!check.cancelled) {
          addToast(check.error || 'No se pudo verificar tu Passkey.', 'error');
        }
        return;
      }
      const updated = savePwaQuickLockSettings(userId, {
        ...lockSettings,
        enabled: enabling,
      });
      setLockSettings(updated);
      addToast(
        enabling
          ? 'Bloqueo rápido activado en este navegador'
          : 'Bloqueo rápido desactivado',
        'success'
      );
    } finally {
      setLockBusy(false);
    }
  };

  const handleQuickLockTimeout = (timeoutSeconds) => {
    if (lockBusy || !userId) return;
    const updated = savePwaQuickLockSettings(userId, {
      ...lockSettings,
      timeoutSeconds,
    });
    setLockSettings(updated);
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={!busy && !deletingId ? onClose : undefined}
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
                <FaKey size={17} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-text-primary leading-tight truncate">
                  Passkeys (Face ID / Huella)
                </h3>
                <p className="text-xs font-medium text-text-secondary truncate mt-0.5">
                  Inicia sesión en 1 toque sin contraseña
                </p>
              </div>
            </div>
            <LiquidGlassCloseButton size="md" onClick={onClose} data-glisse-refraction="off" />
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto space-y-4">
            {/* Estado de soporte */}
            <div
              className={`rounded-2xl p-4 border flex items-start gap-3 ${
                supported
                  ? 'bg-emerald-500/10 border-emerald-500/25'
                  : 'bg-amber-500/10 border-amber-500/25'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  supported
                    ? 'bg-emerald-500/20 text-emerald-500'
                    : 'bg-amber-500/20 text-amber-500'
                }`}
              >
                {supported ? <FaCircleCheck size={17} /> : <FaTriangleExclamation size={17} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-text-primary">
                  {supported
                    ? 'Compatible con este navegador'
                    : 'Passkeys no disponibles aquí'}
                </p>
                <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                  {supported
                    ? 'Usa Face ID, Touch ID, huella o Windows Hello para entrar de forma instantánea y resistente al phishing.'
                    : 'Abre Pro Fitness Glass desde Chrome, Safari, Edge o Firefox bajo HTTPS para registrar una Passkey. En la app instalada puedes usar el bloqueo biométrico.'}
                </p>
              </div>
            </div>

            {/* Formulario para añadir nueva Passkey */}
            {supported && (
              <form
                onSubmit={handleAdd}
                className="rounded-2xl p-4 border border-glass-border bg-black/[0.03] dark:bg-white/[0.03] space-y-3"
              >
                <div>
                  <label
                    htmlFor="passkey-name-input"
                    className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1.5"
                  >
                    Nombre del dispositivo (opcional)
                  </label>
                  <Input
                    id="passkey-name-input"
                    type="text"
                    maxLength={80}
                    placeholder="Ej: iPhone de Dylan, MacBook, PC"
                    icon={<FaFingerprint size={15} />}
                    clearable
                    size="md"
                    value={newName}
                    onValueChange={setNewName}
                  />
                </div>
                <Button
                  type="submit"
                  variant="filled"
                  size="md"
                  loading={busy}
                  disabled={busy}
                  icon={!busy ? <FaPlus size={14} /> : undefined}
                  className="w-full justify-center rounded-xl font-bold"
                >
                  Añadir Passkey
                </Button>
              </form>
            )}

            {/* Lista de Passkeys registradas */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                  Tus Passkeys ({passkeys.length})
                </span>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Spinner size={28} />
                </div>
              ) : passkeys.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-glass-border p-5 text-center">
                  <FaShieldHalved size={24} className="mx-auto text-text-muted mb-2 opacity-70" />
                  <p className="text-sm font-bold text-text-primary">
                    Aún no tienes Passkeys
                  </p>
                  <p className="text-xs text-text-secondary mt-1">
                    Añade una para olvidarte de escribir contraseñas y códigos 2FA en tus dispositivos de confianza.
                  </p>
                </div>
              ) : (
                passkeys.map((item) => {
                  const isConfirming = confirmDeleteId === item.id;
                  const isDeleting = deletingId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl p-3.5 border border-glass-border bg-black/[0.025] dark:bg-white/[0.03] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-xl bg-accent/12 text-accent flex items-center justify-center shrink-0">
                          <FaFingerprint size={17} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-text-primary truncate">
                              {item.name || 'Passkey'}
                            </p>
                            {item.backed_up && (
                              <span
                                title="Sincronizada en la nube (iCloud / Google Password Manager)"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/15 text-sky-400"
                              >
                                <FaCloud size={9} /> Nube
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-text-secondary mt-0.5 truncate">
                            Creada {formatDate(item.created_at)} · Último uso: {formatDate(item.last_used_at)}
                          </p>
                        </div>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDelete(item.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-500 text-white text-[11px] font-bold hover:bg-red-600 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {isDeleting ? '...' : 'Borrar'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg bg-black/10 dark:bg-white/10 text-text-secondary text-[11px] font-bold cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Eliminar ${item.name || 'Passkey'}`}
                          className="w-8 h-8 rounded-xl flex items-center justify-center text-text-muted hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                        >
                          <FaTrash size={13} />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Bloqueo rápido en Web/PWA con Passkey */}
            {quickLockSupported && passkeys.length > 0 && (
              <div className="rounded-2xl p-4 border border-glass-border bg-black/[0.03] dark:bg-white/[0.03] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
                      <FaLock size={13} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-text-primary leading-tight">
                          Bloqueo rápido de pestaña
                        </p>
                        {!lockSettings.enabled && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/15 border border-accent/30 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-accent">
                            <span className="size-1.5 rounded-full bg-accent animate-pulse" aria-hidden="true" />
                            Nuevo
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-text-secondary mt-0.5">
                        Pide tu Passkey al volver tras salir de la app
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={lockSettings.enabled}
                    disabled={lockBusy}
                    onCheckedChange={handleToggleQuickLock}
                    aria-label="Activar bloqueo rápido con Passkey"
                  />
                </div>

                {lockSettings.enabled && (
                  <div className="pt-2 border-t border-glass-border/60 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-text-secondary">
                      <FaClock size={11} />
                      <span>Bloquear al volver tras</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PWA_LOCK_TIMEOUT_OPTIONS.map((opt) => {
                        const active = lockSettings.timeoutSeconds === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={lockBusy}
                            onClick={() => handleQuickLockTimeout(opt.value)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                              active
                                ? 'bg-accent text-accent-contrast shadow-sm'
                                : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Nota de seguridad */}
            <p className="text-[11px] text-text-muted leading-relaxed px-1">
              Tu clave privada nunca sale de tu dispositivo (o de tu gestor de contraseñas cifrado de Apple/Google). Nosotros solo guardamos la clave pública.
            </p>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
