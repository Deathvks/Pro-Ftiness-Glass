/* backend/services/imapInboxService.js */
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import sanitizeHtml from 'sanitize-html';
import { getMailboxConfig, getPublicMailboxAccounts } from '../config/mailContacts.js';
import db from '../models/index.js';
import { createNotification } from './notificationService.js';
import { emitToAdmins } from './socketBus.js';

const FOLDER_KEYS = ['INBOX', 'SENT', 'SPAM', 'TRASH'];

const FOLDER_PATTERNS = {
  SENT: {
    specialUse: ['\\Sent'],
    names: [/^(sent|enviados|sent items|sent messages|correo enviado)$/i, /sent|enviado/i],
  },
  SPAM: {
    specialUse: ['\\Junk'],
    names: [/^(spam|junk|correo no deseado|bulk|junk e-?mail)$/i, /spam|junk|no deseado/i],
  },
  TRASH: {
    specialUse: ['\\Trash'],
    names: [/^(trash|papelera|deleted|deleted items|deleted messages|bin)$/i, /trash|papelera|deleted/i],
  },
};

const PRIORITY_VALUES = new Set(['urgent', 'high', 'normal', 'low', 'none']);
const CATEGORY_VALUES = new Set(['support', 'partner', 'privacy', 'billing', 'spam', 'other', 'none']);

export const normalizePriority = (value) => {
  const v = String(value || 'none').trim().toLowerCase();
  return PRIORITY_VALUES.has(v) ? v : 'none';
};

export const normalizeCategory = (value) => {
  const v = String(value || 'none').trim().toLowerCase();
  return CATEGORY_VALUES.has(v) ? v : 'none';
};

export const normalizeMessageKey = (messageId, folder, uid) => {
  const raw = String(messageId || '').trim().replace(/^<|>$/g, '').trim();
  if (raw) return raw.slice(0, 250);
  return `uid:${String(folder || 'INBOX').toUpperCase()}:${uid}`;
};

const extractEmailAddress = (addrObj) => {
  if (!addrObj) return { name: '', email: '' };
  const first = Array.isArray(addrObj) ? addrObj[0] : addrObj;
  const email = String(first?.address || first?.value?.[0]?.address || '').trim().toLowerCase();
  const name = String(first?.name || first?.value?.[0]?.name || '').trim();
  return { name, email };
};

const extractAddressList = (addrList) => {
  if (!addrList) return [];
  const arr = Array.isArray(addrList) ? addrList : addrList.value || [];
  return arr
    .map((item) => ({
      name: String(item?.name || '').trim(),
      email: String(item?.address || '').trim().toLowerCase(),
    }))
    .filter((item) => item.email);
};

const sanitizeEmailHtml = (html) => {
  if (!html) return '';
  return sanitizeHtml(String(html), {
    allowedTags: [
      'a', 'abbr', 'b', 'blockquote', 'br', 'caption', 'code', 'div', 'em',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'li', 'ol', 'p',
      'pre', 's', 'small', 'span', 'strong', 'sub', 'sup', 'table', 'tbody',
      'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel', 'style'],
      img: ['src', 'alt', 'width', 'height', 'style'],
      table: ['border', 'cellpadding', 'cellspacing', 'width', 'align', 'bgcolor', 'style'],
      td: ['colspan', 'rowspan', 'width', 'height', 'align', 'valign', 'bgcolor', 'style'],
      th: ['colspan', 'rowspan', 'width', 'height', 'align', 'valign', 'bgcolor', 'style'],
      '*': ['style', 'align', 'valign', 'bgcolor', 'color'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['http', 'https', 'data'],
    },
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer nofollow' }, true),
    },
    disallowedTagsMode: 'discard',
  });
};

const createImapClient = (cfg) =>
  new ImapFlow({
    host: cfg.imap.host,
    port: cfg.imap.port,
    secure: cfg.imap.secure,
    auth: {
      user: cfg.imap.user,
      pass: cfg.imap.pass,
    },
    logger: false,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    tls: {
      rejectUnauthorized: true,
    },
  });

const withImapClient = async (mailboxKey, handler) => {
  const cfg = getMailboxConfig(mailboxKey);
  if (!cfg) {
    const err = new Error('Cuenta de correo no válida.');
    err.status = 400;
    throw err;
  }
  if (!cfg.imapConfigured) {
    const err = new Error(
      `La cuenta ${cfg.email} aún no tiene contraseña IMAP configurada (${cfg.missingEnvHint}).`
    );
    err.status = 412;
    err.code = 'IMAP_NOT_CONFIGURED';
    err.missingEnvHint = cfg.missingEnvHint;
    throw err;
  }

  const client = createImapClient(cfg);
  try {
    await client.connect();
    return await handler(client, cfg);
  } catch (err) {
    if (err?.status) throw err;
    const msg = String(err?.responseText || err?.message || 'Error conectando por IMAP');
    const wrapped = new Error(`Error IMAP en ${cfg.email}: ${msg}`);
    wrapped.status = err?.authenticationFailed ? 401 : 502;
    wrapped.code = err?.authenticationFailed ? 'IMAP_AUTH_FAILED' : 'IMAP_ERROR';
    throw wrapped;
  } finally {
    await client.logout().catch(() => {
      try { client.close(); } catch {}
    });
  }
};

