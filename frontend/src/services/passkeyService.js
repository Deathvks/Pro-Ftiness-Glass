/* frontend/src/services/passkeyService.js */
import { Capacitor } from '@capacitor/core';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import apiClient from './apiClient';

export const isPasskeySupported = () => {
  try {
    if (typeof window === 'undefined') return false;
    if (Capacitor.isNativePlatform()) return false;
    if (!window.isSecureContext) return false;
    return browserSupportsWebAuthn();
  } catch {
    return false;
  }
};

const formatPasskeyError = (err, fallback) => {
  if (!err) return fallback;
  const name = err.name || '';
  const msg = String(err.message || '');

  if (name === 'NotAllowedError' || name === 'AbortError') {
    const e = new Error('Operación cancelada o tiempo agotado.');
    e.cancelled = true;
    return e;
  }
  if (name === 'InvalidStateError') {
    return new Error('Este dispositivo ya tiene una Passkey registrada para tu cuenta.');
  }
  if (name === 'SecurityError') {
    return new Error('Las Passkeys requieren HTTPS y un dominio autorizado.');
  }
  if (name === 'NotSupportedError') {
    return new Error('Tu navegador o dispositivo no soporta este tipo de Passkey.');
  }
  if (msg) return err;
  return new Error(fallback);
};

export const listPasskeys = async () => {
  const data = await apiClient('/auth/passkeys', { method: 'GET' });
  return Array.isArray(data?.passkeys) ? data.passkeys : [];
};

export const registerPasskey = async (name = '') => {
  if (!isPasskeySupported()) {
    throw new Error('Tu navegador o entorno actual no soporta Passkeys.');
  }

  const { options } = await apiClient('/auth/passkeys/register/options', {
    method: 'POST',
    body: {},
  });

  let attestation;
  try {
    attestation = await startRegistration({ optionsJSON: options });
  } catch (err) {
    throw formatPasskeyError(err, 'No se pudo crear la Passkey en tu dispositivo.');
  }

  return apiClient('/auth/passkeys/register/verify', {
    method: 'POST',
    body: {
      response: attestation,
      name: String(name || '').trim().slice(0, 80),
    },
  });
};

export const deletePasskey = async (id) => {
  return apiClient(`/auth/passkeys/${id}`, { method: 'DELETE' });
};

export const loginWithPasskey = async ({ email = '', rememberMe = true } = {}) => {
  if (!isPasskeySupported()) {
    throw new Error('Tu navegador no soporta inicio de sesión con Passkey.');
  }

  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const { options, challengeId } = await apiClient('/auth/passkeys/login/options', {
    method: 'POST',
    body: cleanEmail ? { email: cleanEmail } : {},
  });

  let assertion;
  try {
    assertion = await startAuthentication({ optionsJSON: options });
  } catch (err) {
    throw formatPasskeyError(err, 'No se pudo verificar la Passkey.');
  }

  return apiClient('/auth/passkeys/login/verify', {
    method: 'POST',
    body: {
      response: assertion,
      challengeId,
      rememberMe: Boolean(rememberMe),
    },
  });
};
