/* backend/services/emailService.js */
import nodemailer from 'nodemailer';
import crypto from 'crypto';
import db from '../models/index.js';
import { createEmailUnsubscribeToken } from '../utils/emailUnsubscribeToken.js';
import { getPromotionalEmailConsentStatuses } from './emailConsentService.js';
import { domainMailboxes, isDomainSmtpConfigured, privacyContact, publicApiOrigin, smtpHost, smtpPort, supportContact } from '../config/mailContacts.js';
import { cleanHeaderText, cleanMultiline } from '../utils/emailValidation.js';

const promotionalSender = 'Dylan Jesús Suárez Falcón';

const automaticEmailNotice = 'Este correo es automático. Si necesitas ayuda técnica, puedes responder para contactar con soporte.';

const transporter = isDomainSmtpConfigured ? nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  secure: smtpPort === 465,
  requireTLS: smtpPort !== 465,
  auth: {
    user: domainMailboxes.notifications,
    pass: process.env.EMAIL_PASS
  }
}) : null;

const sendMailAndLog = async (mailOptions, promotional = false) => {
  try {
    if (!transporter) throw new Error('Configura el SMTP de notificaciones@profitnessglass.es antes de enviar correo.');
    const from = promotional
      ? { name: `${promotionalSender} · Pro Fitness Glass`, address: domainMailboxes.notifications }
      : domainMailboxes.notifications;
    const result = await transporter.sendMail({ ...mailOptions, from, replyTo: supportContact });
    if (db && db.EmailDeliveryLog) {
      await db.EmailDeliveryLog.create({
        recipient_email: mailOptions.to,
        subject: mailOptions.subject,
        status: 'sent'
      }).catch(e => console.error('Error logging email delivery:', e));
    }
    return result;
  } catch (err) {
    if (db && db.EmailDeliveryLog) {
      await db.EmailDeliveryLog.create({
        recipient_email: mailOptions.to,
        subject: mailOptions.subject,
        status: 'failed',
        error_message: err.message
      }).catch(e => console.error('Error logging email failure:', e));
    }
    throw err;
  }
};

export const sendDomainMailboxTest = async () => {
  const recipients = Object.values(domainMailboxes);
  const results = await Promise.allSettled(recipients.map(email => sendMailAndLog({
    to: email,
    subject: 'Prueba de entrega de Pro Fitness Glass',
    text: `Prueba de correo solicitada desde el panel de administración para ${email}. Si has recibido este mensaje, ese buzón admite correo enviado desde la aplicación.`
  })));

  return recipients.map((email, index) => ({
    email,
    accepted: results[index].status === 'fulfilled' && results[index].value.accepted?.includes(email) === true
  }));
};

const findOptionalEmailRecipient = (email, userId) => db.User.findOne({
  where: { email, ...(userId === undefined ? {} : { id: userId }) },
  attributes: ['id', 'email', 'is_verified', 'email_activity_notifications', 'email_marketing_consent', 'email_coaching_consent']
});

export const getOptionalEmailEligibility = async (users, category) => {
  const results = new Map();
  const recipients = (Array.isArray(users) ? users : []).filter(user => {
    const id = Number(user?.id);
    const validAddress = Boolean(user?.is_verified)
      && Boolean(user?.email)
      && !/@(?:x-auth\.local|profitnessglass\.internal)$/i.test(user.email);
    if (!validAddress) results.set(id, { allowed: false, reason: 'email_unverified_or_invalid' });
    return validAddress;
  });

  if (category === 'activity') {
    for (const user of recipients) {
      const allowed = Boolean(user.email_activity_notifications);
      results.set(Number(user.id), {
        allowed,
        reason: allowed ? null : 'email_preference_disabled',
      });
    }
    return results;
  }

  const consentStatuses = await getPromotionalEmailConsentStatuses(recipients, category);
  for (const user of recipients) {
    results.set(Number(user.id), consentStatuses.get(Number(user.id)) || {
      allowed: false,
      reason: 'consent_missing_or_invalid',
    });
  }
  return results;
};

export const canSendOptionalEmail = async (user, category) => {
  const eligibility = await getOptionalEmailEligibility([user], category);
  return eligibility.get(Number(user?.id))?.allowed === true;
};

const getFrontendBaseUrl = () => (process.env.FRONTEND_URL || 'https://profitnessglass.es').replace(/\/+$/, '');

const formatSenderHeader = (promotional = false) =>
  promotional
    ? `${promotionalSender} · Pro Fitness Glass <${domainMailboxes.notifications}>`
    : domainMailboxes.notifications;

const applyOptionalEmailEnvelope = ({ subject, html, text }, purpose, unsubscribeUrl) => {
  const baseUrl = getFrontendBaseUrl();
  const promotionalNotice = purpose ? `
    <div style="max-width:600px;margin:0 auto 16px;padding:12px 16px;box-sizing:border-box;background:#f3f4f6;border-radius:8px;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#1f2937;">
      <strong>Comunicación promocional de Pro Fitness Glass</strong><br>
      Enviada por ${promotionalSender}, titular de Pro Fitness Glass.
    </div>
  ` : '';
  const footerMessage = purpose
    ? 'Recibes este correo porque autorizaste esta categoría de recordatorios. Puedes retirar tu consentimiento en cualquier momento.'
    : 'Recibes este aviso según tus preferencias de actividad en Pro Fitness Glass.';
  const footer = `
    <div style="max-width:600px;margin:24px auto 0;padding:16px 20px;border-top:1px solid #e5e7eb;text-align:center;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#6b7280;">
      <p style="margin:0 0 8px 0;">${footerMessage}</p>
      <p style="margin:0 0 8px 0;">
        <a href="${unsubscribeUrl}" style="color:#4f46e5;text-decoration:underline;font-weight:bold;">Darse de baja de estos correos</a>
      </p>
      ${purpose ? `<p style="margin:0;font-size:11px;">Contacto: <a href="mailto:${privacyContact}" style="color:#4f46e5;">${privacyContact}</a> · <a href="${baseUrl}/privacy" style="color:#4f46e5;">Política de privacidad</a></p>` : ''}
    </div>
  `;

  return {
    subject: purpose ? `[Promocional] ${subject}` : subject,
    html: `${promotionalNotice}${html || ''}${footer}`,
    text: text
      ? `${text}\n\n---\n${footerMessage}\nDarse de baja: ${unsubscribeUrl}`
      : undefined
  };
};