const resolveFoldersMap = async (client) => {
  const list = await client.list();
  const map = { INBOX: 'INBOX', SENT: null, SPAM: null, TRASH: null };

  for (const key of ['SENT', 'SPAM', 'TRASH']) {
    const spec = FOLDER_PATTERNS[key];
    // 1. Coincidencia por atributo RFC specialUse
    const bySpecial = list.find((mb) =>
      spec.specialUse.some((flag) => mb.specialUse === flag || (Array.isArray(mb.flags) && mb.flags.includes(flag)))
    );
    if (bySpecial) {
      map[key] = bySpecial.path;
      continue;
    }
    // 2. Coincidencia por nombre común exacto y luego parcial
    for (const regex of spec.names) {
      const byName = list.find((mb) => regex.test(mb.name || '') || regex.test(mb.path || ''));
      if (byName) {
        map[key] = byName.path;
        break;
      }
    }
  }
  return map;
};

const loadMetaAndRules = async (mailboxKey, messageKeys = [], senderEmails = []) => {
  const metaByKey = new Map();
  const rulesByEmail = new Map();
  const rulesByDomain = new Map();

  try {
    if (db.AdminEmailMeta && messageKeys.length > 0) {
      const rows = await db.AdminEmailMeta.findAll({
        where: {
          mailbox: mailboxKey,
          message_key: messageKeys,
        },
        raw: true,
      });
      for (const r of rows) {
        metaByKey.set(r.message_key, r);
      }
    }

    if (db.AdminEmailRule) {
      const rules = await db.AdminEmailRule.findAll({ raw: true });
      for (const rule of rules) {
        if (rule.mailbox && rule.mailbox !== mailboxKey) continue;
        const val = String(rule.match_value || '').toLowerCase().trim();
        if (!val) continue;
        if (rule.match_type === 'email') {
          rulesByEmail.set(val, rule);
        } else if (rule.match_type === 'domain') {
          rulesByDomain.set(val, rule);
        }
      }
    }
  } catch (err) {
    console.warn('[ImapInbox] Error cargando metadatos/reglas:', err?.message);
  }

  // senderEmails se mantiene en firma por extensibilidad
  void senderEmails;
  return { metaByKey, rulesByEmail, rulesByDomain };
};

