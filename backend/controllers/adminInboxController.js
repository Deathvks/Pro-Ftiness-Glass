/* backend/controllers/adminInboxController.js */
import db from '../models/index.js';
import {
  getAccountsOverview,
  listMessages,
  getMessageDetail,
  getMessageAttachment,
  setMessageFlags,
  moveMessageToFolder,
  deleteMessage,
  replyToMessage,
  normalizePriority,
  normalizeCategory,
  normalizeMessageKey,
} from '../services/imapInboxService.js';

const VALID_MAILBOXES = new Set(['support', 'notifications', 'privacy']);
const sanitizeMailbox = (val) => (VALID_MAILBOXES.has(val) ? val : 'support');

export const getInboxAccounts = async (req, res) => {
  try {
    const accounts = await getAccountsOverview();
    res.json({ accounts });
  } catch (err) {
    console.error('[AdminInbox] Error getInboxAccounts:', err);
    res.status(err?.status || 500).json({ error: err?.message || 'Error al obtener cuentas de correo.' });
  }
};

export const getInboxMessages = async (req, res) => {
  try {
    const mailbox = sanitizeMailbox(req.query.mailbox);
    const data = await listMessages({
      mailbox,
      folder: req.query.folder || 'INBOX',
      page: req.query.page || 1,
      limit: req.query.limit || 20,
      sort: req.query.sort === 'asc' ? 'asc' : 'desc',
      search: req.query.search || '',
      priority: req.query.priority || 'all',
      category: req.query.category || 'all',
      unreadOnly: req.query.unreadOnly === 'true' || req.query.unreadOnly === '1',
    });
    res.json(data);
  } catch (err) {
    console.error('[AdminInbox] Error getInboxMessages:', err?.message);
    res.status(err?.status || 500).json({
      error: err?.message || 'Error al cargar correos.',
      code: err?.code || null,
      missingEnvHint: err?.missingEnvHint || null,
    });
  }
};

export const getInboxMessage = async (req, res) => {
  try {
    const mailbox = sanitizeMailbox(req.query.mailbox);
    const markRead = req.query.markRead !== 'false';
    const message = await getMessageDetail({
      mailbox,
      folder: req.query.folder || 'INBOX',
      uid: req.params.uid,
      markRead,
    });
    res.json({ message });
  } catch (err) {
    console.error('[AdminInbox] Error getInboxMessage:', err?.message);
    res.status(err?.status || 500).json({ error: err?.message || 'Error al leer el correo.' });
  }
};

