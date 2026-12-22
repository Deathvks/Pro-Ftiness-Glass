import models from '../models/index.js';
const { SecurityLog, IpBlacklist } = models;
import { Op } from 'sequelize';
import { notifyAdminsOfIpBlock, notifyAdminsOfSecurityAlert } from '../services/securityNotificationService.js';
import { emitToAdmins } from '../services/socketBus.js';
import { getCleanClientIp, resolveGeoFromIp } from '../utils/ipGeo.js';

const BLOCKED_EMIT_THROTTLE_MS = 60 * 1000;
const recentBlockedEmits = new Map();

const emitBlockedAttemptThrottled = (ip, url) => {
  const now = Date.now();
  const prev = recentBlockedEmits.get(ip) || 0;
  if (now - prev < BLOCKED_EMIT_THROTTLE_MS) return;
  recentBlockedEmits.set(ip, now);
  if (recentBlockedEmits.size > 500) {
    const cutoff = now - BLOCKED_EMIT_THROTTLE_MS;
    for (const [k, ts] of recentBlockedEmits.entries()) {
      if (ts < cutoff) recentBlockedEmits.delete(k);
    }
  }
  emitToAdmins('admin_security_event', {
    eventType: 'BLOCKED_ACCESS_ATTEMPT',
    ipAddress: ip,
    details: `Intento de acceso a ${url} desde IP bloqueada.`,
    severity: 'medium',
    createdAt: new Date(now).toISOString(),
  });
};

// Helper universal para extraer la IP limpia del cliente (incluye soporte Cloudflare)
export const getClientIp = (req) => getCleanClientIp(req);

// Middleware global para bloquear IPs en lista negra
export const checkBlacklist = async (req, res, next) => {
  try {
    const ip = getClientIp(req);
    
    if (!ip) return next();

    const blocked = await IpBlacklist.findOne({
      where: {
        ipAddress: ip,
        [Op.or]: [
          { expiresAt: null },
          { expiresAt: { [Op.gt]: new Date() } }
        ]
      }
    });

    if (blocked) {
      // Registramos que intentó entrar estando bloqueado
      console.log(`[SECURITY LOG] Intento de acceso de IP bloqueada: ${ip}`);
      await SecurityLog.create({
        eventType: 'BLOCKED_ACCESS_ATTEMPT',
        ipAddress: ip,
        userAgent: req.headers['user-agent'] || 'Unknown',
        details: `Intento de acceso a ${req.originalUrl} desde IP bloqueada.`
      });
      emitBlockedAttemptThrottled(ip, req.originalUrl);
      void notifyAdminsOfSecurityAlert({
        eventType: 'BLOCKED_ACCESS_ATTEMPT',
        ipAddress: ip,
        title: `Ataque bloqueado (${ip})`,
        message: `La IP bloqueada ${ip} intentó acceder a ${req.originalUrl}.`,
        details: req.originalUrl,
        reason: blocked.reason,
        severity: 'medium',
        cooldownMs: 10 * 60 * 1000,
      });
      return res.status(403).json({ error: 'Tu dirección IP ha sido bloqueada temporalmente por motivos de seguridad.' });
    }

    next();
  } catch (error) {
    console.error('Error en checkBlacklist middleware:', error);
    next();
  }
};