const resolveMessageMeta = (messageKey, senderEmail, { metaByKey, rulesByEmail, rulesByDomain }, context = {}) => {
  const { mailbox = 'support', subject = '' } = context;
  const direct = metaByKey.get(messageKey);
  if (direct) {
    return {
      priority: normalizePriority(direct.priority),
      category: normalizeCategory(direct.category),
      isSpam: Boolean(direct.is_spam || direct.category === 'spam'),
      notes: direct.notes || '',
      metaSource: 'message',
      ruleId: null,
    };
  }

  const cleanSender = String(senderEmail || '').trim().toLowerCase();
  if (cleanSender) {
    const emailRule = rulesByEmail.get(cleanSender);
    if (emailRule) {
      const rulePriority = normalizePriority(emailRule.priority);
      return {
        priority: rulePriority === 'none' ? 'normal' : rulePriority,
        category: normalizeCategory(emailRule.category),
        isSpam: Boolean(emailRule.is_spam || emailRule.category === 'spam'),
        notes: '',
        metaSource: 'rule_email',
        ruleId: emailRule.id,
      };
    }

    const domain = cleanSender.split('@')[1] || '';
    if (domain && rulesByDomain.has(domain)) {
      const domainRule = rulesByDomain.get(domain);
      const rulePriority = normalizePriority(domainRule.priority);
      return {
        priority: rulePriority === 'none' ? 'normal' : rulePriority,
        category: normalizeCategory(domainRule.category),
        isSpam: Boolean(domainRule.is_spam || domainRule.category === 'spam'),
        notes: '',
        metaSource: 'rule_domain',
        ruleId: domainRule.id,
      };
    }
  }

  const subjectText = String(subject || '').trim();
  if (/^\[colaboraci[oó]n\b/i.test(subjectText)) {
    return {
      priority: 'high',
      category: 'partner',
      isSpam: false,
      notes: '',
      metaSource: 'auto_form',
      ruleId: null,
    };
  }

  const defaultCategory =
    mailbox === 'privacy' ? 'privacy' : mailbox === 'support' ? 'support' : 'none';

  return {
    priority: 'normal',
    category: defaultCategory,
    isSpam: false,
    notes: '',
    metaSource: 'default',
    ruleId: null,
  };
};

export const getAccountsOverview = async () => {
  const accounts = getPublicMailboxAccounts();
  const enriched = await Promise.all(
    accounts.map(async (acc) => {
      if (!acc.imapConfigured) {
        return {
          ...acc,
          connected: false,
          unreadCount: 0,
          totalCount: 0,
          statusError: null,
        };
      }
      try {
        const status = await withImapClient(acc.key, async (client) => {
          const st = await client.status('INBOX', { unseen: true, messages: true });
          const foldersMap = await resolveFoldersMap(client);
          return {
            unreadCount: Number(st?.unseen || 0),
            totalCount: Number(st?.messages || 0),
            availableFolders: FOLDER_KEYS.filter((k) => Boolean(foldersMap[k])),
          };
        });
        return {
          ...acc,
          connected: true,
          ...status,
          statusError: null,
        };
      } catch (err) {
        return {
          ...acc,
          connected: false,
          unreadCount: 0,
          totalCount: 0,
          statusError: err?.message || 'No se pudo conectar',
        };
      }
    })
  );
  return enriched;
};

export const listMessages = async ({
  mailbox = 'support',
  folder = 'INBOX',
  page = 1,
  limit = 20,
  sort = 'desc',
  search = '',
  priority = 'all',
  category = 'all',
  unreadOnly = false,
}) => {
  const logicalFolder = FOLDER_KEYS.includes(String(folder).toUpperCase())
    ? String(folder).toUpperCase()
    : 'INBOX';
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 5), 40);
  const safePage = Math.max(parseInt(page, 10) || 1, 1);
  const cleanSort = sort === 'asc' ? 'asc' : 'desc';
  const cleanSearch = String(search || '').trim().toLowerCase();
  const hasClientFilter =
    Boolean(cleanSearch) ||
    (priority && priority !== 'all') ||
    (category && category !== 'all') ||
    Boolean(unreadOnly);

  return withImapClient(mailbox, async (client) => {
    const foldersMap = await resolveFoldersMap(client);
    const targetPath = foldersMap[logicalFolder];
    if (!targetPath) {
      return {
        mailbox,
        folder: logicalFolder,
        folderMissing: true,
        availableFolders: FOLDER_KEYS.filter((k) => Boolean(foldersMap[k])),
        messages: [],
        total: 0,
        page: safePage,
        totalPages: 1,
        unreadCount: 0,
      };
    }

    const lock = await client.getMailboxLock(targetPath);
    try {
      const mbStatus = client.mailbox || { exists: 0 };
      const allUids = mbStatus.exists > 0
        ? await client.search({ all: true }, { uid: true })
        : [];

      const orderedUids = Array.isArray(allUids)
        ? [...allUids].sort((a, b) => (cleanSort === 'desc' ? b - a : a - b))
        : [];

      // Si no hay filtros locales, pedimos solo la página actual al servidor IMAP.
      // Si hay búsqueda/filtro de categoría/prioridad/no leídos, leemos hasta los últimos 150.
      const windowUids = hasClientFilter
        ? orderedUids.slice(0, 150)
        : orderedUids.slice((safePage - 1) * safeLimit, safePage * safeLimit);

      const rawItems = [];
      if (windowUids.length > 0) {
        const fetched = client.fetch(
          windowUids,
          {
            uid: true,
            flags: true,
            envelope: true,
            internalDate: true,
            size: true,
            bodyStructure: true,
          },
          { uid: true }
        );

        for await (const msg of fetched) {
          const from = extractEmailAddress(msg.envelope?.from);
          const to = extractAddressList(msg.envelope?.to);
          const messageKey = normalizeMessageKey(msg.envelope?.messageId, logicalFolder, msg.uid);
          const flags = msg.flags instanceof Set ? msg.flags : new Set();
          const hasAttachments = hasAttachmentInStructure(msg.bodyStructure);
          const msgDate = msg.envelope?.date || msg.internalDate || null;

          rawItems.push({
            uid: msg.uid,
            mailbox,
            folder: logicalFolder,
            messageKey,
            messageId: msg.envelope?.messageId || null,
            subject: String(msg.envelope?.subject || '(Sin asunto)').trim() || '(Sin asunto)',
            fromName: from.name,
            fromEmail: from.email,
            to,
            date: msgDate ? new Date(msgDate).toISOString() : null,
            timestamp: msgDate ? new Date(msgDate).getTime() : 0,
            seen: flags.has('\\Seen'),
            flagged: flags.has('\\Flagged'),
            answered: flags.has('\\Answered'),
            size: Number(msg.size || 0),
            hasAttachments,
          });
        }
      }

      // Ordenar por fecha real
      rawItems.sort((a, b) =>
        cleanSort === 'desc' ? b.timestamp - a.timestamp : a.timestamp - b.timestamp
      );

      // Cruzar metadatos persistidos + reglas automáticas de remitente
      const lookups = await loadMetaAndRules(
        mailbox,
        rawItems.map((m) => m.messageKey),
        rawItems.map((m) => m.fromEmail)
      );

      let enriched = rawItems.map((item) => {
        const meta = resolveMessageMeta(item.messageKey, item.fromEmail, lookups, {
          mailbox,
          subject: item.subject,
        });
        return {
          ...item,
          ...meta,
          isSpam: logicalFolder === 'SPAM' ? true : meta.isSpam,
        };
      });

      if (hasClientFilter) {
        enriched = enriched.filter((item) => {
          if (unreadOnly && item.seen) return false;
          if (priority && priority !== 'all' && item.priority !== priority) return false;
          if (category && category !== 'all') {
            if (category === 'spam') {
              if (!item.isSpam && item.category !== 'spam') return false;
            } else if (item.category !== category) {
              return false;
            }
          }
          if (cleanSearch) {
            const hay = `${item.subject} ${item.fromName} ${item.fromEmail} ${item.notes || ''}`.toLowerCase();
            if (!hay.includes(cleanSearch)) return false;
          }
          return true;
        });
      }

      const total = hasClientFilter ? enriched.length : orderedUids.length;
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));
      const paged = hasClientFilter
        ? enriched.slice((safePage - 1) * safeLimit, safePage * safeLimit)
        : enriched;

      const st = await client.status(targetPath, { unseen: true }).catch(() => ({ unseen: 0 }));

      return {
        mailbox,
        folder: logicalFolder,
        folderMissing: false,
        availableFolders: FOLDER_KEYS.filter((k) => Boolean(foldersMap[k])),
        messages: paged,
        total,
        page: safePage,
        totalPages,
        unreadCount: Number(st?.unseen || 0),
        partialScan: hasClientFilter && orderedUids.length > 150,
      };
    } finally {
      lock.release();
    }
  });
};

