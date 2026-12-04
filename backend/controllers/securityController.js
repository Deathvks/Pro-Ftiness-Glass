import models from '../models/index.js';
const { SecurityLog, IpBlacklist } = models;
import { Op } from 'sequelize';
import sequelize from '../db.js';
import { getClientIp } from '../middleware/securityMonitor.js';
import { notifyAdminsOfIpBlock } from '../services/securityNotificationService.js';
import { emitToAdmins } from '../services/socketBus.js';

const ATTACK_EVENT_TYPES = ['LOGIN_FAILED', 'AUTO_BAN_SNIFFING', 'AUTO_BAN', 'BLOCKED_ACCESS_ATTEMPT'];
const SUCCESS_EVENT_TYPES = ['LOGIN_SUCCESS', 'REGISTER_SUCCESS'];

export const getSecurityStats = async (req, res) => {
  try {
    const { range = 30 } = req.query; // días
    const days = parseInt(range, 10);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    // Borrado automático de logs de ÉXITO antiguos (> 30 días) en segundo plano no bloqueante
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    SecurityLog.destroy({
      where: {
        eventType: 'LOGIN_SUCCESS',
        createdAt: { [Op.lt]: thirtyDaysAgo }
      }
    }).catch(err => console.warn('[Security] Error en limpieza en segundo plano:', err.message));

    // Consultas en paralelo para máximo rendimiento
    const [
      totalLogs,
      activeBlacklistTotal,
      blockedIpsInRange,
      blacklistCreatedInRange,
      blockedAttempts,
      failedLogins,
      attacks,
      successfulLogins,
      autoBans,
      chartDataRaw
    ] = await Promise.all([
      SecurityLog.count({ where: { createdAt: { [Op.gte]: startDate } } }),
      // Total de IPs activas actualmente en la lista negra
      IpBlacklist.count({
        where: {
          [Op.or]: [
            { expiresAt: null },
            { expiresAt: { [Op.gt]: new Date() } }
          ]
        }
      }),
      // IPs únicas bloqueadas o interceptadas con actividad en el período seleccionado
      SecurityLog.count({
        distinct: true,
        col: 'ipAddress',
        where: {
          eventType: { [Op.in]: ['BLOCKED_ACCESS_ATTEMPT', 'AUTO_BAN', 'AUTO_BAN_SNIFFING', 'ADMIN_MANUAL_BLOCK'] },
          createdAt: { [Op.gte]: startDate }
        }
      }),
      // IPs añadidas a la lista negra en el período
      IpBlacklist.count({
        where: {
          createdAt: { [Op.gte]: startDate }
        }
      }),
      // Cantidad total de intentos de accesos bloqueados en el rango seleccionado
      SecurityLog.count({
        where: {
          eventType: { [Op.in]: ['BLOCKED_ACCESS_ATTEMPT', 'AUTO_BAN_SNIFFING'] },
          createdAt: { [Op.gte]: startDate }
        }
      }),
      SecurityLog.count({
        where: { eventType: 'LOGIN_FAILED', createdAt: { [Op.gte]: startDate } }
      }),
      SecurityLog.count({
        where: { eventType: { [Op.in]: ATTACK_EVENT_TYPES }, createdAt: { [Op.gte]: startDate } }
      }),
      SecurityLog.count({
        where: { eventType: { [Op.in]: SUCCESS_EVENT_TYPES }, createdAt: { [Op.gte]: startDate } }
      }),
      SecurityLog.count({
        where: {
          eventType: { [Op.in]: ['AUTO_BAN', 'AUTO_BAN_SNIFFING'] },
          createdAt: { [Op.gte]: startDate }
        }
      }),
      SecurityLog.findAll({
        attributes: [
          [sequelize.fn('DATE', sequelize.col('createdAt')), 'date'],
          'eventType',
          [sequelize.fn('COUNT', '*'), 'count']
        ],
        where: {
          createdAt: { [Op.gte]: startDate },
          eventType: { [Op.in]: [...ATTACK_EVENT_TYPES, ...SUCCESS_EVENT_TYPES] }
        },
        group: [sequelize.fn('DATE', sequelize.col('createdAt')), 'eventType'],
        raw: true
      })
    ]);

    // Procesar datos para Recharts: [{ date: '2023-10-01', success: 15, failure: 2 }]
    const chartMap = {};
    for (let i = 0; i < days; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      chartMap[dateStr] = { date: dateStr, success: 0, failure: 0 };
    }

    chartDataRaw.forEach(row => {
      const dateStr = row.date;
      if (!chartMap[dateStr]) chartMap[dateStr] = { date: dateStr, success: 0, failure: 0 };
      
      if (SUCCESS_EVENT_TYPES.includes(row.eventType)) {
        chartMap[dateStr].success += parseInt(row.count, 10);
      }
      else if (ATTACK_EVENT_TYPES.includes(row.eventType)) {
        chartMap[dateStr].failure += parseInt(row.count, 10);
      }
    });

    // Ordenar cronológicamente
    const chartData = Object.values(chartMap).sort((a, b) => new Date(a.date) - new Date(b.date));

    // Cantidad dinámica de IPs bloqueadas para el rango seleccionado
    const blockedIps = Math.max(blockedIpsInRange, blacklistCreatedInRange);

    res.json({
      totalLogs,
      blockedIps,
      totalBlockedIps: activeBlacklistTotal,
      blockedAttempts,
      failedLogins,
      attacks,
      successfulLogins,
      autoBans,
      chartData
    });
  } catch (error) {
    console.error('Error fetching security stats:', error);
    res.status(500).json({ error: 'Error al obtener estadísticas' });
  }
};

