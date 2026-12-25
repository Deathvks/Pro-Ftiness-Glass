/* backend/utils/authCookies.js */

const resolveSameSite = () => {
  const override = String(process.env.COOKIE_SAME_SITE || '').trim().toLowerCase();
  if (override === 'strict' || override === 'lax' || override === 'none') {
    return override;
  }
  return 'lax';
};

export const getAuthCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production' || !!process.env.MYSQL_HOST;
  const sameSite = resolveSameSite();
  return {
    httpOnly: true,
    secure: isProduction || sameSite === 'none', // Obligatorio en HTTPS (producción / SameSite=None)
    sameSite, // 'lax' protege frente a CSRF ahora que web y API comparten profitnessglass.es
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 días
    path: '/'
  };
};

export const setAuthCookie = (res, token) => {
  if (!res || !token) return;
  res.cookie('token', token, getAuthCookieOptions());
};

export const clearAuthCookie = (res) => {
  if (!res) return;
  const options = getAuthCookieOptions();
  delete options.maxAge;
  res.clearCookie('token', options);
};