const sniffAttachmentType = (att) => {
  const buf = Buffer.isBuffer(att?.content) ? att.content : null;
  let ct = String(att?.contentType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  const rawName = String(att?.filename || '').trim();
  const lowerName = rawName.toLowerCase();

  if (buf && buf.length >= 5) {
    if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
      ct = 'application/pdf';
    } else if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      ct = 'image/png';
    } else if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      ct = 'image/jpeg';
    } else if (buf.subarray(0, 4).toString('ascii') === 'GIF8') {
      ct = 'image/gif';
    } else if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
      ct = 'image/webp';
    }
  }

  if (ct === 'application/octet-stream' && lowerName.endsWith('.pdf')) {
    ct = 'application/pdf';
  }

  const isPdf = ct === 'application/pdf' || lowerName.endsWith('.pdf');
  const isImage = /^image\/(png|jpe?g|gif|webp|bmp)$/.test(ct);
  const isText =
    ct.startsWith('text/') ||
    ct === 'application/json' ||
    ct === 'application/xml' ||
    ct === 'message/delivery-status' ||
    ct === 'message/rfc822' ||
    /\.(txt|csv|log|json|xml|ics|eml|md)$/i.test(lowerName);

  return { contentType: ct, isPdf, isImage, isText };
};

const guessExtensionFromType = (ct, isPdf, isText) => {
  if (isPdf) return '.pdf';
  if (ct === 'image/png') return '.png';
  if (ct === 'image/jpeg') return '.jpg';
  if (ct === 'image/gif') return '.gif';
  if (ct === 'image/webp') return '.webp';
  if (ct === 'text/calendar') return '.ics';
  if (ct === 'text/csv') return '.csv';
  if (ct === 'text/html') return '.html';
  if (ct === 'application/json') return '.json';
  if (ct === 'application/xml' || ct === 'text/xml') return '.xml';
  if (ct === 'message/delivery-status' || isText) return '.txt';
  return '';
};

const describeAttachment = (att, index) => {
  const meta = sniffAttachmentType(att);
  const rawName = String(att?.filename || '').trim();
  const ext = guessExtensionFromType(meta.contentType, meta.isPdf, meta.isText);
  const fallbackBase = meta.isPdf
    ? `documento-${index + 1}`
    : meta.isImage
    ? `imagen-${index + 1}`
    : `adjunto-${index + 1}`;
  const filename = rawName || `${fallbackBase}${ext}`;

  return {
    index,
    filename,
    contentType: meta.contentType,
    size: Number(att?.size || (Buffer.isBuffer(att?.content) ? att.content.length : 0)),
    isPdf: meta.isPdf,
    isImage: meta.isImage,
    isText: meta.isText,
  };
};

