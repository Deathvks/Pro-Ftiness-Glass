/* backend/controllers/reportController.js */
import db from '../models/index.js';
import { Op } from 'sequelize';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { createNotification } from '../services/notificationService.js';
import { sendBugReportResolvedEmail } from '../services/emailService.js';
import { emitToAdmins } from '../services/socketBus.js';
import { cleanSingleLine, cleanMultiline } from '../utils/emailValidation.js';

const PENDING_REPORT_STATUSES = ['open', 'in_progress'];
const VALID_REPORT_STATUSES = ['open', 'in_progress', 'resolved', 'dismissed'];
const VALID_REPORT_PRIORITIES = ['low', 'medium', 'high', 'critical'];

const getDefaultPriorityForCategory = (category = '') => {
    const key = String(category).toLowerCase().trim();
    if (['bug', 'account', 'performance'].includes(key)) return 'high';
    if (['feature', 'suggestion', 'other'].includes(key)) return 'low';
    return 'medium';
};

const formatReportRecord = (r) => ({
    id: r.id,
    user_id: r.user_id,
    category: r.category,
    subject: r.subject,
    description: r.description,
    deviceInfo: r.deviceInfo,
    images: r.images || [],
    status: VALID_REPORT_STATUSES.includes(r.status) ? r.status : 'open',
    priority: VALID_REPORT_PRIORITIES.includes(r.priority) ? r.priority : getDefaultPriorityForCategory(r.category),
    adminNote: r.adminNote || '',
    resolvedBy: r.resolvedBy || null,
    resolvedAt: r.resolvedAt || null,
    resolverUsername: r.resolver ? (r.resolver.username || 'Admin') : '',
    created_at: r.created_at,
    updated_at: r.updated_at,
    username: r.user ? (r.user.username || 'Usuario sin nombre') : 'Anónimo',
    email: r.user ? r.user.email : '',
    userRole: r.user ? r.user.role : 'user'
});

const countPendingReports = async () => BugReport.count({
    where: { status: { [Op.in]: PENDING_REPORT_STATUSES } }
});

const NOTIFICATION_STATUS_META = {
    in_progress: {
        type: 'info',
        title: 'Reporte en revisión 🔍',
        defaultMessage: (subject) => `Nuestro equipo ya está revisando tu reporte "${subject}".`
    },
    resolved: {
        type: 'success',
        title: 'Reporte Resuelto ✅',
        defaultMessage: (subject) => `Tu reporte "${subject}" ha sido solucionado. ¡Gracias por avisarnos!`
    },
    dismissed: {
        type: 'info',
        title: 'Actualización sobre tu reporte',
        defaultMessage: (subject) => `Hemos revisado y cerrado tu reporte "${subject}".`
    }
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.resolve(__dirname, '../public');
const PRIVATE_REPORTS_DIR = path.resolve(__dirname, '../storage/reports');
const LEGACY_PUBLIC_REPORTS_DIR = path.join(PUBLIC_DIR, 'uploads', 'reports');
const SAFE_REPORT_FILENAME = /^[a-zA-Z0-9_-]+\.(webp|png|jpe?g)$/i;

const resolveReportImageFile = (rawFileName) => {
    const cleanName = path.basename(String(rawFileName || ''));
    if (!SAFE_REPORT_FILENAME.test(cleanName)) return null;

    const candidates = [PRIVATE_REPORTS_DIR, LEGACY_PUBLIC_REPORTS_DIR];
    for (const dir of candidates) {
        const candidate = path.resolve(dir, cleanName);
        if (candidate.startsWith(dir + path.sep) && fs.existsSync(candidate)) {
            return candidate;
        }
    }
    return null;
};

const { BugReport, User } = db;

export const createReport = async (req, res) => {
    try {
        const { category, subject, description, deviceInfo: deviceInfoStr } = req.body || {};
        const userId = req.user.userId || req.user.id;

        if (!userId) return res.status(401).json({ error: 'No se pudo identificar al usuario.' });

        const cleanCategory = cleanSingleLine(category, 50);
        const cleanSubject = cleanSingleLine(subject, 150);
        const cleanDescription = cleanMultiline(description, 4000);
        if (!cleanCategory || !cleanSubject || !cleanDescription) {
            return res.status(400).json({ error: 'Campos obligatorios faltantes.' });
        }

        let deviceInfo = null;
        if (typeof deviceInfoStr === 'string' && deviceInfoStr.length <= 4096) {
            try {
                const parsed = JSON.parse(deviceInfoStr);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    deviceInfo = parsed;
                }
            } catch (e) { console.warn("Error parse deviceInfo", e); }
        }

        const images = [];
        if (req.files && req.files.length > 0) {
            if (!fs.existsSync(PRIVATE_REPORTS_DIR)) fs.mkdirSync(PRIVATE_REPORTS_DIR, { recursive: true });

            for (const file of req.files) {
                const newFileName = `bug-${Date.now()}-${Math.round(Math.random() * 1E9)}.webp`;
                const newPath = path.join(PRIVATE_REPORTS_DIR, newFileName);

                // Procesamos el buffer directamente desde memoria a WebP
                await sharp(file.buffer)
                    .rotate()
                    .webp({ quality: 80 })
                    .toFile(newPath);

                images.push(`/uploads/reports/${newFileName}`);
            }
        }

        const initialPriority = VALID_REPORT_PRIORITIES.includes(req.body?.priority)
            ? req.body.priority
            : getDefaultPriorityForCategory(cleanCategory);

        const newReport = await BugReport.create({
            user_id: userId,
            category: cleanCategory,
            subject: cleanSubject,
            description: cleanDescription,
            deviceInfo,
            images,
            status: 'open',
            priority: initialPriority
        });

        const total = await countPendingReports().catch(() => null);
        emitToAdmins('admin_reports_updated', {
            action: 'created',
            subject: newReport.subject,
            total,
        });

        res.status(201).json(newReport);
    } catch (error) {
        console.error('Error al crear reporte:', error);
        res.status(500).json({ error: 'Error interno al guardar el reporte' });
    }
};

