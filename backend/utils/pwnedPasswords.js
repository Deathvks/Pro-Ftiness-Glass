/* backend/utils/pwnedPasswords.js */
import crypto from 'crypto';

const HIBP_TIMEOUT_MS = 2500;
const HIBP_API_BASE = 'https://api.pwnedpasswords.com/range/';

/**
 * Comprueba si una contraseña aparece en filtraciones públicas usando
 * la API gratuita de Have I Been Pwned con k-anonymity:
 * - Solo se envían los primeros 5 caracteres hexadecimales del hash SHA-1.
 * - La contraseña real y el resto del hash nunca salen del servidor.
 * - Fail-open: si la API externa falla o tarda más de 2,5 s, permite continuar.
 */
export const checkPwnedPassword = async (password) => {
  if (!password || typeof password !== 'string') {
    return { compromised: false, count: 0, checked: false };
  }

  const sha1 = crypto.createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HIBP_TIMEOUT_MS);

  try {
    const response = await fetch(`${HIBP_API_BASE}${prefix}`, {
      headers: {
        'Add-Padding': 'true',
        'User-Agent': 'ProFitnessGlass-PasswordCheck',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return { compromised: false, count: 0, checked: false };
    }

    const body = await response.text();
    const lines = body.split(/\r?\n/);

    for (const line of lines) {
      const sepIdx = line.indexOf(':');
      if (sepIdx === -1) continue;
      const hashSuffix = line.slice(0, sepIdx).trim().toUpperCase();
      if (hashSuffix === suffix) {
        const count = Number.parseInt(line.slice(sepIdx + 1).trim(), 10) || 0;
        if (count > 0) {
          return { compromised: true, count, checked: true };
        }
        return { compromised: false, count: 0, checked: true };
      }
    }

    return { compromised: false, count: 0, checked: true };
  } catch {
    return { compromised: false, count: 0, checked: false };
  } finally {
    clearTimeout(timeout);
  }
};

export const formatPwnedPasswordError = (count = 0) => {
  const formatted = count > 0 ? count.toLocaleString('es-ES') : '';
  return formatted
    ? `Esta contraseña ha aparecido en filtraciones públicas de datos (${formatted} veces). Por tu seguridad, elige otra diferente.`
    : 'Esta contraseña ha aparecido en filtraciones públicas de datos. Por tu seguridad, elige otra diferente.';
};