const hasAttachmentInStructure = (node) => {
  if (!node) return false;
  if (node.disposition && String(node.disposition).toLowerCase() === 'attachment') {
    return true;
  }
  if (Array.isArray(node.childNodes)) {
    return node.childNodes.some(hasAttachmentInStructure);
  }
  return false;
};

export const getMessageDetail = async ({ mailbox, folder = 'INBOX', uid, markRead = true }) => {
  const numericUid = parseInt(uid, 10);
  if (!Number.isInteger(numericUid) || numericUid <= 0) {
    const err = new Error('ID de mensaje no válido.');
    err.status = 400;
    throw err;
  }
  const logicalFolder = FOLDER_KEYS.includes(String(folder).toUpperCase())
    ? String(folder).toUpperCase()
    : 'INBOX';

  return withImapClient(mailbox, async (client) => {
    const foldersMap = await resolveFoldersMap(client);
    const targetPath = foldersMap[logicalFolder];
    if (!targetPath) {
      const err = new Error(`La carpeta ${logicalFolder} no existe en este buzón.`);
      err.status = 404;
      throw err;
    }

    const lock = await client.getMailboxLock(targetPath);
    try {
      const fetched = await client.fetchOne(
        numericUid,
        {
          uid: true,
          flags: true,
          envelope: true,
          internalDate: true,
          size: true,
          source: true,
        },
        { uid: true }
      );

      if (!fetched) {
        const err = new Error('El correo ya no existe en el servidor.');
        err.status = 404;
        throw err;
      }

      if (markRead && !(fetched.flags instanceof Set && fetched.flags.has('\\Seen'))) {
        await client.messageFlagsAdd(numericUid, ['\\Seen'], { uid: true }).catch(() => {});
      }

      const parsed = await simpleParser(fetched.source);
      const from = extractEmailAddress(parsed.from || fetched.envelope?.from);
      const to = extractAddressList(parsed.to || fetched.envelope?.to);
      const cc = extractAddressList(parsed.cc);
      const replyTo = extractAddressList(parsed.replyTo);
      const messageKey = normalizeMessageKey(parsed.messageId || fetched.envelope?.messageId, logicalFolder, numericUid);
      const resolvedSubject = String(parsed.subject || fetched.envelope?.subject || '(Sin asunto)').trim();
      const lookups = await loadMetaAndRules(mailbox, [messageKey], [from.email]);
      const meta = resolveMessageMeta(messageKey, from.email, lookups, {
        mailbox,
        subject: resolvedSubject,
      });

      const safeHtml = parsed.html ? sanitizeEmailHtml(parsed.html) : '';
      const textBody = String(parsed.text || '').trim();
      const attachments = Array.isArray(parsed.attachments)
        ? parsed.attachments.map((att, idx) => describeAttachment(att, idx))
        : [];

      const flags = fetched.flags instanceof Set ? fetched.flags : new Set();

      return {
        uid: numericUid,
        mailbox,
        folder: logicalFolder,
        messageKey,
        messageId: parsed.messageId || fetched.envelope?.messageId || null,
        inReplyTo: parsed.inReplyTo || null,
        references: Array.isArray(parsed.references)
          ? parsed.references.join(' ')
          : String(parsed.references || ''),
        subject: String(parsed.subject || fetched.envelope?.subject || '(Sin asunto)').trim(),
        fromName: from.name,
        fromEmail: from.email,
        to,
        cc,
        replyTo,
        date: (parsed.date || fetched.envelope?.date || fetched.internalDate || new Date()).toISOString(),
        seen: markRead ? true : flags.has('\\Seen'),
        flagged: flags.has('\\Flagged'),
        answered: flags.has('\\Answered'),
        size: Number(fetched.size || 0),
        html: safeHtml,
        text: textBody,
        attachments,
        ...meta,
        isSpam: logicalFolder === 'SPAM' ? true : meta.isSpam,
      };
    } finally {
      lock.release();
    }
  });
};