export const downloadInboxAttachment = async (req, res) => {
  try {
    const mailbox = sanitizeMailbox(req.query.mailbox);
    const download = req.query.download === 'true' || req.query.download === '1';
    const att = await getMessageAttachment({
      mailbox,
      folder: req.query.folder || 'INBOX',
      uid: req.params.uid,
      index: req.params.index,
    });

    const safeName = String(att.filename || 'adjunto')
      .replace(/["\r\n\\]/g, '_')
      .slice(0, 180);
    const encodedName = encodeURIComponent(att.filename || 'adjunto');
    // Por seguridad, solo permitimos inline para PDF, imágenes raster seguras y texto plano
    const canInline = !download && (att.isPdf || att.isImage || att.isText);
    const disposition = canInline ? 'inline' : 'attachment';
    const safeMime = att.isPdf
      ? 'application/pdf'
      : att.isImage
      ? att.contentType
      : att.isText
      ? 'text/plain; charset=utf-8'
      : 'application/octet-stream';

    res.setHeader('Content-Type', safeMime);
    res.setHeader('Content-Length', String(att.buffer.length));
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"; filename*=UTF-8''${encodedName}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.send(att.buffer);
  } catch (err) {
    console.error('[AdminInbox] Error downloadInboxAttachment:', err?.message);
    return res.status(err?.status || 500).json({ error: err?.message || 'No se pudo cargar el adjunto.' });
  }
};

export const updateInboxMessageFlags = async (req, res) => {
  try {
    const mailbox = sanitizeMailbox(req.body?.mailbox);
    const result = await setMessageFlags({
      mailbox,
      folder: req.body?.folder || 'INBOX',
      uid: req.params.uid,
      seen: req.body?.seen,
      flagged: req.body?.flagged,
    });
    res.json(result);
  } catch (err) {
    console.error('[AdminInbox] Error updateInboxMessageFlags:', err?.message);
    res.status(err?.status || 500).json({ error: err?.message || 'Error al actualizar el estado del correo.' });
  }
};

export const updateInboxMessageMeta = async (req, res) => {
  try {
    const mailbox = sanitizeMailbox(req.body?.mailbox);
    const folder = String(req.body?.folder || 'INBOX').toUpperCase().slice(0, 60);
    const uid = parseInt(req.params.uid, 10) || null;
    const messageKey = normalizeMessageKey(req.body?.messageKey, folder, uid);
    const senderEmail = String(req.body?.senderEmail || '').trim().toLowerCase().slice(0, 180) || null;
    const priority = normalizePriority(req.body?.priority);
    const category = normalizeCategory(req.body?.category);
    const isSpam = Boolean(req.body?.isSpam || category === 'spam');
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 2000) : null;
    const saveRule = Boolean(req.body?.saveRule);
    const ruleMatchType = req.body?.ruleMatchType === 'domain' ? 'domain' : 'email';
    const ruleScopeAll = req.body?.ruleScopeAll !== false;
    const adminId = req.user?.id || null;

    await db.AdminEmailMeta.upsert({
      mailbox,
      message_key: messageKey,
      folder,
      uid,
      sender_email: senderEmail,
      priority,
      category,
      is_spam: isSpam,
      notes,
      updated_by: adminId,
    });

    let savedRule = null;
    if (saveRule && senderEmail && senderEmail.includes('@')) {
      const matchValue =
        ruleMatchType === 'domain'
          ? senderEmail.split('@')[1].trim().toLowerCase()
          : senderEmail;

      if (matchValue) {
        await db.AdminEmailRule.upsert({
          match_type: ruleMatchType,
          match_value: matchValue,
          priority,
          category,
          is_spam: isSpam,
          mailbox: ruleScopeAll ? null : mailbox,
          created_by: adminId,
        });
        savedRule = await db.AdminEmailRule.findOne({
          where: { match_type: ruleMatchType, match_value: matchValue },
          raw: true,
        });
      }
    }

    res.json({
      ok: true,
      meta: {
        mailbox,
        messageKey,
        priority,
        category,
        isSpam,
        notes: notes || '',
        metaSource: 'message',
      },
      savedRule,
    });
  } catch (err) {
    console.error('[AdminInbox] Error updateInboxMessageMeta:', err);
    res.status(500).json({ error: 'No se pudo guardar la categorización.' });
  }
};

export const moveInboxMessage = async (req, res) => {
  try {
    const mailbox = sanitizeMailbox(req.body?.mailbox);
    const folder = String(req.body?.folder || 'INBOX').toUpperCase();
    const targetFolder = String(req.body?.targetFolder || 'SPAM').toUpperCase();
    const messageKey = normalizeMessageKey(req.body?.messageKey, folder, req.params.uid);
    const senderEmail = String(req.body?.senderEmail || '').trim().toLowerCase().slice(0, 180) || null;
    const markSenderSpam = Boolean(req.body?.markSenderSpam);
    const adminId = req.user?.id || null;

    const moveRes = await moveMessageToFolder({
      mailbox,
      folder,
      uid: req.params.uid,
      targetFolder,
    });

    if (targetFolder === 'SPAM') {
      await db.AdminEmailMeta.upsert({
        mailbox,
        message_key: messageKey,
        folder: targetFolder,
        uid: parseInt(req.params.uid, 10) || null,
        sender_email: senderEmail,
        priority: 'low',
        category: 'spam',
        is_spam: true,
        updated_by: adminId,
      }).catch(() => {});

      if (markSenderSpam && senderEmail && senderEmail.includes('@')) {
        await db.AdminEmailRule.upsert({
          match_type: 'email',
          match_value: senderEmail,
          priority: 'low',
          category: 'spam',
          is_spam: true,
          mailbox: null,
          created_by: adminId,
        }).catch(() => {});
      }
    } else if (targetFolder === 'INBOX') {
      await db.AdminEmailMeta.upsert({
        mailbox,
        message_key: messageKey,
        folder: 'INBOX',
        uid: parseInt(req.params.uid, 10) || null,
        sender_email: senderEmail,
        priority: 'normal',
        category: 'none',
        is_spam: false,
        updated_by: adminId,
      }).catch(() => {});
    }

    res.json(moveRes);
  } catch (err) {
    console.error('[AdminInbox] Error moveInboxMessage:', err?.message);
    res.status(err?.status || 500).json({ error: err?.message || 'No se pudo mover el correo.' });
  }
};

export const deleteInboxMessage = async (req, res) => {
  try {
    const mailbox = sanitizeMailbox(req.query.mailbox || req.body?.mailbox);
    const folder = String(req.query.folder || req.body?.folder || 'INBOX').toUpperCase();
    const permanent = req.query.permanent === 'true' || req.body?.permanent === true;

    const result = await deleteMessage({
      mailbox,
      folder,
      uid: req.params.uid,
      permanent,
    });

    res.json(result);
  } catch (err) {
    console.error('[AdminInbox] Error deleteInboxMessage:', err?.message);
    res.status(err?.status || 500).json({ error: err?.message || 'No se pudo borrar el correo.' });
  }
};

export const replyInboxMessage = async (req, res) => {
  try {
    const mailbox = sanitizeMailbox(req.body?.mailbox);
    const result = await replyToMessage({
      mailbox,
      to: req.body?.to,
      subject: req.body?.subject,
      text: req.body?.text,
      inReplyTo: req.body?.inReplyTo,
      references: req.body?.references,
    });
    res.json(result);
  } catch (err) {
    console.error('[AdminInbox] Error replyInboxMessage:', err?.message);
    res.status(err?.status || 500).json({ error: err?.message || 'No se pudo enviar la respuesta.' });
  }
};

export const getInboxRules = async (req, res) => {
  try {
    const rules = await db.AdminEmailRule.findAll({
      order: [['updated_at', 'DESC']],
      raw: true,
    });
    res.json({ rules });
  } catch (err) {
    console.error('[AdminInbox] Error getInboxRules:', err);
    res.status(500).json({ error: 'No se pudieron cargar las reglas.' });
  }
};

export const upsertInboxRule = async (req, res) => {
  try {
    const matchType = req.body?.match_type === 'domain' ? 'domain' : 'email';
    const rawVal = String(req.body?.match_value || '').trim().toLowerCase().replace(/^@/, '');
    if (!rawVal || (matchType === 'email' && !rawVal.includes('@')) || (matchType === 'domain' && !rawVal.includes('.'))) {
      return res.status(400).json({ error: 'Introduce un email o dominio válido.' });
    }
    const priority = normalizePriority(req.body?.priority);
    const category = normalizeCategory(req.body?.category);
    const isSpam = Boolean(req.body?.is_spam || category === 'spam');
    const mailbox = VALID_MAILBOXES.has(req.body?.mailbox) ? req.body.mailbox : null;

    await db.AdminEmailRule.upsert({
      match_type: matchType,
      match_value: rawVal.slice(0, 180),
      priority,
      category,
      is_spam: isSpam,
      mailbox,
      created_by: req.user?.id || null,
    });

    const rule = await db.AdminEmailRule.findOne({
      where: { match_type: matchType, match_value: rawVal.slice(0, 180) },
      raw: true,
    });
    res.json({ ok: true, rule });
  } catch (err) {
    console.error('[AdminInbox] Error upsertInboxRule:', err);
    res.status(500).json({ error: 'No se pudo guardar la regla.' });
  }
};

export const deleteInboxRule = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID de regla no válido.' });
    }
    await db.AdminEmailRule.destroy({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    console.error('[AdminInbox] Error deleteInboxRule:', err);
    res.status(500).json({ error: 'No se pudo eliminar la regla.' });
  }
};