// Función útil para registrar eventos manualmente en controladores
export const logSecurityEvent = async ({ eventType, ipAddress, userId, userAgent, details, country: preCountry = null, city: preCity = null, req = null }) => {
  try {
    let country = preCountry || null;
    let city = preCity || null;

    let cleanIp = ipAddress;
    if (cleanIp && typeof cleanIp === 'string' && cleanIp.includes(',')) {
      cleanIp = cleanIp.split(',')[0].trim();
    }
    const targetIp = cleanIp || '127.0.0.1';

    if (!country && !city) {
      const geo = await resolveGeoFromIp(targetIp, req);
      country = geo.country;
      city = geo.city;
    }

    console.log(`[SECURITY LOG] Registrando evento: ${eventType} para el usuario: ${userId}, IP: ${targetIp}`);
    await SecurityLog.create({
      eventType,
      ipAddress: targetIp,
      userId,
      userAgent,
      details,
      country,
      city
    });

    if (['AUTO_BAN', 'AUTO_BAN_SNIFFING', 'ADMIN_MANUAL_BLOCK', 'LOGIN_FAILED', 'CREDENTIAL_STUFFING', 'DISTRIBUTED_BRUTE_FORCE'].includes(eventType)) {
      emitToAdmins('admin_security_event', {
        eventType,
        ipAddress: targetIp,
        userId: userId || null,
        details,
        country,
        city,
        severity: eventType === 'LOGIN_FAILED' ? 'medium' : 'high',
        createdAt: new Date().toISOString(),
      });
    }

    // AUTO-BAN LÓGICA (Si es LOGIN_FAILED)
    if (eventType === 'LOGIN_FAILED') {
      const nowMs = Date.now();
      const oneMinuteAgo = new Date(nowMs - 60 * 1000);
      const fiveMinutesAgo = new Date(nowMs - 5 * 60 * 1000);
      const tenMinutesAgo = new Date(nowMs - 10 * 60 * 1000);
      const [failedCount, failedCount5m, recentIpFailures, recentAccountFailures] = await Promise.all([
        SecurityLog.count({
          where: {
            ipAddress: targetIp,
            eventType: 'LOGIN_FAILED',
            createdAt: { [Op.gt]: oneMinuteAgo }
          }
        }),
        SecurityLog.count({
          where: {
            ipAddress: targetIp,
            eventType: 'LOGIN_FAILED',
            createdAt: { [Op.gt]: fiveMinutesAgo }
          }
        }),
        SecurityLog.findAll({
          where: {
            ipAddress: targetIp,
            eventType: 'LOGIN_FAILED',
            createdAt: { [Op.gt]: tenMinutesAgo }
          },
          attributes: ['userId', 'details'],
          limit: 100,
          raw: true,
        }),
        userId
          ? SecurityLog.findAll({
              where: {
                userId,
                eventType: 'LOGIN_FAILED',
                createdAt: { [Op.gt]: tenMinutesAgo }
              },
              attributes: ['ipAddress'],
              limit: 100,
              raw: true,
            })
          : Promise.resolve([]),
      ]);

      // Correlación 1: Credential Stuffing / Password Spray (1 IP → muchas cuentas distintas en 10 min)
      const distinctTargets = new Set();
      for (const row of recentIpFailures) {
        if (row.userId !== null && row.userId !== undefined) {
          distinctTargets.add(`user:${row.userId}`);
        } else if (typeof row.details === 'string') {
          const m = row.details.match(/(?:cuenta inexistente|usuario)\s*:?\s*([^\s]+)/i);
          if (m && m[1]) {
            distinctTargets.add(`id:${m[1].toLowerCase()}`);
          }
        }
      }
      const distinctAccountsCount = distinctTargets.size;

      // Correlación 2: Fuerza bruta distribuida (muchas IPs → 1 misma cuenta en 10 min)
      const distinctIpsOnAccount = new Set(
        recentAccountFailures
          .map(r => (typeof r.ipAddress === 'string' ? r.ipAddress.trim() : ''))
          .filter(Boolean)
      );

      const geoLabel = [city, country].filter(Boolean).join(', ');
      let bannedNow = false;

      if (failedCount >= 10 || distinctAccountsCount >= 5) {
        bannedNow = true;
        const isStuffing = distinctAccountsCount >= 5 && failedCount < 10;
        const expiresAt = new Date(nowMs + 24 * 60 * 60 * 1000);
        const banReason = isStuffing
          ? `Autobloqueo: Posible Credential Stuffing (${distinctAccountsCount} cuentas distintas en 10 min)`
          : 'Autobloqueo: Múltiples intentos de inicio de sesión fallidos (Fuerza Bruta)';
        const [blockedIp, wasCreated] = await IpBlacklist.findOrCreate({
          where: { ipAddress: targetIp },
          defaults: {
            reason: banReason,
            expiresAt
          }
        });

        const wasExpired = !wasCreated && blockedIp.expiresAt && new Date(blockedIp.expiresAt).getTime() <= nowMs;
        if (wasExpired) {
          await blockedIp.update({ reason: banReason, expiresAt });
        }

        const banEventType = isStuffing ? 'CREDENTIAL_STUFFING' : 'AUTO_BAN';
        const banDetails = isStuffing
          ? `IP bloqueada automáticamente por probar ${distinctAccountsCount} cuentas distintas en menos de 10 minutos.`
          : `IP bloqueada automáticamente tras ${failedCount} intentos fallidos en menos de 1 minuto.`;

        if (wasCreated || wasExpired) {
          void notifyAdminsOfIpBlock({ ipAddress: targetIp, reason: blockedIp.reason });
          await SecurityLog.create({
            eventType: banEventType,
            ipAddress: targetIp,
            userId: null,
            userAgent: 'SYSTEM',
            details: banDetails,
            country,
            city
          });
          if (isStuffing) {
            emitToAdmins('admin_security_event', {
              eventType: banEventType,
              ipAddress: targetIp,
              userId: null,
              details: banDetails,
              country,
              city,
              severity: 'high',
              createdAt: new Date(nowMs).toISOString(),
            });
          }
        } else {
          void notifyAdminsOfSecurityAlert({
            eventType: banEventType,
            ipAddress: targetIp,
            title: isStuffing ? `Credential Stuffing repetido (${targetIp})` : `Bloqueo repetido (${targetIp})`,
            message: isStuffing
              ? `${distinctAccountsCount} cuentas distintas probadas en 10 min desde ${targetIp}${geoLabel ? ` (${geoLabel})` : ''}.`
              : `${failedCount} logins fallidos en 1 min desde ${targetIp}.`,
            reason: banReason,
            severity: 'high',
            cooldownMs: 10 * 60 * 1000,
          });
        }

        console.log(`[SECURITY LOG] Auto-banning IP (${banEventType}): ${targetIp}`);
      } else if (distinctAccountsCount >= 3) {
        void notifyAdminsOfSecurityAlert({
          eventType: 'CREDENTIAL_STUFFING',
          ipAddress: targetIp,
          title: `Posible Credential Stuffing (${targetIp})`,
          message: `La IP ${targetIp}${geoLabel ? ` (${geoLabel})` : ''} ha fallado en ${distinctAccountsCount} cuentas distintas en los últimos 10 min.`,
          details: `${distinctAccountsCount} cuentas distintas en 10 min`,
          severity: 'high',
          cooldownMs: 10 * 60 * 1000,
          sendTelegram: true,
        });
      } else if (failedCount5m >= 4) {
        void notifyAdminsOfSecurityAlert({
          eventType: 'LOGIN_FAILED',
          ipAddress: targetIp,
          title: `Posible fuerza bruta (${targetIp})`,
          message: `${failedCount5m} intentos de acceso fallidos en 5 min desde ${targetIp}${geoLabel ? ` (${geoLabel})` : ''}.`,
          details: details || `${failedCount5m} logins fallidos`,
          severity: 'high',
          cooldownMs: 10 * 60 * 1000,
        });
      }

      if (!bannedNow && userId && distinctIpsOnAccount.size >= 3) {
        const recentDistributedCount = await SecurityLog.count({
          where: {
            userId,
            eventType: 'DISTRIBUTED_BRUTE_FORCE',
            createdAt: { [Op.gt]: tenMinutesAgo },
          }
        }).catch(() => 0);

        if (recentDistributedCount === 0) {
          const distDetails = `Ataque distribuido detectado: ${distinctIpsOnAccount.size} IPs distintas fallando en la cuenta ID ${userId} en 10 min.`;
          await SecurityLog.create({
            eventType: 'DISTRIBUTED_BRUTE_FORCE',
            ipAddress: targetIp,
            userId,
            userAgent: 'SYSTEM',
            details: distDetails,
            country,
            city,
          });
          emitToAdmins('admin_security_event', {
            eventType: 'DISTRIBUTED_BRUTE_FORCE',
            ipAddress: targetIp,
            userId,
            details: distDetails,
            country,
            city,
            severity: 'high',
            createdAt: new Date(nowMs).toISOString(),
          });
          void notifyAdminsOfSecurityAlert({
            eventType: 'DISTRIBUTED_BRUTE_FORCE',
            ipAddress: targetIp,
            title: `Ataque distribuido a cuenta #${userId}`,
            message: distDetails,
            details: distDetails,
            severity: 'high',
            cooldownMs: 10 * 60 * 1000,
            sendTelegram: true,
          });
        }
      }
    }

  } catch (error) {
    console.error('Error guardando security log:', error);
  }
};