export const getMessageAttachment = async ({ mailbox, folder = 'INBOX', uid, index }) => {
  const numericUid = parseInt(uid, 10);
  const attIndex = parseInt(index, 10);
  if (!Number.isInteger(numericUid) || numericUid <= 0) {
    const err = new Error('ID de mensaje no válido.');
    err.status = 400;
    throw err;
  }
  if (!Number.isInteger(attIndex) || attIndex < 0) {
    const err = new Error('Índice de adjunto no válido.');
    err.status = 400;
    throw err;
  }
  const logicalFolder = FOLDER_KEYS.includes(String(folder).toUpperCase())
    ? String(folder).toUpperCase()
    : 'INBOX';

  return withImapClient(mailbox, async (client) => {
    const foldersMap = await resolveFoldersMap(client);
    const targetPath = foldersMap[logicalFolder];
    if (!targetPath) {
      const err = new Error(`La carpeta ${logicalFolder} no existe en este buzón.`);
      err.status = 404;
      throw err;
    }

    const lock = await client.getMailboxLock(targetPath);
    try {
      const fetched = await client.fetchOne(
        numericUid,
        { uid: true, source: true },
        { uid: true }
      );
      if (!fetched?.source) {
        const err = new Error('El correo ya no existe en el servidor.');
        err.status = 404;
        throw err;
      }

      const parsed = await simpleParser(fetched.source);
      const list = Array.isArray(parsed.attachments) ? parsed.attachments : [];
      const att = list[attIndex];
      if (!att || !att.content) {
        const err = new Error('Adjunto no encontrado.');
        err.status = 404;
        throw err;
      }

      const buffer = Buffer.isBuffer(att.content) ? att.content : Buffer.from(att.content);
      if (buffer.length > 25 * 1024 * 1024) {
        const err = new Error('El adjunto supera el límite de 25 MB.');
        err.status = 413;
        throw err;
      }

      const info = describeAttachment(att, attIndex);
      return {
        ...info,
        size: buffer.length,
        buffer,
      };
    } finally {
      lock.release();
    }
  });
};

export const setMessageFlags = async ({ mailbox, folder = 'INBOX', uid, seen, flagged }) => {
  const numericUid = parseInt(uid, 10);
  if (!Number.isInteger(numericUid) || numericUid <= 0) {
    const err = new Error('ID de mensaje no válido.');
    err.status = 400;
    throw err;
  }
  const logicalFolder = FOLDER_KEYS.includes(String(folder).toUpperCase())
    ? String(folder).toUpperCase()
    : 'INBOX';

  return withImapClient(mailbox, async (client) => {
    const foldersMap = await resolveFoldersMap(client);
    const targetPath = foldersMap[logicalFolder];
    if (!targetPath) {
      const err = new Error(`La carpeta ${logicalFolder} no existe.`);
      err.status = 404;
      throw err;
    }

    const lock = await client.getMailboxLock(targetPath);
    try {
      if (typeof seen === 'boolean') {
        if (seen) await client.messageFlagsAdd(numericUid, ['\\Seen'], { uid: true });
        else await client.messageFlagsRemove(numericUid, ['\\Seen'], { uid: true });
      }
      if (typeof flagged === 'boolean') {
        if (flagged) await client.messageFlagsAdd(numericUid, ['\\Flagged'], { uid: true });
        else await client.messageFlagsRemove(numericUid, ['\\Flagged'], { uid: true });
      }
      return { ok: true, uid: numericUid, seen, flagged };
    } finally {
      lock.release();
    }
  });
};

export const moveMessageToFolder = async ({ mailbox, folder = 'INBOX', uid, targetFolder = 'SPAM' }) => {
  const numericUid = parseInt(uid, 10);
  const srcLogical = FOLDER_KEYS.includes(String(folder).toUpperCase())
    ? String(folder).toUpperCase()
    : 'INBOX';
  const dstLogical = FOLDER_KEYS.includes(String(targetFolder).toUpperCase())
    ? String(targetFolder).toUpperCase()
    : 'SPAM';

  if (!Number.isInteger(numericUid) || numericUid <= 0) {
    const err = new Error('ID de mensaje no válido.');
    err.status = 400;
    throw err;
  }

  return withImapClient(mailbox, async (client) => {
    const foldersMap = await resolveFoldersMap(client);
    const srcPath = foldersMap[srcLogical];
    const dstPath = foldersMap[dstLogical];

    if (!srcPath) {
      const err = new Error(`La carpeta de origen ${srcLogical} no existe.`);
      err.status = 404;
      throw err;
    }
    if (!dstPath) {
      return { ok: true, movedToFolder: false, targetFolder: dstLogical, reason: 'FOLDER_MISSING' };
    }
    if (srcPath === dstPath) {
      return { ok: true, movedToFolder: true, targetFolder: dstLogical };
    }

    const lock = await client.getMailboxLock(srcPath);
    try {
      await client.messageMove(numericUid, dstPath, { uid: true });
      return { ok: true, movedToFolder: true, targetFolder: dstLogical };
    } finally {
      lock.release();
    }
  });
};

