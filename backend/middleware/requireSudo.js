/* backend/middleware/requireSudo.js */
import jwt from 'jsonwebtoken';
import models from '../models/index.js';

const { User } = models;

export const SUDO_TTL_SECONDS = 10 * 60; // 10 minutos

export const issueSudoToken = ({ userId, sessionId, method }) => {
  const token = jwt.sign(
    {
      purpose: 'sudo',
      userId,
      sessionId: sessionId || null,
      method: method || 'unknown',
    },
    process.env.JWT_SECRET,
    { expiresIn: SUDO_TTL_SECONDS }
  );
  return {
    sudoToken: token,
    expiresIn: SUDO_TTL_SECONDS,
    expiresAt: Date.now() + SUDO_TTL_SECONDS * 1000,
  };
};

export const verifySudoTokenFromRequest = (req) => {
  const rawToken = req.headers['x-sudo-token'];
  if (!rawToken || typeof rawToken !== 'string') return null;
  try {
    const decoded = jwt.verify(rawToken, process.env.JWT_SECRET);
    if (decoded?.purpose !== 'sudo') return null;
    if (Number(decoded.userId) !== Number(req.user?.userId)) return null;
    if (decoded.sessionId && req.userSessionId && Number(decoded.sessionId) !== Number(req.userSessionId)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
};

export const requireSudo = (req, res, next) => {
  const decoded = verifySudoTokenFromRequest(req);
  if (!decoded) {
    return res.status(403).json({
      error: 'Por seguridad, confirma tu identidad antes de realizar esta acción.',
      code: 'SUDO_REQUIRED',
    });
  }
  req.sudo = decoded;
  next();
};

/**
 * Exige Sudo Mode en PUT /api/users/me/account solo cuando se cambia
 * el email o la contraseña (evita fricción al editar nombre, usuario o foto).
 */
export const requireSudoIfChangingCredentials = async (req, res, next) => {
  try {
    const { email, newPassword } = req.body || {};
    let needsSudo = Boolean(newPassword && String(newPassword).trim().length > 0);

    if (!needsSudo && typeof email === 'string' && email.trim().length > 0) {
      const user = await User.findByPk(req.user.userId, { attributes: ['id', 'email'] });
      if (user && email.trim().toLowerCase() !== String(user.email || '').trim().toLowerCase()) {
        needsSudo = true;
      }
    }

    if (!needsSudo) return next();
    return requireSudo(req, res, next);
  } catch (err) {
    return next(err);
  }
};

export default requireSudo;