export const getReportsCount = async (req, res) => {
    try {
        const count = await countPendingReports();
        res.json({ count });
    } catch (error) {
        console.error('Error al contar reportes:', error);
        res.status(500).json({ error: 'Error al contar los reportes' });
    }
};

export const getReports = async (req, res) => {
    try {
        const statusParam = typeof req.query?.status === 'string' ? req.query.status.trim() : '';
        const where = {};
        if (statusParam === 'pending') {
            where.status = { [Op.in]: PENDING_REPORT_STATUSES };
        } else if (VALID_REPORT_STATUSES.includes(statusParam)) {
            where.status = statusParam;
        }

        const reports = await BugReport.findAll({
            where,
            include: [
                {
                    model: User,
                    as: 'user',
                    attributes: ['username', 'email', 'role']
                },
                {
                    model: User,
                    as: 'resolver',
                    attributes: ['username'],
                    required: false
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json(reports.map(formatReportRecord));
    } catch (error) {
        console.error('Error al cargar reportes:', error);
        res.status(500).json({ error: 'Error al cargar los reportes' });
    }
};

export const updateReportStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const hasStatusInput = typeof req.body?.status === 'string' && req.body.status.trim().length > 0;
        const hasPriorityInput = typeof req.body?.priority === 'string' && req.body.priority.trim().length > 0;
        if (!hasStatusInput && !hasPriorityInput) {
            return res.status(400).json({ error: 'Indica estado o prioridad válida.' });
        }

        const report = await BugReport.findByPk(id);
        if (!report) return res.status(404).json({ error: 'Reporte no encontrado' });

        const previousStatus = report.status || 'open';
        const nextStatus = hasStatusInput ? req.body.status.trim() : previousStatus;
        if (hasStatusInput && !VALID_REPORT_STATUSES.includes(nextStatus)) {
            return res.status(400).json({ error: 'Estado de reporte no válido.' });
        }

        const nextPriority = hasPriorityInput
            ? req.body.priority.trim()
            : (report.priority || getDefaultPriorityForCategory(report.category));
        if (hasPriorityInput && !VALID_REPORT_PRIORITIES.includes(nextPriority)) {
            return res.status(400).json({ error: 'Prioridad de reporte no válida.' });
        }

        const hasAdminNoteInput = typeof req.body?.adminNote === 'string';
        const cleanNote = hasAdminNoteInput
            ? req.body.adminNote.trim().slice(0, 2000)
            : (report.adminNote || '');
        const shouldNotifyUser = hasStatusInput && req.body?.notifyUser !== false && ['in_progress', 'resolved', 'dismissed'].includes(nextStatus);
        const actorId = req.user?.userId || req.user?.id || null;

        report.status = nextStatus;
        report.priority = nextPriority;
        if (hasAdminNoteInput) {
            report.adminNote = cleanNote || null;
        }
        if (nextStatus === 'open') {
            report.resolvedBy = null;
            report.resolvedAt = null;
        } else if (hasStatusInput) {
            report.resolvedBy = actorId;
            report.resolvedAt = ['resolved', 'dismissed'].includes(nextStatus)
                ? (report.resolvedAt && previousStatus === nextStatus ? report.resolvedAt : new Date())
                : null;
        }

        await report.save();

        if (shouldNotifyUser && report.user_id) {
            try {
                const user = await User.findByPk(report.user_id);
                if (user) {
                    const userName = user.username || user.name || 'Usuario';
                    if (user.email) {
                        await sendBugReportResolvedEmail(user.email, userName, report.subject, cleanNote, nextStatus);
                    }

                    const statusMeta = NOTIFICATION_STATUS_META[nextStatus] || NOTIFICATION_STATUS_META.resolved;
                    const baseMessage = statusMeta.defaultMessage(report.subject);
                    const fullMessage = cleanNote
                        ? `${baseMessage}\n\nRespuesta del equipo: ${cleanNote}`
                        : baseMessage;

                    await createNotification(user.id, {
                        type: statusMeta.type,
                        title: statusMeta.title,
                        message: fullMessage,
                        data: {
                            type: 'bug_report_status',
                            reportId: report.id,
                            status: nextStatus,
                            hasAdminNote: Boolean(cleanNote),
                            url: '/notifications'
                        }
                    });
                }
            } catch (notifError) {
                console.error('Error notificando actualización de reporte:', notifError);
            }
        }

        const total = await countPendingReports().catch(() => null);
        emitToAdmins('admin_reports_updated', {
            action: 'status_changed',
            id: report.id,
            status: nextStatus,
            total,
        });

        const reloaded = await BugReport.findByPk(report.id, {
            include: [
                { model: User, as: 'user', attributes: ['username', 'email', 'role'] },
                { model: User, as: 'resolver', attributes: ['username'], required: false }
            ]
        });

        return res.json({
            message: 'Estado actualizado correctamente',
            report: formatReportRecord(reloaded || report),
            pendingCount: total
        });
    } catch (error) {
        console.error('Error actualizando estado de reporte:', error);
        return res.status(500).json({ error: 'Error al actualizar el reporte' });
    }
};

export const serveReportImage = async (req, res) => {
    try {
        const filePath = resolveReportImageFile(req.params.filename);
        if (!filePath) {
            return res.status(404).json({ error: 'Captura de reporte no encontrada.' });
        }

        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.sendFile(filePath);
    } catch (error) {
        console.error('Error sirviendo imagen de reporte:', error);
        return res.status(500).json({ error: 'Error al obtener la captura del reporte.' });
    }
};

export const deleteReport = async (req, res) => {
    try {
        const { id } = req.params;
        const report = await BugReport.findByPk(id);

        if (!report) return res.status(404).json({ error: 'No encontrado' });

        if (Array.isArray(report.images)) {
            report.images.forEach(imgUrl => {
                const cleanName = path.basename(String(imgUrl || ''));
                if (!SAFE_REPORT_FILENAME.test(cleanName)) return;
                [PRIVATE_REPORTS_DIR, LEGACY_PUBLIC_REPORTS_DIR].forEach((dir) => {
                    const fullPath = path.resolve(dir, cleanName);
                    if (fullPath.startsWith(dir + path.sep) && fs.existsSync(fullPath)) {
                        fs.unlinkSync(fullPath);
                    }
                });
            });
        }

        await report.destroy();
        const total = await countPendingReports().catch(() => null);
        emitToAdmins('admin_reports_updated', {
            action: 'deleted',
            id: report.id,
            total,
        });
        res.json({ message: 'Eliminado permanentemente', pendingCount: total });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar' });
    }
};