export const deleteMessage = async ({ mailbox, folder = 'INBOX', uid, permanent = false }) => {
  const numericUid = parseInt(uid, 10);
  const srcLogical = FOLDER_KEYS.includes(String(folder).toUpperCase())
    ? String(folder).toUpperCase()
    : 'INBOX';

  if (!Number.isInteger(numericUid) || numericUid <= 0) {
    const err = new Error('ID de mensaje no válido.');
    err.status = 400;
    throw err;
  }

  return withImapClient(mailbox, async (client) => {
    const foldersMap = await resolveFoldersMap(client);
    const srcPath = foldersMap[srcLogical];
    if (!srcPath) {
      const err = new Error(`La carpeta ${srcLogical} no existe.`);
      err.status = 404;
      throw err;
    }

    const lock = await client.getMailboxLock(srcPath);
    try {
      // Si no está en Papelera y no piden borrado definitivo, lo movemos primero a Papelera
      if (!permanent && srcLogical !== 'TRASH' && foldersMap.TRASH) {
        await client.messageMove(numericUid, foldersMap.TRASH, { uid: true });
        return { ok: true, deletedPermanently: false, movedToTrash: true };
      }

      await client.messageDelete(numericUid, { uid: true });
      return { ok: true, deletedPermanently: true, movedToTrash: false };
    } finally {
      lock.release();
    }
  });
};

