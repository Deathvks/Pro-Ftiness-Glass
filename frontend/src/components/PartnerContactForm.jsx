/* frontend/src/components/PartnerContactForm.jsx */
import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from 'glisse';
import { FaCheck, FaCircleCheck, FaPaperPlane, FaTriangleExclamation } from 'react-icons/fa6';
import apiClient from '../services/apiClient';
import TurnstileWidget, { isTurnstileEnabled } from './TurnstileWidget';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BLOCKED_DOMAINS = new Set(['example.com', 'example.org', 'example.net', 'test.com']);
const UNSAFE_SCHEME_RE = /^(javascript|data|vbscript|file):/i;

const isSafeSocialOrWeb = (value) => {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (UNSAFE_SCHEME_RE.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return !trimmed.includes('://');
};

const validateForm = (form) => {
  const errs = {};
  const cleanName = form.name.trim();
  const cleanEmail = form.email.trim().toLowerCase();
  const cleanMsg = form.message.trim();

  if (cleanName.length < 2) {
    errs.name = 'Introduce tu nombre (mínimo 2 caracteres).';
  }
  if (!cleanEmail) {
    errs.email = 'Introduce tu correo electrónico.';
  } else if (!EMAIL_RE.test(cleanEmail)) {
    errs.email = 'El formato del correo no es válido (ej. nombre@tuproyecto.es).';
  } else {
    const domain = cleanEmail.split('@')[1] || '';
    if (BLOCKED_DOMAINS.has(domain) || domain.endsWith('.invalid')) {
      errs.email = 'Usa un correo electrónico real.';
    }
  }
  if (form.organization.trim().length > 140) {
    errs.organization = 'Máximo 140 caracteres.';
  }
  if (form.socialOrWeb.trim().length > 200) {
    errs.socialOrWeb = 'Máximo 200 caracteres.';
  } else if (!isSafeSocialOrWeb(form.socialOrWeb)) {
    errs.socialOrWeb = 'Introduce una web válida (https://...) o un usuario como @tumarca.';
  }
  if (cleanMsg.length < 10) {
    errs.message = 'Cuéntanos un poco más tu propuesta (mínimo 10 caracteres).';
  } else if (cleanMsg.length > 2000) {
    errs.message = 'El mensaje no puede superar los 2000 caracteres.';
  }
  if (!form.consent) {
    errs.consent = 'Debes aceptar la Política de Privacidad para enviar la solicitud.';
  }
  return errs;
};

export default function PartnerContactForm({
  partnerType = 'trainer',
  title = 'Hablemos de colaborar',
  subtitle = 'Cuéntanos tu proyecto y te responderemos personalmente.',
  organizationLabel = 'Gimnasio / Marca',
  organizationPlaceholder = 'Ej: Centro Atlas Fitness',
  interests = [],
  messagePlaceholder = 'Cuéntanos qué necesitas, cuántos clientes manejas o qué idea de colaboración tienes...',
}) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    organization: '',
    socialOrWeb: '',
    interest: interests[0] || '',
    message: '',
    website: '', // honeypot invisible
    consent: false,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [success, setSuccess] = useState(null);
  const turnstileEnabled = isTurnstileEnabled();
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const startedAtRef = useRef(Date.now());

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (serverError) setServerError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setServerError(null);

    const errs = validateForm(form);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    if (turnstileEnabled && !turnstileToken) {
      setServerError('Completa la verificación de seguridad para enviar tu solicitud.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await apiClient('/public/partner-inquiry', {
        method: 'POST',
        body: {
          partnerType,
          name: form.name.trim(),
          email: form.email.trim(),
          organization: form.organization.trim(),
          socialOrWeb: form.socialOrWeb.trim(),
          interest: form.interest,
          message: form.message.trim(),
          website: form.website,
          formStartedAt: startedAtRef.current,
          consent: form.consent,
          ...(turnstileToken ? { 'cf-turnstile-response': turnstileToken } : {}),
        },
      });
      setSuccess(
        res?.message ||
          '¡Solicitud enviada! Revisaremos tu mensaje y nos pondremos en contacto contigo muy pronto.'
      );
      setForm({
        name: '',
        email: '',
        organization: '',
        socialOrWeb: '',
        interest: interests[0] || '',
        message: '',
        website: '',
        consent: false,
      });
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
      startedAtRef.current = Date.now();
    } catch (err) {
      setServerError(
        err?.response?.data?.error ||
          err?.message ||
          'No se pudo enviar tu mensaje ahora mismo. Inténtalo más tarde.'
      );
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = (hasErr) =>
    `w-full px-4 py-3 rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 transition-all ${
      hasErr
        ? 'border-red-500/70 focus:ring-red-500/40'
        : 'border-glass-border focus:ring-accent/50'
    }`;

  return (
    <section
      id="contacto"
      className="rounded-[30px] p-6 sm:p-8 bg-bg-secondary border border-glass-border shadow-xl"
    >
      <div className="mb-6">
        <h2 className="pfg-serif text-3xl sm:text-4xl text-text-primary">
          {title}
        </h2>
        <p className="text-sm text-text-secondary mt-2 leading-relaxed">{subtitle}</p>
      </div>

      {success ? (
        <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-center space-y-3">
          <FaCircleCheck size={34} className="mx-auto text-emerald-500" />
          <p className="text-base font-black text-text-primary">¡Mensaje recibido!</p>
          <p className="text-sm text-text-secondary max-w-md mx-auto leading-relaxed">
            {success}
          </p>
          <Button
            type="button"
            variant="glass"
            size="sm"
            data-glisse-refraction="off"
            onClick={() => setSuccess(null)}
            className="!rounded-full !px-4 !py-2 !text-xs !font-bold !text-text-primary mt-1"
          >
            Enviar otra consulta
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Honeypot invisible anti-bots */}
          <div className="hidden" aria-hidden="true">
            <label>
              No rellenar
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(e) => update('website', e.target.value)}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor={`partner-name-${partnerType}`} className="text-xs font-extrabold text-text-secondary block">
                Nombre *
              </label>
              <input
                id={`partner-name-${partnerType}`}
                type="text"
                autoComplete="name"
                maxLength={120}
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="Tu nombre y apellidos"
                aria-invalid={Boolean(fieldErrors.name)}
                className={inputCls(fieldErrors.name)}
              />
              {fieldErrors.name && (
                <p className="text-xs font-semibold text-red-500 pl-1">{fieldErrors.name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`partner-email-${partnerType}`} className="text-xs font-extrabold text-text-secondary block">
                Correo electrónico *
              </label>
              <input
                id={`partner-email-${partnerType}`}
                type="email"
                autoComplete="email"
                inputMode="email"
                maxLength={180}
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="nombre@tuproyecto.es"
                aria-invalid={Boolean(fieldErrors.email)}
                className={inputCls(fieldErrors.email)}
              />
              {fieldErrors.email && (
                <p className="text-xs font-semibold text-red-500 pl-1">{fieldErrors.email}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`partner-org-${partnerType}`} className="text-xs font-extrabold text-text-secondary block">
                {organizationLabel}
              </label>
              <input
                id={`partner-org-${partnerType}`}
                type="text"
                autoComplete="organization"
                maxLength={140}
                value={form.organization}
                onChange={(e) => update('organization', e.target.value)}
                placeholder={organizationPlaceholder}
                aria-invalid={Boolean(fieldErrors.organization)}
                className={inputCls(fieldErrors.organization)}
              />
              {fieldErrors.organization && (
                <p className="text-xs font-semibold text-red-500 pl-1">{fieldErrors.organization}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`partner-social-${partnerType}`} className="text-xs font-extrabold text-text-secondary block">
                Web o Instagram
              </label>
              <input
                id={`partner-social-${partnerType}`}
                type="text"
                autoComplete="url"
                maxLength={200}
                value={form.socialOrWeb}
                onChange={(e) => update('socialOrWeb', e.target.value)}
                placeholder="@tuusuario o https://..."
                aria-invalid={Boolean(fieldErrors.socialOrWeb)}
                className={inputCls(fieldErrors.socialOrWeb)}
              />
              {fieldErrors.socialOrWeb && (
                <p className="text-xs font-semibold text-red-500 pl-1">{fieldErrors.socialOrWeb}</p>
              )}
            </div>
          </div>

          {interests.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-extrabold text-text-secondary block">
                ¿Qué tipo de colaboración buscas?
              </span>
              <div className="flex flex-wrap gap-2">
                {interests.map((item) => {
                  const active = form.interest === item;
                  return (
                    <Button
                      key={item}
                      type="button"
                      variant={active ? 'filled' : 'glass'}
                      tint={active ? 'var(--color-accent)' : undefined}
                      size="sm"
                      data-glisse-refraction="off"
                      onClick={() => update('interest', item)}
                      className={`!rounded-full !px-3.5 !py-1.5 !text-xs !min-h-0 !h-auto ${
                        active
                          ? '!font-extrabold !text-[var(--btn-accent-text,#09090b)]'
                          : '!font-bold !text-text-secondary'
                      }`}
                    >
                      {item}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`partner-msg-${partnerType}`} className="text-xs font-extrabold text-text-secondary">
                Mensaje *
              </label>
              <span className="text-[10px] font-semibold text-text-muted tabular-nums">
                {form.message.length}/2000
              </span>
            </div>
            <textarea
              id={`partner-msg-${partnerType}`}
              rows={4}
              value={form.message}
              onChange={(e) => update('message', e.target.value)}
              placeholder={messagePlaceholder}
              aria-invalid={Boolean(fieldErrors.message)}
              className={`${inputCls(fieldErrors.message)} resize-none`}
            />
            {fieldErrors.message && (
              <p className="text-xs font-semibold text-red-500 pl-1">{fieldErrors.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="flex items-center gap-3 cursor-pointer text-xs text-text-secondary leading-snug select-none">
              <span className="relative shrink-0 flex items-center justify-center">
                <input
                  type="checkbox"
                  checked={form.consent}
                  onChange={(e) => update('consent', e.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-md flex items-center justify-center transition-all border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50 ${
                    form.consent
                      ? 'bg-accent border-accent text-[var(--btn-accent-text,#09090b)] shadow-sm'
                      : fieldErrors.consent
                      ? 'bg-black/5 dark:bg-white/[0.06] border-red-500/80'
                      : 'bg-black/5 dark:bg-white/[0.08] border-black/30 dark:border-white/40 hover:border-accent/80'
                  }`}
                >
                  {form.consent && <FaCheck size={11} />}
                </span>
              </span>
              <span>
                Acepto que Pro Fitness Glass use estos datos únicamente para responder a mi consulta conforme a la{' '}
                <Link to="/privacy" className="text-accent font-bold hover:underline">
                  Política de Privacidad
                </Link>
                .
              </span>
            </label>
            {fieldErrors.consent && (
              <p className="text-xs font-semibold text-red-500 pl-8">{fieldErrors.consent}</p>
            )}
          </div>

          {serverError && (
            <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center gap-2.5 text-xs font-semibold text-red-500">
              <FaTriangleExclamation className="shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <TurnstileWidget
            action="partner_inquiry"
            resetKey={turnstileResetKey}
            onVerify={(token) => {
              setTurnstileToken(token);
              if (token) setServerError(null);
            }}
          />

          <Button
            type="submit"
            variant="filled"
            tint="var(--color-accent)"
            disabled={submitting || (turnstileEnabled && !turnstileToken)}
            icon={<FaPaperPlane size={13} />}
            className="w-full sm:w-auto !rounded-full !px-7 !py-3.5 !text-sm !font-black !text-[var(--btn-accent-text,#09090b)]"
          >
            {submitting ? 'Enviando solicitud...' : 'Enviar propuesta'}
          </Button>
        </form>
      )}
    </section>
  );
}
