export const smtpHost = process.env.EMAIL_HOST?.trim();
export const smtpPort = Number(process.env.EMAIL_PORT?.trim() || 587);
export const publicApiOrigin = new URL(process.env.PUBLIC_API_URL || 'https://api.profitnessglass.es').origin;

export const domainMailboxes = {
  notifications: 'notificaciones@profitnessglass.es',
  support: 'soporte@profitnessglass.es',
  privacy: 'privacidad@profitnessglass.es'
};

export const isDomainSmtpConfigured = smtpHost?.toLowerCase() === 'smtp.dondominio.com'
  && process.env.EMAIL_USER?.trim().toLowerCase() === domainMailboxes.notifications
  && Boolean(process.env.EMAIL_PASS?.trim())
  && Number.isInteger(smtpPort) && smtpPort >= 1 && smtpPort <= 65535;

export const supportContact = domainMailboxes.support;
export const privacyContact = domainMailboxes.privacy;

const MAILBOX_META = [
  {
    key: 'support',
    label: 'Soporte',
    email: domainMailboxes.support,
    prefix: 'SUPPORT',
  },
  {
    key: 'notifications',
    label: 'Notificaciones',
    email: domainMailboxes.notifications,
    prefix: 'NOTIFICATIONS',
  },
  {
    key: 'privacy',
    label: 'Privacidad',
    email: domainMailboxes.privacy,
    prefix: 'PRIVACY',
  },
];

const parsePort = (value, fallback) => {
  const num = Number(String(value || '').trim() || fallback);
  return Number.isInteger(num) && num >= 1 && num <= 65535 ? num : fallback;
};

export const getMailboxConfig = (mailboxKey) => {
  const meta = MAILBOX_META.find((m) => m.key === mailboxKey);
  if (!meta) return null;

  const { key, label, email, prefix } = meta;
  const sharedImapHost = process.env.EMAIL_IMAP_HOST?.trim() || 'imap.dondominio.com';
  const sharedImapPort = parsePort(process.env.EMAIL_IMAP_PORT, 993);
  const sharedSmtpHost = smtpHost || 'smtp.dondominio.com';
  const sharedSmtpPort = parsePort(smtpPort, 587);

  const isNotifications = key === 'notifications';
  const defaultNotificationsPass =
    process.env.EMAIL_USER?.trim().toLowerCase() === email.toLowerCase()
      ? process.env.EMAIL_PASS?.trim() || ''
      : '';

  const imapHost = process.env[`${prefix}_IMAP_HOST`]?.trim() || sharedImapHost;
  const imapPort = parsePort(process.env[`${prefix}_IMAP_PORT`], sharedImapPort);
  const imapUser = process.env[`${prefix}_IMAP_USER`]?.trim() || email;
  const imapPass =
    process.env[`${prefix}_IMAP_PASS`]?.trim()
    || process.env[`${prefix}_EMAIL_PASS`]?.trim()
    || (isNotifications ? defaultNotificationsPass : '');

  const smtpMailboxHost = process.env[`${prefix}_SMTP_HOST`]?.trim() || sharedSmtpHost;
  const smtpMailboxPort = parsePort(process.env[`${prefix}_SMTP_PORT`], sharedSmtpPort);
  const smtpMailboxUser = process.env[`${prefix}_SMTP_USER`]?.trim() || imapUser || email;
  const smtpMailboxPass =
    process.env[`${prefix}_SMTP_PASS`]?.trim()
    || imapPass
    || (isNotifications ? defaultNotificationsPass : '');

  return {
    key,
    label,
    email,
    imap: {
      host: imapHost,
      port: imapPort,
      secure: imapPort === 993,
      user: imapUser,
      pass: imapPass,
    },
    smtp: {
      host: smtpMailboxHost,
      port: smtpMailboxPort,
      secure: smtpMailboxPort === 465,
      user: smtpMailboxUser,
      pass: smtpMailboxPass,
    },
    imapConfigured: Boolean(imapHost && imapUser && imapPass),
    smtpConfigured: Boolean(smtpMailboxHost && smtpMailboxUser && smtpMailboxPass),
    missingEnvHint: isNotifications
      ? 'EMAIL_PASS (o NOTIFICATIONS_IMAP_PASS)'
      : `${prefix}_IMAP_PASS`,
  };
};

export const getPublicMailboxAccounts = () =>
  MAILBOX_META.map(({ key }) => {
    const cfg = getMailboxConfig(key);
    return {
      key: cfg.key,
      label: cfg.label,
      email: cfg.email,
      imapHost: cfg.imap.host,
      imapPort: cfg.imap.port,
      imapConfigured: cfg.imapConfigured,
      smtpConfigured: cfg.smtpConfigured,
      missingEnvHint: cfg.missingEnvHint,
    };
  });