export const replyToMessage = async ({
  mailbox = 'support',
  to,
  subject,
  text,
  inReplyTo,
  references,
}) => {
  const cfg = getMailboxConfig(mailbox);
  if (!cfg) {
    const err = new Error('Cuenta de correo no válida.');
    err.status = 400;
    throw err;
  }
  if (!cfg.smtpConfigured) {
    const err = new Error(
      `La cuenta ${cfg.email} no tiene contraseña SMTP configurada (${cfg.missingEnvHint}).`
    );
    err.status = 412;
    throw err;
  }

  const cleanTo = String(to || '').trim();
  const cleanText = String(text || '').trim();
  if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanTo)) {
    const err = new Error('Dirección de destino no válida.');
    err.status = 400;
    throw err;
  }
  if (cleanText.length < 2) {
    const err = new Error('Escribe el mensaje de respuesta.');
    err.status = 400;
    throw err;
  }

  const rawSubject = String(subject || '').trim() || 'Respuesta de Pro Fitness Glass';
  const replySubject = /^re:/i.test(rawSubject) ? rawSubject : `Re: ${rawSubject}`;

  const smtpTransport = nodemailer.createTransport({
    host: cfg.smtp.host,
    port: cfg.smtp.port,
    secure: cfg.smtp.secure,
    requireTLS: !cfg.smtp.secure,
    auth: {
      user: cfg.smtp.user,
      pass: cfg.smtp.pass,
    },
  });

  const headers = {};
  if (inReplyTo) headers['In-Reply-To'] = String(inReplyTo).trim();
  if (references) headers.References = String(references).trim();

  const escapedText = cleanText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; line-height: 1.65; font-size: 15px;">
    <div style="white-space: pre-wrap;">${escapedText}</div>
    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0 16px;" />
    <p style="margin: 0; font-size: 12px; color: #64748b;"><strong>Pro Fitness Glass · ${cfg.label}</strong><br />${cfg.email}</p>
  </div>`;

  const result = await smtpTransport.sendMail({
    from: { name: `Pro Fitness Glass · ${cfg.label}`, address: cfg.email },
    replyTo: cfg.email,
    to: cleanTo,
    subject: replySubject,
    text: `${cleanText}\n\n--\nPro Fitness Glass · ${cfg.label}\n${cfg.email}`,
    html,
    headers,
  });

  if (db?.EmailDeliveryLog) {
    await db.EmailDeliveryLog.create({
      recipient_email: cleanTo,
      subject: replySubject,
      status: 'sent',
    }).catch(() => {});
  }

  return { ok: true, messageId: result?.messageId || null, from: cfg.email };
};

const INBOX_WATCH_SETTINGS_KEY = 'admin_inbox_last_uids';
let isCheckingNewEmails = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const loadSavedLastUids = async () => {
  try {
    if (!db?.SystemSettings) return null;
    const row = await db.SystemSettings.findByPk(INBOX_WATCH_SETTINGS_KEY);
    if (!row?.value) return {};
    const parsed = JSON.parse(row.value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const saveLastUids = async (state) => {
  if (!db?.SystemSettings) return;
  await db.SystemSettings.upsert({
    key: INBOX_WATCH_SETTINGS_KEY,
    value: JSON.stringify(state),
  });
};

/**
 * Comprueba de forma ligera y secuencial si hay correos nuevos en las 3 cuentas
 * y envía push + notificación interna SOLO a administradores.
 */
export const checkForNewEmailsForAdminPush = async () => {
  if (isCheckingNewEmails) return { skipped: true };
  isCheckingNewEmails = true;

  try {
    const accounts = getPublicMailboxAccounts().filter((a) => a.imapConfigured);
    if (accounts.length === 0) return { checked: 0, notified: 0 };

    const savedState = await loadSavedLastUids();
    if (!savedState) return { skipped: true };

    const nextState = { ...savedState };
    let stateChanged = false;
    let notified = 0;

    // Cargar admins y reglas una sola vez por ciclo
    const [admins, rules] = await Promise.all([
      db.User.findAll({
        where: { role: 'admin' },
        attributes: ['id'],
        raw: true,
      }),
      db.AdminEmailRule
        ? db.AdminEmailRule.findAll({ raw: true }).catch(() => [])
        : Promise.resolve([]),
    ]);

    const rulesByEmail = new Map();
    const rulesByDomain = new Map();
    for (const r of rules) {
      const val = String(r.match_value || '').trim().toLowerCase();
      if (!val) continue;
      if (r.match_type === 'email') rulesByEmail.set(val, r);
      else if (r.match_type === 'domain') rulesByDomain.set(val, r);
    }

    for (let i = 0; i < accounts.length; i += 1) {
      const acc = accounts[i];
      if (i > 0) await sleep(800); // Pausa suave entre cuentas para evitar límites en DonDominio

      try {
        const result = await withImapClient(acc.key, async (client, cfg) => {
          const lock = await client.getMailboxLock('INBOX');
          try {
            const exists = Number(client.mailbox?.exists || 0);
            const allUids = exists > 0
              ? await client.search({ all: true }, { uid: true })
              : [];
            const sortedUids = Array.isArray(allUids)
              ? [...allUids].sort((a, b) => a - b)
              : [];
            const maxUid = sortedUids.length > 0 ? sortedUids[sortedUids.length - 1] : 0;

            const prevRaw = savedState[acc.key];
            // Primera ejecución: guardamos línea base sin enviar avisos de correos antiguos
            if (prevRaw === undefined || prevRaw === null) {
              return { baseline: true, maxUid, newMessages: [] };
            }

            const prevUid = Number(prevRaw) || 0;
            if (maxUid <= prevUid) {
              return { baseline: false, maxUid, newMessages: [] };
            }

            const newUids = sortedUids.filter((u) => u > prevUid);
            // Evitar ráfaga si entraron muchos correos de golpe
            const batchUids = newUids.slice(-5);
            const newMessages = [];

            const fetched = client.fetch(
              batchUids,
              { uid: true, envelope: true },
              { uid: true }
            );
            for await (const msg of fetched) {
              const from = extractEmailAddress(msg.envelope?.from);
              const subject = String(msg.envelope?.subject || '(Sin asunto)').trim().slice(0, 160);
              newMessages.push({
                uid: msg.uid,
                subject: subject || '(Sin asunto)',
                fromEmail: from.email,
                fromName: from.name,
                label: cfg.label,
                email: cfg.email,
              });
            }

            return { baseline: false, maxUid, newMessages, skippedCount: Math.max(0, newUids.length - batchUids.length) };
          } finally {
            lock.release();
          }
        });

        const prevVal = savedState[acc.key];
        if (prevVal === undefined || Number(result.maxUid) > Number(prevVal)) {
          nextState[acc.key] = Number(result.maxUid || 0);
          stateChanged = true;
        }

        if (!result.baseline && result.newMessages.length > 0 && admins.length > 0) {
          for (const msg of result.newMessages) {
            // Si el remitente/dominio está marcado como Spam en reglas automáticas, no molestamos con push
            const sender = String(msg.fromEmail || '').toLowerCase();
            const domain = sender.split('@')[1] || '';
            const rule = rulesByEmail.get(sender) || (domain ? rulesByDomain.get(domain) : null);
            if (rule && (!rule.mailbox || rule.mailbox === acc.key) && (rule.is_spam || rule.category === 'spam')) {
              continue;
            }

            const title = `Nuevo correo (${msg.label})`;
            const body = msg.subject;

            emitToAdmins('admin_inbox_new_email', {
              mailbox: acc.key,
              label: msg.label,
              email: msg.email,
              uid: msg.uid,
              subject: msg.subject,
              fromName: msg.fromName,
              fromEmail: msg.fromEmail,
            });

            await Promise.all(
              admins.map((admin) =>
                createNotification(admin.id, {
                  type: 'system',
                  title,
                  message: body,
                  data: {
                    url: '/adminPanel?section=inbox',
                    mailbox: acc.key,
                    mailboxEmail: msg.email,
                    uid: msg.uid,
                  },
                  pushPurpose: 'service',
                }).catch((err) => {
                  console.warn(`[AdminInboxPush] Error notificando admin ${admin.id}:`, err?.message);
                })
              )
            );
            notified += 1;
          }
        }
      } catch (mbErr) {
        console.warn(`[AdminInboxPush] Error comprobando ${acc.email}:`, mbErr?.message);
      }
    }

    if (stateChanged) {
      await saveLastUids(nextState);
    }

    return { checked: accounts.length, notified, state: nextState };
  } catch (err) {
    console.warn('[AdminInboxPush] Error general:', err?.message);
    return { error: err?.message };
  } finally {
    isCheckingNewEmails = false;
  }
};
