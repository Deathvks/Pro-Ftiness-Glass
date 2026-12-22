/* frontend/src/pages/SecurityAlertActionPage.jsx */
import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  CheckCircle2,
  MapPin,
  Monitor,
  Globe,
  Clock,
  LogOut,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import Spinner from '../components/Spinner';
import SEOHead from '../components/SEOHead';
import { useToast } from '../hooks/useToast';
import { inspectSecurityAlert, revokeFromSecurityAlert } from '../services/authService';

const REASON_LABELS = {
  new_device: 'Dispositivo nuevo',
  new_country: 'País nuevo',
  new_device_and_country: 'Dispositivo y país nuevos',
  new_admin_ip: 'Nueva IP en cuenta admin',
};

const SecurityAlertActionPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [alertInfo, setAlertInfo] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [revokeAll, setRevokeAll] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revokedResult, setRevokedResult] = useState(null);
  const [confirmedSafe, setConfirmedSafe] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search || window.location.search);
    const urlToken = params.get('token') || '';
    setToken(urlToken);

    if (!urlToken) {
      setErrorMsg('No se ha encontrado el enlace de verificación de seguridad.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const data = await inspectSecurityAlert(urlToken);
        if (!cancelled) {
          setAlertInfo(data);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err?.message || 'Este enlace de seguridad no es válido o ha caducado.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [location.search]);

  const handleRevoke = async () => {
    if (!token || submitting) return;
    setSubmitting(true);
    try {
      const res = await revokeFromSecurityAlert(token, revokeAll);
      setRevokedResult(res);
      addToast(res?.message || 'Sesión cerrada por seguridad.', 'success');
    } catch (err) {
      addToast(err?.message || 'No se pudo cerrar la sesión.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formattedDate = alertInfo?.loginAt
    ? new Date(alertInfo.loginAt).toLocaleString('es-ES', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Reciente';

  const containerStyle = {
    paddingTop: 'calc(2rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
    paddingBottom: 'calc(4rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
  };

  return (
    <>
      <SEOHead
        title="Alerta de Seguridad - Pro Fitness Glass"
        route="alerta-seguridad"
        noIndex={true}
      />
      <div
        className="auth-container min-h-screen overflow-y-auto flex flex-col items-center justify-start w-full px-4 animate-[fade-in_0.4s_ease-out]"
        style={containerStyle}
      >
        <div className="w-full max-w-lg">
          {loading ? (
            <GlassCard className="glass p-8 sm:p-10 rounded-[28px] text-center border-none ring-1 ring-black/5 dark:ring-white/10">
              <div className="flex flex-col items-center gap-4">
                <Spinner />
                <p className="text-sm text-text-secondary font-medium">
                  Verificando detalles del inicio de sesión...
                </p>
              </div>
            </GlassCard>
          ) : errorMsg ? (
            <GlassCard className="glass p-8 sm:p-10 rounded-[28px] text-center border-none ring-1 ring-black/5 dark:ring-white/10">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto mb-5 ring-1 ring-red-500/20">
                <AlertTriangle size={32} />
              </div>
              <h1 className="text-2xl font-extrabold text-text-primary mb-2">
                Enlace no disponible
              </h1>
              <p className="text-sm text-text-secondary leading-relaxed mb-6">{errorMsg}</p>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full rounded-[18px] bg-accent text-accent-contrast font-bold py-3.5 transition-all hover:opacity-95 active:scale-[0.98]"
              >
                Ir a iniciar sesión
              </button>
            </GlassCard>
          ) : confirmedSafe ? (
            <GlassCard className="glass p-8 sm:p-10 rounded-[28px] text-center border-none ring-1 ring-black/5 dark:ring-white/10">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto mb-5 ring-1 ring-emerald-500/20">
                <CheckCircle2 size={32} />
              </div>
              <h1 className="text-2xl font-extrabold text-text-primary mb-2">
                Todo en orden
              </h1>
              <p className="text-sm text-text-secondary leading-relaxed mb-6">
                Has confirmado que este inicio de sesión era tuyo. No se ha cerrado ninguna sesión.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full rounded-[18px] bg-accent text-accent-contrast font-bold py-3.5 transition-all hover:opacity-95 active:scale-[0.98]"
              >
                Volver a la app
              </button>
            </GlassCard>
          ) : revokedResult ? (
            <GlassCard className="glass p-8 sm:p-10 rounded-[28px] text-center border-none ring-1 ring-black/5 dark:ring-white/10">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto mb-5 ring-1 ring-emerald-500/20">
                <CheckCircle2 size={32} />
              </div>
              <h1 className="text-2xl font-extrabold text-text-primary mb-2">
                Acceso revocado
              </h1>
              <p className="text-sm text-text-secondary leading-relaxed mb-6">
                {revokedResult.message}
              </p>

              <div className="flex flex-col gap-3">
                {revokedResult.resetToken && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/reset-password?token=${encodeURIComponent(revokedResult.resetToken)}`)
                    }
                    className="w-full flex items-center justify-center gap-2 rounded-[18px] bg-red-600 hover:bg-red-700 text-white font-bold py-3.5 transition-all active:scale-[0.98]"
                  >
                    <KeyRound size={18} />
                    Cambiar contraseña ahora
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="w-full rounded-[18px] bg-black/5 dark:bg-white/10 text-text-primary font-semibold py-3.5 transition-all hover:bg-black/10 dark:hover:bg-white/15"
                >
                  Ir a iniciar sesión
                </button>
              </div>
            </GlassCard>
          ) : (
            <GlassCard className="glass p-6 sm:p-8 rounded-[28px] border-none ring-1 ring-black/5 dark:ring-white/10">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 ring-1 ring-amber-500/25">
                  <ShieldAlert size={24} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-500">
                    {REASON_LABELS[alertInfo?.reason] || 'Alerta de seguridad'}
                  </p>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-text-primary leading-tight">
                    ¿Has iniciado sesión tú?
                  </h1>
                </div>
              </div>

              <p className="text-sm text-text-secondary leading-relaxed mb-5">
                Revisa los detalles de este acceso. Si no reconoces el dispositivo o la ubicación, cierra la sesión inmediatamente y cambia tu contraseña.
              </p>

              <div className="rounded-2xl bg-black/5 dark:bg-white/5 p-4 space-y-3 mb-5">
                <div className="flex items-start gap-3">
                  <Monitor size={17} className="text-accent shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-text-muted font-semibold">
                      Dispositivo
                    </p>
                    <p className="text-sm font-semibold text-text-primary break-words">
                      {alertInfo?.deviceName || 'Desconocido'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin size={17} className="text-accent shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-text-muted font-semibold">
                      Ubicación aproximada
                    </p>
                    <p className="text-sm font-semibold text-text-primary break-words">
                      {alertInfo?.location || 'No disponible'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Globe size={17} className="text-accent shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-text-muted font-semibold">
                      Dirección IP
                    </p>
                    <p className="text-sm font-semibold text-text-primary break-all">
                      {alertInfo?.ipAddress || 'Desconocida'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock size={17} className="text-accent shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-text-muted font-semibold">
                      Fecha y hora
                    </p>
                    <p className="text-sm font-semibold text-text-primary">{formattedDate}</p>
                  </div>
                </div>
                <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Estado de esa sesión</span>
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full ${
                      alertInfo?.sessionActive
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500'
                    }`}
                  >
                    {alertInfo?.sessionActive ? 'Activa ahora' : 'Ya cerrada'}
                  </span>
                </div>
              </div>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-red-500/5 hover:bg-red-500/10 transition-colors cursor-pointer mb-5">
                <input
                  type="checkbox"
                  checked={revokeAll}
                  onChange={(e) => setRevokeAll(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-red-600 rounded"
                />
                <span className="text-xs text-text-secondary leading-relaxed">
                  Cerrar también <strong className="text-text-primary">todas las demás sesiones activas</strong> en mi cuenta
                  {alertInfo?.totalActiveSessions > 0 ? ` (${alertInfo.totalActiveSessions})` : ''}.
                </span>
              </label>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handleRevoke}
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-[18px] bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold py-3.5 transition-all active:scale-[0.98]"
                >
                  {submitting ? <Spinner size={18} /> : <LogOut size={18} />}
                  {revokeAll
                    ? 'No fui yo: cerrar todas las sesiones'
                    : 'No fui yo: cerrar esta sesión'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmedSafe(true)}
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-[18px] bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-text-primary font-semibold py-3.5 transition-all"
                >
                  <CheckCircle2 size={18} />
                  Sí, he sido yo
                </button>
              </div>
            </GlassCard>
          )}
        </div>
      </div>
    </>
  );
};

export default SecurityAlertActionPage;
