/* backend/utils/ipGeo.js */
const GEO_CACHE_TTL_MS = 15 * 60 * 1000;
const GEO_CACHE_MAX_SIZE = 1000;
const geoCache = new Map();

export const getCleanClientIp = (req) => {
  if (!req) return '127.0.0.1';
  const headers = req.headers || {};
  const cfIp = headers['cf-connecting-ip'];
  if (cfIp && typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.split(',')[0].trim();
  }
  const forwarded = headers['x-forwarded-for'];
  if (forwarded && typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const raw = req.ip || req.socket?.remoteAddress || '127.0.0.1';
  return String(raw).split(',')[0].trim();
};

export const isPrivateOrLocalIp = (ip) => {
  if (!ip || typeof ip !== 'string') return true;
  const clean = ip.replace(/^::ffff:/i, '').trim().toLowerCase();
  if (
    !clean ||
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === 'localhost' ||
    clean === 'ip desconocida' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    clean.startsWith('169.254.') ||
    clean.startsWith('fc') ||
    clean.startsWith('fd') ||
    clean.startsWith('fe80:')
  ) {
    return true;
  }
  const match172 = clean.match(/^172\.(\d{1,3})\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
};

export const formatLocationLabel = (city, country) => {
  return [city, country].map((v) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean).join(', ');
};

export const resolveGeoFromIp = async (ipAddress, req = null) => {
  const cleanIp = typeof ipAddress === 'string'
    ? ipAddress.split(',')[0].trim()
    : getCleanClientIp(req);

  // 1. Cabecera gratuita de Cloudflare (prioritaria si está activa)
  const cfCountryRaw = req?.headers?.['cf-ipcountry'];
  const cfCountry = typeof cfCountryRaw === 'string' ? cfCountryRaw.trim().toUpperCase() : '';
  const hasCfCountry = /^[A-Z]{2}$/.test(cfCountry) && cfCountry !== 'XX' && cfCountry !== 'T1';

  const cfCityRaw = req?.headers?.['cf-ipcity'];
  const cfCity = typeof cfCityRaw === 'string' && cfCityRaw.trim()
    ? cfCityRaw.trim().slice(0, 100)
    : null;

  if (hasCfCountry && cfCity) {
    return { country: cfCountry, city: cfCity };
  }

  if (isPrivateOrLocalIp(cleanIp)) {
    return { country: hasCfCountry ? cfCountry : null, city: cfCity };
  }

  const now = Date.now();
  const cached = geoCache.get(cleanIp);
  if (cached && now - cached.ts < GEO_CACHE_TTL_MS) {
    return {
      country: hasCfCountry ? cfCountry : cached.country,
      city: cfCity || cached.city,
    };
  }

  let country = hasCfCountry ? cfCountry : null;
  let city = cfCity;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(`http://ip-api.com/json/${encodeURIComponent(cleanIp)}?fields=status,countryCode,city`, {
      signal: controller.signal,
    });
    if (response.ok) {
      const data = await response.json();
      if (data?.status === 'success') {
        if (!country && typeof data.countryCode === 'string') {
          country = data.countryCode.trim().toUpperCase().slice(0, 8) || null;
        }
        if (!city && typeof data.city === 'string') {
          city = data.city.trim().slice(0, 100) || null;
        }
      }
    }
  } catch {
    // Silencioso para no bloquear logins si el servicio externo falla o hace timeout
  } finally {
    clearTimeout(timeout);
  }

  if (country || city) {
    if (geoCache.size >= GEO_CACHE_MAX_SIZE) {
      const oldestKey = geoCache.keys().next().value;
      if (oldestKey !== undefined) geoCache.delete(oldestKey);
    }
    geoCache.set(cleanIp, { country, city, ts: now });
  }

  return { country, city };
};
