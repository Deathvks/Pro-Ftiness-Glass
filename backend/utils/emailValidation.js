/* backend/utils/emailValidation.js */

export const STRICT_EMAIL_RE = /^[^\s@<>"'\\`]+@[^\s@<>"'\\`]+\.[^\s@<>"'\\`.]{2,}$/;

export const BLOCKED_EMAIL_DOMAINS = new Set([
  // Dominios reservados / de prueba (RFC 2606 / RFC 6761)
  'example.com', 'example.org', 'example.net',
  'test.com', 'testing.com', 'invalid.com',
  'foo.com', 'bar.com', 'localhost',
  // Correos desechables / temporales frecuentes
  'mailinator.com', '10minutemail.com', '10minutemail.net',
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamailblock.com',
  'sharklasers.com', 'grr.la',
  'yopmail.com', 'yopmail.fr', 'yopmail.net',
  'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempail.com',
  'throwawaymail.com', 'trashmail.com', 'trashmail.net', 'dispostable.com',
  'getnada.com', 'nada.email', 'fakeinbox.com', 'maildrop.cc',
  'mintemail.com', 'mohmal.com', 'emailondeck.com', 'mytemp.email',
  'burnermail.io', 'mailnesia.com', 'spamgourmet.com', 'crazymailing.com',
  'dropmail.me', 'inboxkitten.com', 'moakt.com', 'tmpmail.org', 'tmpmail.net',
  'tmail.ws', '1secmail.com', '1secmail.org', '1secmail.net',
]);

export const BLOCKED_EMAIL_SUFFIXES = [
  '.example', '.example.com', '.example.org', '.example.net',
  '.invalid', '.test', '.localhost', '.local', '.onion', '.internal',
];

export const isBlockedEmailDomain = (email = '') => {
  if (typeof email !== 'string') return true;
  const atIdx = email.lastIndexOf('@');
  if (atIdx < 0) return true;
  const domain = email.slice(atIdx + 1).toLowerCase().trim();
  if (!domain) return true;
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) return true;
  return BLOCKED_EMAIL_SUFFIXES.some((suffix) => domain.endsWith(suffix));
};

/**
 * Limpia texto de una sola línea: exige string, elimina saltos de línea y caracteres de control.
 */
export const cleanSingleLine = (value, maxLength = 200) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\t\0-\x1F\x7F]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLength);
};

/**
 * Limpia texto multilínea: exige string, conserva \n pero elimina \0 y otros caracteres de control.
 */
export const cleanMultiline = (value, maxLength = 2000) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\0-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLength);
};

export const cleanHeaderText = (value, maxLength = 200) =>
  cleanSingleLine(value, maxLength).replace(/[<>]/g, '');