// Middleware para detectar y bloquear intentos de acceso a archivos sensibles y escaneos (Honeypot Activo)
export const sniffingDetector = async (req, res, next) => {
  // Extraer únicamente la ruta del archivo/endpoint, excluyendo la query string para evitar falsos positivos en búsquedas
  const rawPath = req.originalUrl.split('?')[0];
  const urlPath = rawPath.toLowerCase();

  // 1. Detección de Path Traversal (Intentos de salto de directorio a archivos del sistema)
  const isPathTraversal = 
    urlPath.includes('..') || 
    urlPath.includes('/etc/passwd') || 
    urlPath.includes('/etc/shadow') || 
    urlPath.includes('/proc/self/') || 
    urlPath.includes('win.ini') || 
    urlPath.includes('boot.ini');

  // 2. Extensiones de scripts ejecutables ajenos al stack (Node/React nunca usa PHP, ASP, CGI, Shell)
  const isForeignScript = /\.(php\d?|asp|aspx|jsp|jspx|cgi|pl|py|sh|bash|exe|bat|cmd|vbs)($|\/)/i.test(urlPath);

  // 3. Extensiones de backups, volcados y archivos comprimidos huérfanos
  const isBackupOrDump = /\.(bak|backup|old|orig|save|swp|sql|dump|tar|tar\.gz|tgz|zip|rar|7z)($|\/)/i.test(urlPath);

  // 4. Claves criptográficas, certificados privados y almacenes de credenciales
  const isCryptoKey = /\.(pem|key|crt|cer|pfx|p12|kdbx)($|\/)/i.test(urlPath);

  // 5. Catálogo de rutas críticas, archivos de configuración, paneles y herramientas de escaneo
  const sensitivePaths = [
    // Entornos, secretos y configuraciones
    '/.env', '/env.json', '/settings.py', '/configuration.php', '/config.json',
    // Control de versiones y metadatos
    '/.git', '/.svn', '/.hg', '/.ds_store',
    // CMS, WordPress y paneles de administración
    '/wp-config', '/wp-admin', '/wp-login', '/wp-includes', '/xmlrpc.php',
    '/phpmyadmin', '/pma', '/adminer', '/myadmin', '/sqladmin', '/dbadmin', '/pgadmin',
    // Credenciales, claves privadas y accesos cloud
    '/.aws', '/.ssh', 'id_rsa', 'id_ed25519', '/credentials', '/creds.json', '/vertex-key.json',
    '/google_auth.json', '/service-account', '/secrets.json', '/.kube',
    // Configuración del servidor, paquetes y contenedores
    '/docker-compose', '/dockerfile', '/.htaccess', '/.htpasswd', '/web.config',
    '/nginx.conf', '/caddyfile', '/package.json', '/package-lock.json', '/yarn.lock', '/.npmrc',
    // Fugas de información, depuradores y actuadores
    '/phpinfo', '/info.php', '/server-status', '/server-info', '/actuator', '/solr', '/telescope', '/horizon'
  ];

  const matchesSensitivePath = sensitivePaths.some(path => urlPath.includes(path));

  const isSensitive = isPathTraversal || isForeignScript || isBackupOrDump || isCryptoKey || matchesSensitivePath;

  if (isSensitive) {
    const ip = getClientIp(req);
    if (!ip) return res.status(403).end();

    let reasonType = 'Intento de Sniffing a archivo sensible';
    if (isPathTraversal) reasonType = 'Ataque Path Traversal (Salto de directorio)';
    else if (isForeignScript) reasonType = 'Escaneo de scripts ejecutables (PHP/ASP/CGI)';
    else if (isBackupOrDump) reasonType = 'Búsqueda de volcados de BD o Backups';
    else if (isCryptoKey) reasonType = 'Intento de extracción de claves/certificados';

    // Auto-ban IP permanentemente
    try {
      const banReason = `Autobloqueo: ${reasonType} (${rawPath})`;
      const [blockedIp, wasCreated] = await IpBlacklist.findOrCreate({
        where: { ipAddress: ip },
        defaults: {
          reason: banReason,
          expiresAt: null
        }
      });

      if (wasCreated) {
        void notifyAdminsOfIpBlock({ ipAddress: ip, reason: blockedIp.reason });
      } else {
        if (blockedIp.expiresAt !== null) {
          await blockedIp.update({ reason: banReason, expiresAt: null });
        }
        void notifyAdminsOfSecurityAlert({
          eventType: 'AUTO_BAN_SNIFFING',
          ipAddress: ip,
          title: `Ataque Honeypot (${ip})`,
          message: `La IP ${ip} intentó escanear ${rawPath} (${reasonType}).`,
          reason: banReason,
          severity: 'high',
          cooldownMs: 10 * 60 * 1000,
        });
      }

      await logSecurityEvent({
        eventType: 'AUTO_BAN_SNIFFING',
        ipAddress: ip,
        userId: null,
        userAgent: req.headers['user-agent'] || 'Unknown',
        details: `IP bloqueada automáticamente por ${reasonType}: ${rawPath}`
      });

      return res.status(403).json({ error: 'Acceso denegado. IP bloqueada permanentemente por políticas de ciberseguridad.' });
    } catch (error) {
      console.error('Error in sniffingDetector:', error);
      return res.status(403).end();
    }
  }

  next();
};