const sendOptionalMailAndLog = async (mailOptions, purpose, userId) => {
  const recipientEmail = Array.isArray(mailOptions.to) ? mailOptions.to[0]?.address : mailOptions.to;
  const user = recipientEmail ? await findOptionalEmailRecipient(recipientEmail, userId) : null;

  const allowed = await canSendOptionalEmail(user, purpose ?? 'activity');
  if (!allowed) return { success: true, skipped: true };

  const token = createEmailUnsubscribeToken({ userId: user.id, email: user.email, category: purpose ?? 'activity' });
  const unsubscribeUrl = new URL('/api/email-preferences/unsubscribe', publicApiOrigin);
  unsubscribeUrl.searchParams.set('token', token);
  const enveloped = applyOptionalEmailEnvelope(mailOptions, purpose, unsubscribeUrl.toString());

  return sendMailAndLog({
    ...mailOptions,
    subject: enveloped.subject,
    html: enveloped.html,
    text: enveloped.text,
    headers: {
      ...(mailOptions.headers || {}),
      'List-Unsubscribe': `<${unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
    }
  }, Boolean(purpose));
};

const buildEmailPreferenceTestContent = (label) => ({
  subject: `Prueba de baja de correo · ${label}`,
  html: `<p>Has pedido esta prueba desde el panel de administración. Usa el enlace al pie del correo para desactivar los avisos de ${escapeEmailHtml(label)} en tu cuenta.</p>`
});

export const sendEmailPreferenceTest = ({ userId, email, category, label }) => sendOptionalMailAndLog({
  to: email,
  ...buildEmailPreferenceTestContent(label)
}, category === 'activity' ? null : category, userId);

// Generar código de verificación
export const generateVerificationCode = () => {
  return crypto.randomInt(100000, 999999).toString();
};

const buildVerificationEmailContent = (code, baseUrl = getFrontendBaseUrl()) => {
  const resetUrl = `${baseUrl}/forgot-password`;
  return {
    subject: 'Código de verificación - Pro Fitness Glass',
    html: `
      <div style="font-family: Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; box-sizing: border-box;">
        <h2 style="color: #4F46E5; margin: 0 0 12px; font-size: 22px; line-height: 1.3;">¡Bienvenido a Pro Fitness Glass!</h2>
        <p style="margin: 0 0 12px; line-height: 1.55;">Tu código de verificación es:</p>
        <div style="background: #F3F4F6; padding: 18px 14px; text-align: center; margin: 20px 0; border-radius: 10px; box-sizing: border-box;">
          <h1 style="color: #1F2937; font-size: 30px; letter-spacing: 0.08em; margin: 0; word-break: break-word;">${escapeEmailHtml(code)}</h1>
        </div>
        <p>Este código expira en 10 minutos.</p>
        <p>Si no solicitaste este código, puedes ignorar este email.</p>
        
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
        
        <p style="font-size: 14px; color: #555;">
          <strong>¿No has sido tú?</strong><br>
          Si no has intentado iniciar sesión, es posible que alguien esté usando tu correo. 
          <a href="${resetUrl}" style="color: #4F46E5; text-decoration: none; font-weight: bold;">
            Haz clic aquí para restablecer tu contraseña
          </a>.
        </p>
      </div>
    `
  };
};

// Enviar código de verificación
export const sendVerificationEmail = async (email, code) => {
  const mailOptions = {
    to: email,
    ...buildVerificationEmailContent(code)
  };

  try {
    await sendMailAndLog(mailOptions);
    return { success: true, message: 'Código enviado correctamente' };
  } catch (error) {
    console.error('Error enviando email:', error);
    return { success: false, message: 'Error enviando código' };
  }
};

const buildPasswordResetEmailContent = (token, baseUrl = getFrontendBaseUrl()) => {
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return {
    subject: 'Restablecimiento de Contraseña - Pro Fitness Glass',
    html: `
      <div style="font-family: Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; box-sizing: border-box;">
        <h2 style="color: #4F46E5; font-size: 22px; line-height: 1.3;">Restablecimiento de Contraseña</h2>
        <p style="line-height: 1.55;">Has solicitado restablecer tu contraseña. Haz clic en el siguiente enlace para continuar:</p>
        <div style="text-align: center; margin: 24px 0;">
          <a 
            href="${resetUrl}" 
            style="background-color: #4F46E5; color: white; padding: 14px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; max-width: 100%; box-sizing: border-box;"
          >
            Restablecer Contraseña
          </a>
        </div>
        <p>Este enlace expirará en 1 hora.</p>
        <p>Si no solicitaste esto, puedes ignorar este email de forma segura.</p>
      </div>
    `
  };
};

// Enviar email para resetear contraseña
export const sendPasswordResetEmail = async (email, token) => {
  const mailOptions = {
    to: email,
    ...buildPasswordResetEmailContent(token)
  };

  try {
    await sendMailAndLog(mailOptions);
    return { success: true, message: 'Email de restablecimiento enviado.' };
  } catch (error) {
    console.error('Error enviando email de reseteo:', error);
    return { success: false, message: 'Error al enviar el email.' };
  }
};

const buildLoginAlertEmailContent = ({ ip, userAgent, token, dateText = new Date().toLocaleString() }, baseUrl = getFrontendBaseUrl()) => {
  const changePasswordUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return {
    subject: 'Alerta de seguridad: Nuevo inicio de sesión - Pro Fitness Glass',
    html: `
      <div style="font-family: Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; box-sizing: border-box;">
        <h2 style="color: #4F46E5; font-size: 22px; line-height: 1.3;">Nuevo inicio de sesión detectado</h2>
        <p style="line-height: 1.55;">Se ha iniciado sesión correctamente en tu cuenta con Autenticación en Dos Pasos.</p>
        
        <div style="background: #F9FAFB; padding: 14px 16px; border-left: 4px solid #4F46E5; border-radius: 8px; margin: 20px 0; overflow-wrap: anywhere; word-break: break-word; box-sizing: border-box;">
          <p style="margin: 5px 0;"><strong>Dispositivo/Navegador:</strong> ${escapeEmailHtml(userAgent)}</p>
          <p style="margin: 5px 0;"><strong>Dirección IP:</strong> ${escapeEmailHtml(ip)}</p>
          <p style="margin: 5px 0;"><strong>Fecha:</strong> ${escapeEmailHtml(dateText)}</p>
        </div>

        <p>Si has sido tú, puedes ignorar este mensaje.</p>
        
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
        
        <p style="color: #DC2626; font-weight: bold;">¿No has sido tú?</p>
        <p>Alguien podría tener acceso a tu contraseña y a tus códigos de verificación.</p>
        <p style="margin: 18px 0;">
          <a href="${changePasswordUrl}" style="background-color: #DC2626; color: white; padding: 12px 22px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; max-width: 100%; box-sizing: border-box;">
            Cambiar contraseña ahora
          </a>
        </p>
      </div>
    `
  };
};

// --- NUEVA FUNCIÓN: Alerta de inicio de sesión ---
export const sendLoginAlertEmail = async (email, { ip, userAgent, token }) => {
  const mailOptions = {
    to: email,
    ...buildLoginAlertEmailContent({ ip, userAgent, token })
  };

  try {
    await sendMailAndLog(mailOptions);
    return { success: true, message: 'Alerta de login enviada.' };
  } catch (error) {
    console.error('Error enviando alerta de login:', error);
    // No retornamos false para no bloquear el login si el email falla, solo logueamos
    return { success: false, message: 'Error al enviar alerta.' };
  }
};

const buildNewLoginAlertEmailContent = (
  { name, deviceName, ip, location, reasonText, method, dateText, alertToken },
  baseUrl = getFrontendBaseUrl()
) => {
  const actionUrl = `${baseUrl}/alerta-seguridad?token=${encodeURIComponent(alertToken)}`;
  const greeting = name ? `Hola ${escapeEmailHtml(name)},` : 'Hola,';
  const methodLabel = method === '2fa'
    ? 'Verificación en dos pasos (2FA)'
    : method === 'password'
      ? 'Correo y contraseña'
      : `Acceso externo (${method})`;

  return {
    subject: `Nuevo inicio de sesión (${reasonText || 'dispositivo nuevo'}) - Pro Fitness Glass`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; color: #111827; box-sizing: border-box;">
        <h2 style="color: #0F172A; font-size: 22px; line-height: 1.3; margin-bottom: 12px;">Hemos detectado un nuevo inicio de sesión</h2>
        <p style="line-height: 1.55; color: #374151;">${greeting}</p>
        <p style="line-height: 1.55; color: #374151;">
          Se ha iniciado sesión en tu cuenta de <strong>Pro Fitness Glass</strong> desde un <strong>${escapeEmailHtml(reasonText || 'nuevo dispositivo')}</strong>.
        </p>

        <div style="background: #F8FAFC; padding: 16px; border-left: 4px solid #F59E0B; border-radius: 10px; margin: 20px 0; overflow-wrap: anywhere; word-break: break-word; box-sizing: border-box;">
          <p style="margin: 6px 0; font-size: 14px;"><strong>Dispositivo:</strong> ${escapeEmailHtml(deviceName || 'Desconocido')}</p>
          <p style="margin: 6px 0; font-size: 14px;"><strong>Ubicación aprox.:</strong> ${escapeEmailHtml(location || 'No disponible')}</p>
          <p style="margin: 6px 0; font-size: 14px;"><strong>Dirección IP:</strong> ${escapeEmailHtml(ip || 'Desconocida')}</p>
          <p style="margin: 6px 0; font-size: 14px;"><strong>Método:</strong> ${escapeEmailHtml(methodLabel)}</p>
          <p style="margin: 6px 0; font-size: 14px;"><strong>Fecha:</strong> ${escapeEmailHtml(dateText || new Date().toLocaleString('es-ES'))}</p>
        </div>

        <p style="line-height: 1.55; color: #374151;">Si has sido tú, puedes ignorar este correo.</p>

        <hr style="border: 0; border-top: 1px solid #E5E7EB; margin: 22px 0;">

        <p style="color: #DC2626; font-weight: bold; margin-bottom: 8px;">¿No has sido tú?</p>
        <p style="line-height: 1.55; color: #374151; margin-top: 0;">
          Cierra inmediatamente esa sesión y cambia tu contraseña para proteger tu cuenta.
        </p>
        <p style="margin: 20px 0;">
          <a href="${actionUrl}" style="background-color: #DC2626; color: #FFFFFF; padding: 13px 22px; text-decoration: none; border-radius: 10px; font-weight: bold; display: inline-block; max-width: 100%; box-sizing: border-box;">
            No fui yo: revisar y cerrar sesión
          </a>
        </p>
        <p style="font-size: 12px; color: #6B7280; line-height: 1.5;">
          Este enlace caduca en 48 horas. ${automaticEmailNotice}
        </p>
      </div>
    `,
  };
};

export const sendNewLoginAlertEmail = async (email, payload) => {
  const mailOptions = {
    to: email,
    ...buildNewLoginAlertEmailContent(payload),
  };

  try {
    await sendMailAndLog(mailOptions);
    return { success: true, message: 'Alerta de nuevo inicio de sesión enviada.' };
  } catch (error) {
    console.error('Error enviando alerta de nuevo login:', error);
    return { success: false, message: 'Error al enviar alerta.' };
  }
};

const buildSensitiveActionAlertEmailContent = (
  { name, title, actionDescription, ip, deviceName, location, dateText },
  baseUrl = getFrontendBaseUrl()
) => {
  const settingsUrl = `${baseUrl}/settings`;
  const greeting = name ? `Hola ${escapeEmailHtml(name)},` : 'Hola,';

  return {
    subject: `Aviso de seguridad: ${title} - Pro Fitness Glass`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; color: #111827; box-sizing: border-box;">
        <h2 style="color: #0F172A; font-size: 22px; line-height: 1.3; margin-bottom: 12px;">${escapeEmailHtml(title)}</h2>
        <p style="line-height: 1.55; color: #374151;">${greeting}</p>
        <p style="line-height: 1.55; color: #374151;">${escapeEmailHtml(actionDescription)}</p>

        <div style="background: #F8FAFC; padding: 16px; border-left: 4px solid #3B82F6; border-radius: 10px; margin: 20px 0; overflow-wrap: anywhere; word-break: break-word; box-sizing: border-box;">
          <p style="margin: 6px 0; font-size: 14px;"><strong>Dispositivo:</strong> ${escapeEmailHtml(deviceName || 'Desconocido')}</p>
          <p style="margin: 6px 0; font-size: 14px;"><strong>Ubicación aprox.:</strong> ${escapeEmailHtml(location || 'No disponible')}</p>
          <p style="margin: 6px 0; font-size: 14px;"><strong>Dirección IP:</strong> ${escapeEmailHtml(ip || 'Desconocida')}</p>
          <p style="margin: 6px 0; font-size: 14px;"><strong>Fecha:</strong> ${escapeEmailHtml(dateText || new Date().toLocaleString('es-ES'))}</p>
        </div>

        <p style="line-height: 1.55; color: #374151;">Si has realizado este cambio tú, puedes ignorar este correo.</p>

        <hr style="border: 0; border-top: 1px solid #E5E7EB; margin: 22px 0;">

        <p style="color: #DC2626; font-weight: bold; margin-bottom: 8px;">¿No reconoces esta actividad?</p>
        <p style="line-height: 1.55; color: #374151; margin-top: 0;">
          Entra cuanto antes en tu cuenta para cambiar tu contraseña, cerrar otras sesiones y escribir a <a href="mailto:${escapeEmailHtml(supportContact)}" style="color: #2563EB;">${escapeEmailHtml(supportContact)}</a>.
        </p>
        <p style="margin: 20px 0;">
          <a href="${settingsUrl}" style="background-color: #0F172A; color: #FFFFFF; padding: 12px 22px; text-decoration: none; border-radius: 10px; font-weight: bold; display: inline-block; max-width: 100%; box-sizing: border-box;">
            Revisar seguridad de mi cuenta
          </a>
        </p>
        <p style="font-size: 12px; color: #6B7280; line-height: 1.5;">
          ${automaticEmailNotice}
        </p>
      </div>
    `,
  };
};

export const sendSensitiveActionAlertEmail = async (email, payload) => {
  const mailOptions = {
    to: email,
    ...buildSensitiveActionAlertEmailContent(payload),
  };

  try {
    await sendMailAndLog(mailOptions);
    return { success: true };
  } catch (error) {
    console.error('Error enviando alerta de acción sensible:', error);
    return { success: false };
  }
};

const buildChatReplyEmailContent = (baseUrl = getFrontendBaseUrl()) => {
  const loginUrl = `${baseUrl}/login`;
  return {
    subject: 'Tienes un nuevo mensaje en Pro Fitness Glass',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <h2 style="color: #4F46E5;">¡Tienes una nueva respuesta!</h2>
        <p>Hola,</p>
        <p>Tienes un nuevo mensaje en el chat de asesoría.</p>
        <p>Por motivos de privacidad, entra en la aplicación para leerlo y responder.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" style="background: #4F46E5; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
            Abrir Pro Fitness Glass
          </a>
        </div>
        <p style="font-size: 12px; color: #888; text-align: center;">${automaticEmailNotice}</p>
      </div>
    `
  };
};

export const sendChatReplyEmail = async email => {
  const mailOptions = {
    to: email,
    ...buildChatReplyEmailContent()
  };

  try {
    const result = await sendOptionalMailAndLog(mailOptions);
    if (!result?.skipped) console.log('Correo de respuesta de chat enviado a:', email);
  } catch (error) {
    console.error('Error al enviar correo de respuesta de chat:', error);
    throw error;
  }
};

const buildNewClientMessageEmailContent = (baseUrl = getFrontendBaseUrl()) => {
  const loginUrl = `${baseUrl}/login`;
  return {
    subject: 'Tienes un nuevo mensaje en Pro Fitness Glass',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <h2 style="color: #4F46E5;">Nuevo mensaje de asesoría</h2>
        <p>Hola,</p>
        <p>Tienes un nuevo mensaje de asesoría.</p>
        <p>Entra en el panel de administración o entrenador para leerlo y responder.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" style="background: #4F46E5; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
            Abrir Pro Fitness Glass
          </a>
        </div>
        <p style="font-size: 12px; color: #888; text-align: center;">${automaticEmailNotice}</p>
      </div>
    `
  };
};

export const sendNewClientMessageEmail = async email => {
  const mailOptions = {
    to: email,
    ...buildNewClientMessageEmailContent()
  };

  try {
    const result = await sendOptionalMailAndLog(mailOptions);
    if (!result?.skipped) console.log('Correo de nuevo mensaje de cliente enviado a:', email);
  } catch (error) {
    console.error('Error enviando correo de nuevo mensaje de cliente:', error);
  }
};

const buildCoachingLinkedEmailContent = (baseUrl = getFrontendBaseUrl()) => {
  const loginUrl = `${baseUrl}/login`;
  return {
    subject: 'Tienes una actualización en Pro Fitness Glass',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <h2 style="color: #4F46E5;">Nueva Asesoría Asignada</h2>
        <p>Hola,</p>
        <p>Se te ha asignado una asesoría en Pro Fitness Glass.</p>
        <p>A partir de ahora podrás ver tus rutinas, dietas y hablar con tu entrenador directamente en la app.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" style="background: #4F46E5; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
            Acceder a mi Asesoría
          </a>
        </div>
        <p style="font-size: 12px; color: #888; text-align: center;">${automaticEmailNotice}</p>
      </div>
    `
  };
};

export const sendCoachingLinkedEmail = async email => {
  const mailOptions = {
    to: email,
    ...buildCoachingLinkedEmailContent()
  };

  try {
    const result = await sendOptionalMailAndLog(mailOptions);
    if (!result?.skipped) console.log('Correo de asesoría vinculada enviado a:', email);
  } catch (error) {
    console.error('Error enviando correo de asesoría vinculada:', error);
  }
};

const buildBotReminderEmailContent = (userName, level, baseUrl = getFrontendBaseUrl()) => {
  const titles = {
    1: '¿Continuamos con tu cambio?',
    2: 'Aún estás a tiempo de empezar 💪',
    3: 'Último aviso antes de cerrar el chat ⏳'
  };
  const texts = {
    1: 'He visto que dejaste el chat abierto. Si tienes cualquier duda sobre la asesoría o quieres empezar, ¡estoy disponible!',
    2: 'Solo te escribo para recordarte que sigo por aquí si necesitas ayuda para dar el primer paso. ¡Anímate!',
    3: 'Si no hay actividad en 1 día, el chat se cerrará por inactividad. Puedes volver a pedir asesoría cuando quieras.'
  };
  const safeTitle = titles[level] || titles[1];
  const safeText = texts[level] || texts[1];

  return {
    subject: 'Aviso de asesoría: ' + safeTitle,
    html: `
    <div style="font-family: Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; box-sizing: border-box;">
      <h2 style="color: #6366f1; font-size: 22px; line-height: 1.3;">${safeTitle}</h2>
      <p style="line-height: 1.55;">Hola ${escapeEmailHtml(userName)},</p>
      <p style="line-height: 1.55;">${safeText}</p>
      <p style="margin-top: 24px;">
        <a href="${baseUrl}/social" style="background-color: #6366f1; color: white; padding: 12px 22px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; max-width: 100%; box-sizing: border-box;">
          Ir al chat
        </a>
      </p>
    </div>
  `
  };
};

export const sendBotReminderEmail = async (email, userName, level) => {
  const mailOptions = {
    to: email,
    ...buildBotReminderEmailContent(userName, level)
  };
  return sendOptionalMailAndLog(mailOptions, 'coaching');
};




const escapeEmailHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const BUG_REPORT_EMAIL_META = {
  in_progress: {
    subject: 'Tu reporte está en revisión - Pro Fitness Glass',
    heading: 'Tu reporte está en revisión 🔍',
    accentColor: '#D97706',
    intro: 'Te escribimos para informarte que nuestro equipo técnico ya está analizando el reporte que nos enviaste'
  },
  resolved: {
    subject: 'Tu reporte ha sido resuelto - Pro Fitness Glass',
    heading: 'Reporte Resuelto ✅',
    accentColor: '#16A34A',
    intro: 'Te escribimos para informarte que el problema que nos reportaste ha sido analizado y resuelto por nuestro equipo técnico'
  },
  dismissed: {
    subject: 'Actualización sobre tu reporte - Pro Fitness Glass',
    heading: 'Reporte revisado y cerrado',
    accentColor: '#4F46E5',
    intro: 'Te escribimos para confirmarte que nuestro equipo revisó tu reporte y dio por cerrada esta incidencia'
  }
};

const buildBugReportEmailContent = ({ userName, reportSubject, adminNote = '', status = 'resolved' }, baseUrl = getFrontendBaseUrl()) => {
  const meta = BUG_REPORT_EMAIL_META[status] || BUG_REPORT_EMAIL_META.resolved;
  const safeName = escapeEmailHtml(userName || 'Atleta');
  const safeReportSubject = escapeEmailHtml(reportSubject || 'Tu reporte');
  const cleanNote = String(adminNote || '').trim();
  const noteBlock = cleanNote
    ? `
      <div style="background: #F4F4F5; border-left: 4px solid ${meta.accentColor}; border-radius: 10px; padding: 14px 16px; margin: 18px 0;">
        <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.04em; color: #52525B;">
          Respuesta del equipo
        </p>
        <p style="margin: 0; color: #18181B; line-height: 1.55;">
          ${escapeEmailHtml(cleanNote).replace(/\r?\n/g, '<br/>')}
        </p>
      </div>
    `
    : '';

  return {
    subject: meta.subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <h2 style="color: ${meta.accentColor};">${meta.heading}</h2>
        <p>Hola ${safeName},</p>
        <p>${meta.intro} (<strong>${safeReportSubject}</strong>).</p>
        ${noteBlock}
        <p>Muchas gracias por ayudarnos a mejorar la aplicación.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${baseUrl}" style="background: #4F46E5; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
            Volver a la App
          </a>
        </div>
        <p style="font-size: 12px; color: #888; text-align: center;">${automaticEmailNotice}</p>
      </div>
    `
  };
};

export const sendBugReportResolvedEmail = async (email, userName, reportSubject, adminNote = '', status = 'resolved') => {
  const mailOptions = {
    to: email,
    ...buildBugReportEmailContent({ userName, reportSubject, adminNote, status })
  };

  try {
    await sendMailAndLog(mailOptions);
    console.log(`Correo de reporte (${status}) enviado a:`, email);
  } catch (error) {
    console.error('Error enviando correo de reporte:', error);
  }
};


const wrapBrandEmailCard = ({
  accentColor,
  badgeBg,
  badgeBorder,
  badgeColor,
  badgeText,
  align = 'left',
  bodyHtml,
  cardFooterText = ''
}) => `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; box-sizing: border-box; background-color: #ffffff; color: #0f172a; border-radius: 20px; overflow: hidden; border: 1px solid #cbd5e1; border-top: 6px solid ${accentColor};">
    <div style="padding: 26px 20px; text-align: ${align}; background-color: #ffffff; color: #0f172a; box-sizing: border-box;">
      <div style="display: inline-block; max-width: 100%; box-sizing: border-box; padding: 6px 12px; border-radius: 999px; background-color: ${badgeBg}; border: 1px solid ${badgeBorder}; color: ${badgeColor}; font-size: 11px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 16px; line-height: 1.35; overflow-wrap: break-word;">
        ${badgeText}
      </div>
      ${bodyHtml}
    </div>
    ${cardFooterText ? `
      <div style="padding: 14px 20px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #475569; line-height: 1.5; box-sizing: border-box;">
        ${cardFooterText}
      </div>
    ` : ''}
  </div>
`;

const buildRetentionRescueEmailContent = ({
  userName,
  title = 'Tu progreso te espera',
  message = '',
  contextLabel = 'TU PROGRESO',
  ctaUrl = '/routines',
  ctaText = 'Ir a mi entrenamiento'
}, baseUrl = getFrontendBaseUrl()) => {
  const targetUrl = ctaUrl.startsWith('http') ? ctaUrl : `${baseUrl}${ctaUrl}`;
  const safeName = escapeEmailHtml(userName || 'Atleta');
  const safeTitle = escapeEmailHtml(title || 'Tu progreso te espera');
  const safeMessage = escapeEmailHtml(message || '');
  const safeContext = escapeEmailHtml(contextLabel || 'TU PROGRESO');
  const safeCtaText = escapeEmailHtml(ctaText);

  const html = wrapBrandEmailCard({
    accentColor: '#16a34a',
    badgeBg: '#dcfce7',
    badgeBorder: '#86efac',
    badgeColor: '#166534',
    badgeText: `PRO FITNESS GLASS · ${safeContext}`,
    bodyHtml: `
      <h2 style="color: #0f172a; font-size: 22px; font-weight: 800; margin: 0 0 14px; line-height: 1.3;">
        ${safeTitle}
      </h2>
      <p style="color: #334155; font-size: 15px; line-height: 1.6; margin: 0 0 14px;">
        Hola <strong style="color: #0f172a;">${safeName}</strong>,
      </p>
      <div style="color: #0f172a; font-size: 16px; line-height: 1.6; margin: 0 0 26px; background-color: #f8fafc; padding: 18px 20px; border-radius: 14px; border: 1px solid #e2e8f0; border-left: 4px solid #16a34a;">
        ${safeMessage}
      </div>
      <div style="text-align: center; margin: 24px 0 8px;">
        <a href="${targetUrl}" style="background-color: #16a34a; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 999px; font-weight: 800; font-size: 15px; display: inline-block;">
          ${safeCtaText}
        </a>
      </div>
    `,
    cardFooterText: 'Este recordatorio personalizado se envía para ayudarte a mantener la constancia en Pro Fitness Glass.'
  });

  return {
    subject: `${title} - Pro Fitness Glass`,
    html
  };
};

export const sendRetentionRescueEmail = async ({ userId, email, userName, loadPayload }) => {
  const recipient = await findOptionalEmailRecipient(email, userId);
  const eligibility = await getOptionalEmailEligibility([recipient], 'training');
  const emailStatus = eligibility.get(Number(recipient?.id));
  if (!emailStatus?.allowed) {
    return { success: true, skipped: true, skipReason: emailStatus?.reason || 'consent_missing_or_invalid' };
  }

  const payload = await loadPayload(recipient.id);
  const mailOptions = {
    to: email,
    ...buildRetentionRescueEmailContent({ ...payload, userName })
  };

  // La autorización puede cambiar mientras se consulta la actividad.
  return sendOptionalMailAndLog(mailOptions, 'training', recipient.id);
};

const buildWeeklyRecapEmailContent = ({ userName, stats = {} }, baseUrl = getFrontendBaseUrl()) => {
  const safeName = escapeEmailHtml(userName || 'Atleta');
  const workouts = Number(stats.workoutsCount) || 0;
  const nutritionDays = Number(stats.nutritionDaysCount) || 0;
  const prsCount = Number(stats.prsCount) || 0;
  const totalMinutes = Math.round((Number(stats.totalDurationSeconds) || 0) / 60);
  const targetDays = Number(stats.weeklyTargetDays) || 3;

  const headline = workouts > 0
    ? `Esta semana sumaste ${workouts} ${workouts === 1 ? 'entrenamiento' : 'entrenamientos'}`
    : 'Nueva semana para retomar tu progreso';

  const ctaText = workouts > 0 ? 'Planificar mi próxima semana' : 'Empezar hoy en 1 clic';
  const ctaUrl = workouts > 0 ? `${baseUrl}/progress` : `${baseUrl}/routines`;

  // Layout híbrido fluido + media query: 2x2 en PC (>= 520px) y 1 columna a ancho completo en móvil
  const statCard = (label, valueHtml) => `
    <div class="pfg-stat-col" style="display: inline-block; width: 100%; max-width: 268px; vertical-align: top; box-sizing: border-box; padding: 5px; text-align: left;">
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 14px 16px; border-radius: 14px; box-sizing: border-box; width: 100%;">
        <div style="font-size: 11px; color: #475569; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; line-height: 1.35; overflow-wrap: break-word;">${label}</div>
        <div style="font-size: 22px; color: #0f172a; font-weight: 900; margin-top: 6px; line-height: 1.25; overflow-wrap: break-word;">${valueHtml}</div>
      </div>
    </div>
  `;

  const html = wrapBrandEmailCard({
    accentColor: '#16a34a',
    badgeBg: '#dcfce7',
    badgeBorder: '#86efac',
    badgeColor: '#166534',
    badgeText: 'PRO FITNESS GLASS · RESUMEN SEMANAL',
    bodyHtml: `
      <style>@media only screen and (max-width: 520px){.pfg-stat-col{max-width:100%!important;display:block!important;}}</style>
      <h2 style="color: #0f172a; font-size: 21px; font-weight: 800; margin: 0 0 12px; line-height: 1.3; overflow-wrap: break-word;">
        ${headline}
      </h2>
      <p style="color: #334155; font-size: 15px; line-height: 1.6; margin: 0 0 18px;">
        Hola <strong style="color: #0f172a;">${safeName}</strong>, aquí tienes tu resumen de los últimos 7 días:
      </p>
      <div style="margin: 0 -5px 18px; font-size: 0; text-align: center;">
        ${statCard('Entrenamientos', `${workouts} <span style="font-size: 12px; color: #64748b; font-weight: 600; white-space: nowrap;">/ ${targetDays} meta</span>`)}
        ${statCard('Tiempo activo', `${totalMinutes} min`)}
        ${statCard('Días con nutrición', `${nutritionDays} días`)}
        ${statCard('Nuevos Récords (PR)', `<span style="color: #15803d;">${prsCount}</span>`)}
      </div>
      <div style="text-align: center; margin: 18px 0 6px;">
        <a href="${ctaUrl}" style="background-color: #16a34a; color: #ffffff; padding: 14px 24px; text-decoration: none; border-radius: 999px; font-weight: 800; font-size: 15px; display: inline-block; max-width: 100%; box-sizing: border-box;">
          ${ctaText}
        </a>
      </div>
    `
  });

  return {
    subject: 'Tu resumen semanal en Pro Fitness Glass',
    html
  };
};

export const sendWeeklyRecapEmail = async ({ userId, email, userName, stats = {} }) => {
  const recipient = await findOptionalEmailRecipient(email, userId);
  const eligibility = await getOptionalEmailEligibility([recipient], 'training');
  const emailStatus = eligibility.get(Number(recipient?.id));
  if (!emailStatus?.allowed) {
    return { success: true, skipped: true, skipReason: emailStatus?.reason || 'consent_missing_or_invalid' };
  }

  return sendOptionalMailAndLog({
    to: email,
    ...buildWeeklyRecapEmailContent({ userName, stats })
  }, 'training', recipient.id);
};

const buildChristmasPromoEmailContent = ({ userName }, baseUrl = getFrontendBaseUrl()) => {
  const claimUrl = `${baseUrl}/appearance`;
  const safeName = escapeEmailHtml(userName || 'Atleta');

  const html = wrapBrandEmailCard({
    accentColor: '#e11d48',
    badgeBg: '#ffe4e6',
    badgeBorder: '#fda4af',
    badgeColor: '#be123c',
    badgeText: '❄️ EDICIÓN NAVIDAD 2026 · TEMA GRATIS',
    align: 'center',
    bodyHtml: `
      <h2 style="color: #0f172a; font-size: 22px; font-weight: 900; margin: 0 0 14px; line-height: 1.28; overflow-wrap: break-word;">
        Desbloquea el tema Edición Navidad gratis para siempre 🎄
      </h2>
      <p style="color: #334155; font-size: 15px; line-height: 1.65; margin: 0 0 22px;">
        Hola <strong style="color: #0f172a;">${safeName}</strong>, ya tienes disponible el tema
        <strong style="color: #0369a1;">Azul noche invernal y cristal helado</strong>
        con nieve sutil y acento rojo navideño.
      </p>
      <div style="background-color: #f0f9ff; border: 1px solid #bae6fd; border-left: 4px solid #0284c7; border-radius: 16px; padding: 18px 20px; margin: 0 0 26px; text-align: left;">
        <p style="margin: 0 0 8px; color: #0f172a; font-size: 14.5px; line-height: 1.55;">
          ✨ <strong>Gratis para siempre</strong> si lo reclamas antes del <strong>6 de enero</strong> (o invitando a 1 amigo).
        </p>
        <p style="margin: 0; color: #334155; font-size: 14px; line-height: 1.55;">
          Una vez lo desbloquees en <strong>Apariencia</strong>, se quedará guardado en tu cuenta para usarlo cuando quieras.
        </p>
      </div>
      <div style="text-align: center; margin: 10px 0 6px;">
        <a href="${claimUrl}" style="background-color: #be123c; color: #ffffff; padding: 14px 26px; text-decoration: none; border-radius: 999px; font-weight: 800; font-size: 15px; display: inline-block; max-width: 100%; box-sizing: border-box;">
          Reclamar tema gratis
        </a>
      </div>
    `
  });

  return {
    subject: '🎄 Reclama gratis para siempre el tema Edición Navidad 2026',
    html
  };
};

/**
 * Envía la promoción del tema Edición Navidad 2026 estrictamente a usuarios con consentimiento opcional verificado.
 */
export const sendChristmasThemePromoEmail = async ({ userId, email, userName }) => {
  const recipient = await findOptionalEmailRecipient(email, userId);
  const eligibility = await getOptionalEmailEligibility([recipient], 'training');
  const emailStatus = eligibility.get(Number(recipient?.id));
  if (!emailStatus?.allowed) {
    return { success: true, skipped: true, skipReason: emailStatus?.reason || 'consent_missing_or_invalid' };
  }

  return sendOptionalMailAndLog({
    to: recipient.email,
    ...buildChristmasPromoEmailContent({ userName })
  }, 'training', recipient.id);
};

const buildTrainerTrainingDayEmailContent = ({ userName, trainerName, dayLabel, routineNames = [] }, baseUrl = getFrontendBaseUrl()) => {
  const routinesUrl = `${baseUrl}/routines`;
  const safeName = escapeEmailHtml(userName || 'Atleta');
  const safeTrainer = escapeEmailHtml(trainerName || 'tu entrenador');
  const safeDay = escapeEmailHtml(dayLabel);
  const routinesListHtml = routineNames.length
    ? `<p style="margin: 12px 0 0; color: #374151; font-size: 14px;"><strong>Rutinas asignadas:</strong> ${routineNames.map(escapeEmailHtml).join(', ')}</p>`
    : '';

  const html = `
    <div style="font-family: Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; color: #1f2937; box-sizing: border-box;">
      <h2 style="color: #4F46E5; margin-bottom: 8px; font-size: 22px; line-height: 1.3;">Hoy toca entrenar (${safeDay})</h2>
      <p>Hola <strong>${safeName}</strong>,</p>
      <p>Según el plan semanal configurado por <strong>${safeTrainer}</strong>, hoy <strong>${safeDay}</strong> es día de entrenamiento.</p>
      ${routinesListHtml}
      <div style="text-align: center; margin: 28px 0;">
        <a href="${routinesUrl}" style="background: #4F46E5; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 10px; font-weight: bold; display: inline-block; max-width: 100%; box-sizing: border-box;">
          Ver mis rutinas
        </a>
      </div>
    </div>
  `;

  return {
    subject: `Hoy toca entrenar (${dayLabel}) · Plan de ${trainerName || 'tu entrenador'}`,
    html,
    text: `Hola ${userName || 'Atleta'}, hoy ${dayLabel} tienes entrenamiento programado con ${trainerName || 'tu entrenador'}.${routineNames.length ? ` Rutinas: ${routineNames.join(', ')}.` : ''} Entra en ${routinesUrl}`
  };
};

export const sendTrainerTrainingDayEmail = async ({ userId, email, userName, trainerName, dayLabel, routineNames = [] }) => {
  if (!email || email.endsWith('@profitnessglass.internal')) return { success: true, skipped: true };

  try {
    const res = await sendOptionalMailAndLog({
      to: email,
      ...buildTrainerTrainingDayEmailContent({ userName, trainerName, dayLabel, routineNames })
    }, null, userId);
    return res;
  } catch (error) {
    console.error('Error enviando correo de día de entreno:', error.message);
    return { success: false, error: error.message };
  }
};

/**
 * Devuelve la lista exacta de todas las plantillas de correo reales del servidor
 * para su vista previa en el panel de administración.
 */
export const getEmailTemplatePreviews = ({ userName = 'Atleta Pro', email = domainMailboxes.notifications } = {}) => {
  const baseUrl = getFrontendBaseUrl();
  const sampleUnsubscribeUrl = `${publicApiOrigin.replace(/\/+$/, '')}/api/email-preferences/unsubscribe?token=vista-previa`;
  const wrapOptional = (content, purpose) => applyOptionalEmailEnvelope(content, purpose, sampleUnsubscribeUrl);
  const displayName = userName || 'Atleta Pro';

  const makeEntry = ({
    id,
    name,
    category,
    categoryLabel,
    description,
    requiresConsent = null,
    promotional = false,
    content
  }) => ({
    id,
    name,
    category,
    categoryLabel,
    description,
    requiresConsent,
    promotional,
    from: formatSenderHeader(promotional),
    replyTo: supportContact,
    recipientSample: email,
    subject: content.subject,
    html: content.html || null,
    text: content.text || null
  });

  const prefTestTraining = wrapOptional(buildEmailPreferenceTestContent('Entrenamiento'), 'training');
  const mailboxSubject = 'Prueba de entrega de Pro Fitness Glass';
  const mailboxText = `Prueba de correo solicitada desde el panel de administración para ${domainMailboxes.notifications}. Si has recibido este mensaje, ese buzón admite correo enviado desde la aplicación.`;

  return [
    makeEntry({
      id: 'verification',
      name: 'Código de verificación',
      category: 'security',
      categoryLabel: 'Cuenta y Seguridad',
      description: 'Se envía al registrarse o iniciar sesión con verificación por código de 6 dígitos.',
      content: buildVerificationEmailContent('482915', baseUrl)
    }),
    makeEntry({
      id: 'password_reset',
      name: 'Restablecer contraseña',
      category: 'security',
      categoryLabel: 'Cuenta y Seguridad',
      description: 'Enlace seguro de un solo uso válido durante 1 hora para recuperar la cuenta.',
      content: buildPasswordResetEmailContent('preview-reset-token', baseUrl)
    }),
    makeEntry({
      id: 'login_alert',
      name: 'Alerta de inicio de sesión (2FA)',
      category: 'security',
      categoryLabel: 'Cuenta y Seguridad',
      description: 'Aviso de seguridad cuando un usuario con 2FA inicia sesión desde un dispositivo.',
      content: buildLoginAlertEmailContent({
        ip: '83.42.118.24',
        userAgent: 'Safari 18 · iPhone (iOS 26)',
        token: 'preview-alert-token',
        dateText: '14/12/2026, 12:30:00'
      }, baseUrl)
    }),
    makeEntry({
      id: 'bug_report_resolved',
      name: 'Reporte resuelto (con nota)',
      category: 'security',
      categoryLabel: 'Cuenta y Seguridad',
      description: 'Notifica al usuario que su incidencia se ha resuelto e incluye la respuesta del equipo.',
      content: buildBugReportEmailContent({
        userName: displayName,
        reportSubject: 'Sincronización de rutina en modo offline',
        adminNote: 'Ya lo hemos corregido en la v7.20.23. Si vuelves a verlo, indícanos el modelo de móvil.',
        status: 'resolved'
      }, baseUrl)
    }),
    makeEntry({
      id: 'bug_report_in_progress',
      name: 'Reporte en revisión',
      category: 'security',
      categoryLabel: 'Cuenta y Seguridad',
      description: 'Aviso cuando el administrador cambia un reporte a estado "En revisión".',
      content: buildBugReportEmailContent({
        userName: displayName,
        reportSubject: 'Gráfica semanal de volumen muscular',
        adminNote: 'Estamos revisando los registros de tu cuenta para reproducirlo.',
        status: 'in_progress'
      }, baseUrl)
    }),
    makeEntry({
      id: 'bug_report_dismissed',
      name: 'Reporte cerrado / descartado',
      category: 'security',
      categoryLabel: 'Cuenta y Seguridad',
      description: 'Confirmación de cierre de incidencia tras su revisión por el equipo técnico.',
      content: buildBugReportEmailContent({
        userName: displayName,
        reportSubject: 'Consulta sobre exportación CSV',
        adminNote: 'El formato CSV ya incluye todas las columnas solicitadas desde la pestaña de datos.',
        status: 'dismissed'
      }, baseUrl)
    }),
    makeEntry({
      id: 'chat_reply',
      name: 'Respuesta en chat de asesoría',
      category: 'coaching',
      categoryLabel: 'Asesoría y Coach',
      description: 'Avisa al cliente de un nuevo mensaje del entrenador sin exponer el contenido privado.',
      requiresConsent: 'activity',
      content: wrapOptional(buildChatReplyEmailContent(baseUrl), null)
    }),
    makeEntry({
      id: 'new_client_message',
      name: 'Nuevo mensaje de cliente',
      category: 'coaching',
      categoryLabel: 'Asesoría y Coach',
      description: 'Notifica al entrenador o admin cuando un cliente escribe en el chat de asesoría.',
      requiresConsent: 'activity',
      content: wrapOptional(buildNewClientMessageEmailContent(baseUrl), null)
    }),
    makeEntry({
      id: 'coaching_linked',
      name: 'Nueva asesoría asignada',
      category: 'coaching',
      categoryLabel: 'Asesoría y Coach',
      description: 'Da la bienvenida al cliente cuando se vincula con un entrenador en la app.',
      requiresConsent: 'activity',
      content: wrapOptional(buildCoachingLinkedEmailContent(baseUrl), null)
    }),
    makeEntry({
      id: 'trainer_training_day',
      name: 'Día de entrenamiento (Plan Coach)',
      category: 'coaching',
      categoryLabel: 'Asesoría y Coach',
      description: 'Recordatorio automático en los días asignados por el entrenador junto con sus rutinas.',
      requiresConsent: 'activity',
      content: wrapOptional(buildTrainerTrainingDayEmailContent({
        userName: displayName,
        trainerName: 'Carlos Coach',
        dayLabel: 'Lunes',
        routineNames: ['Torso Fuerza A', 'Core 10 min']
      }, baseUrl), null)
    }),
    makeEntry({
      id: 'bot_reminder_1',
      name: 'Bot Asesoría · Recordatorio 1',
      category: 'coaching',
      categoryLabel: 'Asesoría y Coach',
      description: 'Primer seguimiento automático del bot tras dejar el chat de asesoría abierto.',
      requiresConsent: 'coaching',
      promotional: true,
      content: wrapOptional(buildBotReminderEmailContent(displayName, 1, baseUrl), 'coaching')
    }),
    makeEntry({
      id: 'bot_reminder_2',
      name: 'Bot Asesoría · Recordatorio 2',
      category: 'coaching',
      categoryLabel: 'Asesoría y Coach',
      description: 'Segundo seguimiento promocional para retomar la solicitud de asesoría.',
      requiresConsent: 'coaching',
      promotional: true,
      content: wrapOptional(buildBotReminderEmailContent(displayName, 2, baseUrl), 'coaching')
    }),
    makeEntry({
      id: 'bot_reminder_3',
      name: 'Bot Asesoría · Último aviso',
      category: 'coaching',
      categoryLabel: 'Asesoría y Coach',
      description: 'Último aviso previo al cierre automático del chat por inactividad.',
      requiresConsent: 'coaching',
      promotional: true,
      content: wrapOptional(buildBotReminderEmailContent(displayName, 3, baseUrl), 'coaching')
    }),
    makeEntry({
      id: 'retention_rescue',
      name: 'Rescate por inactividad (+72h)',
      category: 'retention',
      categoryLabel: 'Retención y Promos',
      description: 'Tarjeta personalizada enviada a usuarios con +72h sin entrenar y consentimiento activo.',
      requiresConsent: 'training',
      promotional: true,
      content: wrapOptional(buildRetentionRescueEmailContent({
        userName: displayName,
        title: 'Tu rutina Push-Pull te está esperando',
        message: 'Llevas 4 días sin registrar sesión. Una sesión de 30 minutos hoy mantiene tus marcas y tu racha viva.',
        contextLabel: 'RACHA DE ENTRENO',
        ctaUrl: '/routines',
        ctaText: 'Ir a mi entrenamiento'
      }, baseUrl), 'training')
    }),
    makeEntry({
      id: 'weekly_recap',
      name: 'Resumen semanal',
      category: 'retention',
      categoryLabel: 'Retención y Promos',
      description: 'Resumen de entrenamientos, tiempo activo, días de nutrición y nuevos PR de la semana.',
      requiresConsent: 'training',
      promotional: true,
      content: wrapOptional(buildWeeklyRecapEmailContent({
        userName: displayName,
        stats: {
          workoutsCount: 4,
          nutritionDaysCount: 6,
          prsCount: 3,
          totalDurationSeconds: 14700,
          weeklyTargetDays: 4
        }
      }, baseUrl), 'training')
    }),
    makeEntry({
      id: 'christmas_promo',
      name: 'Promo Edición Navidad 2026',
      category: 'retention',
      categoryLabel: 'Retención y Promos',
      description: 'Campaña promocional del tema Edición Navidad 2026 para usuarios con consentimiento verificado.',
      requiresConsent: 'training',
      promotional: true,
      content: wrapOptional(buildChristmasPromoEmailContent({ userName: displayName }, baseUrl), 'training')
    }),
    makeEntry({
      id: 'preference_test',
      name: 'Prueba de enlace de baja',
      category: 'tests',
      categoryLabel: 'Pruebas Admin',
      description: 'Correo enviado desde Pruebas de Notificaciones para verificar el enlace One-Click de baja.',
      requiresConsent: 'training',
      promotional: true,
      content: prefTestTraining
    }),
    makeEntry({
      id: 'mailbox_test',
      name: 'Prueba SMTP de buzones',
      category: 'tests',
      categoryLabel: 'Pruebas Admin',
      description: 'Mensaje de texto plano enviado a los tres buzones del dominio en la prueba SMTP.',
      content: {
        subject: mailboxSubject,
        html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1f2937; white-space: pre-wrap; line-height: 1.6;">${escapeEmailHtml(mailboxText)}</div>`,
        text: mailboxText
      }
    })
  ];
};