export const getLogs = async (req, res) => {
  try {
    const { limit = 20, offset, page, range = 30, type = 'ALL' } = req.query;
    const days = Math.max(1, parseInt(range, 10) || 30);
    const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const hasPageParam = page !== undefined;
    const parsedPage = hasPageParam ? Math.max(1, parseInt(page, 10) || 1) : 1;
    const resolvedOffset = hasPageParam
      ? (parsedPage - 1) * parsedLimit
      : Math.max(0, parseInt(offset, 10) || 0);

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const whereClause = { createdAt: { [Op.gte]: startDate } };

    if (type === 'SUCCESS') {
      whereClause.eventType = { [Op.in]: SUCCESS_EVENT_TYPES };
    } else if (type === 'ALERTS') {
      whereClause.eventType = { [Op.notIn]: SUCCESS_EVENT_TYPES };
    }

    if (hasPageParam) {
      const { rows, count } = await SecurityLog.findAndCountAll({
        where: whereClause,
        order: [['createdAt', 'DESC']],
        limit: parsedLimit,
        offset: resolvedOffset
      });
      return res.json({
        logs: rows,
        total: count,
        page: parsedPage,
        limit: parsedLimit,
        totalPages: Math.max(1, Math.ceil(count / parsedLimit))
      });
    }

    const logs = await SecurityLog.findAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      limit: Math.min(200, Math.max(1, parseInt(limit, 10) || 100)),
      offset: resolvedOffset
    });
    res.json(logs);
  } catch (error) {
    console.error('Error fetching security logs:', error);
    res.status(500).json({ error: 'Error al obtener logs' });
  }
};

export const getBlacklist = async (req, res) => {
  try {
    const blacklist = await IpBlacklist.findAll({
      order: [['createdAt', 'DESC']]
    });
    res.json(blacklist);
  } catch (error) {
    console.error('Error fetching blacklist:', error);
    res.status(500).json({ error: 'Error al obtener lista negra' });
  }
};

export const blockIp = async (req, res) => {
  try {
    let { ipAddress, reason } = req.body;
    if (!ipAddress) return res.status(400).json({ error: 'IP requerida' });
    ipAddress = ipAddress.split(',')[0].trim();

    const resolvedReason = reason || 'Bloqueo manual por admin';
    const [blockedIp, wasCreated] = await IpBlacklist.findOrCreate({
      where: { ipAddress },
      defaults: { reason: resolvedReason, expiresAt: null }
    });

    if (!wasCreated) {
      await blockedIp.update({ reason: resolvedReason, expiresAt: null });
    }

    void notifyAdminsOfIpBlock({ ipAddress, reason: blockedIp.reason });

    const clientIp = getClientIp(req);

    // Registrar acción
    await SecurityLog.create({
      eventType: 'ADMIN_MANUAL_BLOCK',
      ipAddress: clientIp,
      userId: req.user?.id || null,
      userAgent: req.headers['user-agent'] || 'Unknown',
      details: `Admin bloqueó la IP: ${ipAddress}`
    });
    emitToAdmins('admin_security_event', {
      eventType: 'ADMIN_MANUAL_BLOCK',
      ipAddress,
      details: `Admin bloqueó la IP: ${ipAddress}`,
      severity: 'high',
      createdAt: new Date().toISOString(),
    });

    res.json({ message: 'IP bloqueada con éxito' });
  } catch (error) {
    console.error('Error blocking IP:', error);
    res.status(500).json({ error: 'Error al bloquear IP' });
  }
};

export const unblockIp = async (req, res) => {
  try {
    let { ip } = req.params;
    ip = ip.split(',')[0].trim();
    await IpBlacklist.destroy({ where: { ipAddress: ip } });
    
    const clientIp = getClientIp(req);

    // Registrar acción
    await SecurityLog.create({
      eventType: 'ADMIN_MANUAL_UNBLOCK',
      ipAddress: clientIp,
      userId: req.user?.id || null,
      userAgent: req.headers['user-agent'] || 'Unknown',
      details: `Admin desbloqueó la IP: ${ip}`
    });
    emitToAdmins('admin_security_event', {
      eventType: 'ADMIN_MANUAL_UNBLOCK',
      ipAddress: ip,
      details: `Admin desbloqueó la IP: ${ip}`,
      severity: 'info',
      createdAt: new Date().toISOString(),
    });

    res.json({ message: 'IP desbloqueada con éxito' });
  } catch (error) {
    console.error('Error unblocking IP:', error);
    res.status(500).json({ error: 'Error al desbloquear IP' });
  }
};