export const sendPartnerInquiryEmail = async ({
  partnerType,
  name,
  email,
  organization,
  socialOrWeb,
  interest,
  message,
}) => {
  const typeLabel = partnerType === 'nutrition'
    ? 'Tienda / Nutricionista'
    : partnerType === 'apparel'
    ? 'Tienda de Ropa / Equipamiento'
    : 'Entrenador Personal / Gym';
  const safeName = cleanHeaderText(name, 120);
  const safeEmail = cleanHeaderText(email, 180);
  const safeOrg = cleanHeaderText(organization, 140);
  const safeSocial = cleanHeaderText(socialOrWeb, 200);
  const safeInterest = cleanHeaderText(interest, 120);
  const safeMessage = cleanMultiline(message, 2000);
  const subject = cleanHeaderText(`[Colaboración · ${typeLabel}] ${safeOrg || safeName}`, 180);
  const safe = (v) => escapeEmailHtml(String(v || '—'));

  const text = [
    `Nueva solicitud de colaboración (${typeLabel})`,
    `Nombre: ${safeName}`,
    `Email: ${safeEmail}`,
    `Organización / Marca: ${safeOrg || '—'}`,
    `Web / Instagram: ${safeSocial || '—'}`,
    `Interés / Modalidad: ${safeInterest || '—'}`,
    '',
    'Mensaje:',
    safeMessage,
  ].join('\n');

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; background: #0b1020; color: #f8fafc; border-radius: 20px; padding: 24px; border: 1px solid #1e293b; box-sizing: border-box;">
    <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #34d399; margin-bottom: 8px;">
      Pro Fitness Glass · Nueva Solicitud
    </div>
    <h2 style="margin: 0 0 18px 0; font-size: 22px; color: #ffffff;">${safe(typeLabel)}</h2>
    <table style="width: 100%; border-collapse: collapse; font-size: 14px; color: #e2e8f0; overflow-wrap: anywhere; word-break: break-word;">
      <tr><td style="padding: 8px 0; color: #94a3b8; width: 140px;">Nombre</td><td style="padding: 8px 0; font-weight: 700;">${safe(safeName)}</td></tr>
      <tr><td style="padding: 8px 0; color: #94a3b8;">Email</td><td style="padding: 8px 0;"><a href="mailto:${safe(safeEmail)}" style="color: #38bdf8; text-decoration: none;">${safe(safeEmail)}</a></td></tr>
      <tr><td style="padding: 8px 0; color: #94a3b8;">Marca / Gym</td><td style="padding: 8px 0;">${safe(safeOrg)}</td></tr>
      <tr><td style="padding: 8px 0; color: #94a3b8;">Web / Instagram</td><td style="padding: 8px 0;">${safe(safeSocial)}</td></tr>
      <tr><td style="padding: 8px 0; color: #94a3b8;">Modalidad</td><td style="padding: 8px 0; color: #a7f3d0; font-weight: 700;">${safe(safeInterest)}</td></tr>
    </table>
    <div style="margin-top: 18px; padding: 16px; border-radius: 14px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; line-height: 1.6; font-size: 14px; color: #f1f5f9;">${safe(safeMessage)}</div>
    <p style="margin-top: 16px; font-size: 12px; color: #64748b;">Responde directamente a este correo para contestar a ${safe(safeName)} (${safe(safeEmail)}).</p>
  </div>`;

  if (!transporter) {
    throw new Error('SMTP no configurado.');
  }

  const result = await transporter.sendMail({
    from: { name: 'Pro Fitness Glass · Colaboraciones', address: domainMailboxes.notifications },
    to: supportContact,
    replyTo: safeEmail,
    subject,
    text,
    html,
  });

  if (db && db.EmailDeliveryLog) {
    await db.EmailDeliveryLog.create({
      recipient_email: supportContact,
      subject,
      status: 'sent',
    }).catch(() => {});
  }
  return result;
};
