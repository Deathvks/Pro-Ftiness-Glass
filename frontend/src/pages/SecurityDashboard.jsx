import React, { useState, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend
} from 'recharts';
import { Button } from 'glisse';
import {
  FaBan,
  FaCircleCheck,
  FaGlobe,
  FaLockOpen,
  FaPlus,
  FaRobot,
  FaShieldHalved,
  FaTriangleExclamation,
} from 'react-icons/fa6';
import apiClient from '../services/apiClient';
import ConfirmationModal from '../components/ConfirmationModal';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import TiltStatCard from '../components/TiltStatCard';
import { useToast } from '../hooks/useToast';
import useAppStore from '../store/useAppStore';

let cachedSecurityStats = null;
let cachedSecurityLogs = null;
let cachedBlacklist = null;
const LOGS_PER_PAGE = 20;
const BLACKLIST_PER_PAGE = 20;
const SECURITY_RANGE_KEY = 'admin_security_range_v1';
const SECURITY_TAB_KEY = 'admin_security_tab_v1';
const VALID_RANGES = [1, 3, 7, 14, 30];
const VALID_TABS = ['alerts', 'success', 'blacklist'];

const readStoredRange = () => {
  try {
    const val = parseInt(localStorage.getItem(SECURITY_RANGE_KEY) || '30', 10);
    return VALID_RANGES.includes(val) ? val : 30;
  } catch {
    return 30;
  }
};

const readStoredTab = () => {
  try {
    const val = localStorage.getItem(SECURITY_TAB_KEY);
    return VALID_TABS.includes(val) ? val : 'alerts';
  } catch {
    return 'alerts';
  }
};

const isValidIpAddress = (value) => {
  const ip = value.trim();
  const octets = ip.split('.');
  if (octets.length === 4 && octets.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)) {
    return true;
  }
  if (!ip.includes(':')) return false;
  try {
    return new URL(`http://[${ip}]/`).hostname.startsWith('[');
  } catch {
    return false;
  }
};

const SecurityDashboard = ({ onBack, hideMobileTitle = false, hideTitle = false }) => {
  const { addToast } = useToast();
  const clearAdminSecurityAlerts = useAppStore((state) => state.clearAdminSecurityAlerts);
  const [stats, setStats] = useState(() => cachedSecurityStats || { 
    totalLogs: 0, 
    blockedIps: 0, 
    totalBlockedIps: 0,
    blockedAttempts: 0,
    failedLogins: 0,
    attacks: 0,
    successfulLogins: 0, 
    autoBans: 0, 
    chartData: [] 
  });
  const [logs, setLogs] = useState(() => cachedSecurityLogs || []);
  const [logsPage, setLogsPage] = useState(1);
  const [logsTotalPages, setLogsTotalPages] = useState(1);
  const [logsTotal, setLogsTotal] = useState(0);
  const [blacklist, setBlacklist] = useState(() => cachedBlacklist || []);
  const [blacklistPage, setBlacklistPage] = useState(1);
  const [activeTab, setActiveTab] = useState(readStoredTab); // 'alerts', 'success', 'blacklist'
  const [timeRange, setTimeRange] = useState(readStoredRange); // 1, 3, 7, 14, 30
  
  const [newIpToBlock, setNewIpToBlock] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [ipError, setIpError] = useState('');
  const [loading, setLoading] = useState(() => !cachedSecurityStats);
  const [loadError, setLoadError] = useState('');
  const [ipToUnblock, setIpToUnblock] = useState(null);
  const [isUnblocking, setIsUnblocking] = useState(false);

  useEffect(() => {
    clearAdminSecurityAlerts?.();
  }, [clearAdminSecurityAlerts]);

  useEffect(() => {
    try {
      localStorage.setItem(SECURITY_RANGE_KEY, String(timeRange));
    } catch {}
  }, [timeRange]);

  useEffect(() => {
    try {
      localStorage.setItem(SECURITY_TAB_KEY, activeTab);
    } catch {}
  }, [activeTab]);

  useEffect(() => {
    fetchData();
  }, [timeRange, activeTab, logsPage]);

  useEffect(() => {
    const onSecurityEvent = () => {
      clearAdminSecurityAlerts?.();
      fetchData(true);
    };
    const onResume = () => {
      fetchData(true);
    };
    window.addEventListener('admin-security-updated', onSecurityEvent);
    window.addEventListener('pfg:app-resume', onResume);
    window.addEventListener('online', onResume);
    return () => {
      window.removeEventListener('admin-security-updated', onSecurityEvent);
      window.removeEventListener('pfg:app-resume', onResume);
      window.removeEventListener('online', onResume);
    };
  }, [timeRange, activeTab, logsPage, clearAdminSecurityAlerts]);

  const fetchData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      let logType = 'ALL';
      if (activeTab === 'alerts') logType = 'ALERTS';
      else if (activeTab === 'success') logType = 'SUCCESS';

      const [statsRes, logsRes, blacklistRes] = await Promise.all([
        apiClient("/admin/security/stats?range=" + timeRange),
        activeTab !== 'blacklist'
          ? apiClient(`/admin/security/logs?page=${logsPage}&limit=${LOGS_PER_PAGE}&range=${timeRange}&type=${logType}`)
          : Promise.resolve({ logs: [], total: 0, totalPages: 1 }),
        apiClient('/admin/security/blacklist')
      ]);
      
      cachedSecurityStats = statsRes || { 
        totalLogs: 0, 
        failedLogins: 0,
        attacks: 0,
        successfulLogins: 0, 
        autoBans: 0, 
        blockedIps: 0, 
        totalBlockedIps: 0, 
        blockedAttempts: 0, 
        chartData: [] 
      };
      setStats(cachedSecurityStats);
      setLoadError('');
      if (activeTab !== 'blacklist') {
        const fetchedLogs = Array.isArray(logsRes) ? logsRes : (Array.isArray(logsRes?.logs) ? logsRes.logs : []);
        const total = Number(logsRes?.total);
        const totalPages = Number(logsRes?.totalPages);
        cachedSecurityLogs = fetchedLogs;
        setLogs(fetchedLogs);
        setLogsTotal(Number.isFinite(total) ? total : fetchedLogs.length);
        setLogsTotalPages(Number.isFinite(totalPages) && totalPages > 0 ? totalPages : 1);
      }
      const fetchedBlacklist = Array.isArray(blacklistRes) ? blacklistRes : [];
      cachedBlacklist = fetchedBlacklist;
      setBlacklist(fetchedBlacklist);
      const maxBlPage = Math.max(1, Math.ceil(fetchedBlacklist.length / BLACKLIST_PER_PAGE));
      setBlacklistPage(prev => Math.min(prev, maxBlPage));
    } catch (error) {
      console.error('Error fetching security data', error);
      // No borrar registros ya cargados ante un corte transitorio al volver de segundo plano
      if (!cachedSecurityStats || (!silent && activeTab !== 'blacklist' && logs.length === 0)) {
        setLoadError(error?.message || 'No se pudieron cargar los datos de ciberseguridad.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBlockIp = async (e) => {
    e.preventDefault();
    const ipAddress = newIpToBlock.trim();
    if (!ipAddress) {
      const msg = 'Introduce una dirección IP para bloquear.';
      setIpError(msg);
      addToast(msg, 'error');
      return;
    }
    if (!isValidIpAddress(ipAddress)) {
      const msg = 'Introduce una dirección IPv4 o IPv6 válida.';
      setIpError(msg);
      addToast(msg, 'error');
      return;
    }
    setIpError('');
    
    try {
      await apiClient('/admin/security/blacklist', {
        method: 'POST',
        body: { ipAddress, reason: blockReason.trim() }
      });
      setNewIpToBlock('');
      setBlockReason('');
      setIpError('');
      addToast(`IP ${ipAddress} bloqueada correctamente.`, 'success');
      await fetchData();
    } catch (error) {
      console.error('Error blocking IP', error);
      const errMsg = error?.message || 'No se pudo bloquear la IP.';
      setIpError(errMsg);
      addToast(errMsg, 'error');
    }
  };

  const handleUnblockIp = (ip) => setIpToUnblock(ip);

  const confirmUnblockIp = async () => {
    if (!ipToUnblock || isUnblocking) return;
    setIsUnblocking(true);
    try {
      await apiClient("/admin/security/blacklist/" + ipToUnblock, { method: 'DELETE' });
      const unblockedIp = ipToUnblock;
      setIpToUnblock(null);
      addToast(`IP ${unblockedIp} desbloqueada correctamente.`, 'success');
      await fetchData();
    } catch (error) {
      console.error('Error unblocking IP', error);
      addToast(error?.message || 'No se pudo desbloquear la IP.', 'error');
    } finally {
      setIsUnblocking(false);
    }
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/90 dark:bg-black/90 backdrop-blur-md p-3 rounded-2xl ring-1 ring-black/10 dark:ring-white/10 shadow-xl">
          <p className="text-xs font-bold text-text-secondary mb-2">{label ? (new Date(label).getDate() + "/" + (new Date(label).getMonth() + 1)) : ""}</p>
          {payload.map((entry, index) => (
            <div key={index} className="flex items-center gap-2 mb-1 last:mb-0">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
              <span className="text-xs font-medium text-text-primary">{entry.name}:</span>
              <span className="text-xs font-black" style={{ color: entry.color }}>{entry.value}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const formatDateAxis = (tickItem) => {
    const date = new Date(tickItem);
    return date.getDate() + '/' + (date.getMonth() + 1);
  };

  return (
    <div className="w-full animate-[fade-in_0.3s_ease-out]">
      <div className="flex flex-col gap-4 mb-6 w-full min-w-0">
        {!hideTitle && (
          <div className="flex flex-col gap-1">
            <h2 className={`text-xl md:text-2xl font-bold whitespace-nowrap tracking-tight items-center gap-2.5 text-text-primary ${hideMobileTitle ? 'hidden md:flex' : 'flex'}`}>
              <FaShieldHalved className="text-accent text-2xl shrink-0" aria-hidden="true" />
              Ciberseguridad Avanzada
            </h2>
            <p className="text-sm text-text-secondary">Inteligencia de amenazas, auditoría y bloqueos.</p>
          </div>
        )}
        
        <div id="tutorial-security-filters" className="w-full lg:w-[468px] shrink-0">
          <GlassSegmentedTabs
            preset="ranges"
            id="admin-security-range-tabs"
            fullWidth
            size="sm"
            ariaLabel="Rango temporal de ciberseguridad"
            value={String(timeRange)}
            onChange={(val) => { setLogsPage(1); setTimeRange(Number(val)); }}
            items={[
              { value: '1', label: '24h' },
              { value: '3', label: '3 Días' },
              { value: '7', label: '7 Días' },
              { value: '14', label: '14 Días' },
              { value: '30', label: '30 Días' },
            ]}
          />
        </div>
      </div>

      <div id="tutorial-security-tiles" className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4 mb-6">
        <TiltStatCard
          accentColor="#ef4444"
          className="p-4 sm:p-5 min-h-[144px]"
          title="Incluye logins fallidos, escaneos honeypot e intentos desde IPs bloqueadas"
        >
          <div className="flex flex-col items-center justify-center text-center h-full gap-1">
            <div className="pfg-stat-pop-lg">
              <div className="pfg-stat-icon-3d w-10 h-10 rounded-2xl bg-red-500/15 text-red-500 flex items-center justify-center mb-1.5">
                <FaTriangleExclamation className="text-lg" aria-hidden="true" />
              </div>
            </div>
            <span className="pfg-stat-pop-lg pfg-stat-value-3d text-2xl sm:text-3xl font-black text-text-primary tabular-nums">
              {stats.attacks ?? stats.failedLogins ?? 0}
            </span>
            <span className="pfg-stat-pop-md text-[10px] text-text-secondary text-center uppercase tracking-wider font-bold">
              Ataques
            </span>
            <span className="pfg-stat-pop-md text-[9px] text-text-secondary text-center font-medium mt-0.5 leading-snug">
              {stats.failedLogins ?? 0} login · {stats.blockedAttempts ?? 0} bloqueos/escaneos
            </span>
          </div>
        </TiltStatCard>

        <TiltStatCard
          accentColor="#10b981"
          className="p-4 sm:p-5 min-h-[144px]"
        >
          <div className="flex flex-col items-center justify-center text-center h-full gap-1">
            <div className="pfg-stat-pop-lg">
              <div className="pfg-stat-icon-3d w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mb-1.5">
                <FaCircleCheck className="text-lg" aria-hidden="true" />
              </div>
            </div>
            <span className="pfg-stat-pop-lg pfg-stat-value-3d text-2xl sm:text-3xl font-black text-text-primary tabular-nums">
              {stats.successfulLogins ?? 0}
            </span>
            <span className="pfg-stat-pop-md text-[10px] text-text-secondary text-center uppercase tracking-wider font-bold">
              Éxitos
            </span>
          </div>
        </TiltStatCard>

        <TiltStatCard
          accentColor="#f97316"
          className="p-4 sm:p-5 min-h-[144px]"
        >
          <div className="flex flex-col items-center justify-center text-center h-full gap-1">
            <div className="pfg-stat-pop-lg">
              <div className="pfg-stat-icon-3d w-10 h-10 rounded-2xl bg-orange-500/15 text-orange-500 flex items-center justify-center mb-1.5">
                <FaRobot className="text-lg" aria-hidden="true" />
              </div>
            </div>
            <span className="pfg-stat-pop-lg pfg-stat-value-3d text-2xl sm:text-3xl font-black text-text-primary tabular-nums">
              {stats.autoBans ?? 0}
            </span>
            <span className="pfg-stat-pop-md text-[10px] text-text-secondary text-center uppercase tracking-wider font-bold">
              Auto-Bans
            </span>
          </div>
        </TiltStatCard>

        <TiltStatCard
          accentColor="#e11d48"
          className="p-4 sm:p-5 min-h-[144px]"
        >
          <div className="flex flex-col items-center justify-center text-center h-full gap-1">
            <div className="pfg-stat-pop-lg">
              <div className="pfg-stat-icon-3d w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mb-1.5">
                <FaBan className="text-lg" aria-hidden="true" />
              </div>
            </div>
            <span className="pfg-stat-pop-lg pfg-stat-value-3d text-2xl sm:text-3xl font-black text-text-primary tabular-nums">
              {stats.blockedIps ?? 0}
            </span>
            <span className="pfg-stat-pop-md text-[10px] text-text-secondary text-center uppercase tracking-wider font-bold">
              IPs únicas bloqueadas
            </span>
            {(stats.blockedAttempts > 0 || stats.totalBlockedIps > 0) && (
              <span className="pfg-stat-pop-md text-[9px] text-text-secondary text-center font-medium mt-0.5 leading-snug">
                {stats.blockedAttempts > 0 ? `${stats.blockedAttempts} intentos bloqueados` : ''}
                {stats.blockedAttempts > 0 && stats.totalBlockedIps > 0 ? ' · ' : ''}
                {stats.totalBlockedIps > 0 ? `${stats.totalBlockedIps} en lista` : ''}
              </span>
            )}
          </div>
        </TiltStatCard>
      </div>

      <div className="bg-black/5 dark:bg-white/5 p-4 rounded-2xl ring-1 ring-black/5 dark:ring-white/10 mb-6 h-[250px] w-full">
        {loading && stats.chartData.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-text-secondary">Cargando gráfico...</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(150,150,150,0.2)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={formatDateAxis} tick={{fontSize: 10, fill: 'var(--text-secondary)'}} axisLine={false} tickLine={false} />
              <YAxis tick={{fontSize: 10, fill: 'var(--text-secondary)'}} axisLine={false} tickLine={false} />
              <Tooltip 
                content={<CustomTooltip />}
                cursor={{ fill: 'var(--text-secondary)', opacity: 0.1 }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Bar dataKey="success" name="Éxitos" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} />
              <Bar dataKey="failure" name="Ataques" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="mb-2 w-full">
        <GlassSegmentedTabs
          preset="admin-fit"
          id="admin-security-main-tabs"
          fullWidth
          ariaLabel="Secciones de ciberseguridad"
          value={activeTab}
          onChange={(next) => {
            if (next === 'blacklist') setBlacklistPage(1);
            else setLogsPage(1);
            setActiveTab(next);
          }}
          items={[
            { value: 'alerts', label: 'Alertas' },
            { value: 'success', label: 'Auditoría' },
            {
              value: 'blacklist',
              label: `Lista Negra${stats.totalBlockedIps ? ` (${stats.totalBlockedIps})` : (blacklist.length ? ` (${blacklist.length})` : '')}`,
            },
          ]}
        />
      </div>

      <div className="text-xs text-text-secondary mb-6 px-2 text-center md:text-left font-medium">
        {activeTab === 'alerts' && "Monitorea intentos fallidos de inicio de sesión, honeypot y bloqueos ejecutados."}
        {activeTab === 'success' && "Historial de accesos autorizados. Verifica quién y desde dónde ha entrado correctamente."}
        {activeTab === 'blacklist' && "Direcciones IP bloqueadas manual o automáticamente. No pueden acceder a la app."}
      </div>

      {loading && <div className="text-center text-text-secondary py-8 font-medium">Actualizando datos...</div>}

      {!loading && loadError && (
        <div className="bg-black/5 dark:bg-white/5 ring-1 ring-amber-500/30 rounded-2xl p-5 mb-4 text-center space-y-2.5">
          <p className="text-sm font-bold text-text-primary">{loadError}</p>
          <button
            type="button"
            onClick={() => fetchData(false)}
            className="px-4 py-2 rounded-full text-xs font-bold bg-accent text-accent-contrast shadow-sm hover:brightness-110 transition-all cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}
      
      {!loading && (!loadError || logs.length > 0) && (activeTab === 'alerts' || activeTab === 'success') && (
        <div className="space-y-3">
          {logs.length === 0 ? (
            <p className="text-center text-text-secondary py-8 font-medium">No hay registros para este período.</p>
          ) : (
            logs.map(log => (
              <div key={log.id} className="bg-black/5 dark:bg-white/5 p-4 rounded-2xl ring-1 ring-black/5 dark:ring-white/10 flex flex-col md:flex-row md:items-center gap-4">
                <div className="flex-1">
                  <div className="flex justify-between items-start mb-2">
                    <span className={"text-[10px] font-black px-2 py-1 rounded-md uppercase tracking-wider " + (
                      log.eventType === 'LOGIN_SUCCESS' ? 'bg-green-500/20 text-green-500' :
                      log.eventType === 'AUTO_BAN' || log.eventType === 'AUTO_BAN_SNIFFING' || log.eventType === 'CREDENTIAL_STUFFING' || log.eventType === 'DISTRIBUTED_BRUTE_FORCE' || log.eventType === 'ADMIN_NEW_CONTEXT_ACCESS' || log.eventType === 'ADMIN_2FA_DISABLE_BLOCKED' ? 'bg-orange-500/20 text-orange-500' :
                      log.eventType === 'EMAIL_CHANGED' || log.eventType === 'PASSWORD_CHANGED' || log.eventType === 'PASSWORD_RESET' || log.eventType === '2FA_DISABLED' ? 'bg-amber-500/20 text-amber-500' :
                      'bg-red/20 text-red'
                    )}>
                      {log.eventType ? log.eventType.replace(/_/g, ' ') : 'EVENTO'}
                    </span>
                    <span className="text-[10px] text-text-secondary font-bold uppercase">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-sm text-text-primary font-medium">{log.details}</div>
                </div>
                
                <div className="flex flex-wrap md:flex-col gap-2 md:gap-1 md:items-end shrink-0 md:min-w-[150px]">
                  <div className="text-xs text-text-secondary font-mono bg-black/10 dark:bg-white/10 px-2 py-1 rounded-lg">
                    {log.ipAddress}
                  </div>
                  {(log.country || log.city) && (
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-text-secondary bg-black/5 dark:bg-white/5 px-2 py-1 rounded-lg">
                      <FaGlobe className="text-[10px] shrink-0" aria-hidden="true" />
                      {log.city ? log.city + ', ' : ''}{log.country || 'Desconocido'}
                    </div>
                  )}
                  {log.userId && (
                    <div className="text-[10px] font-bold text-accent">USER ID: {log.userId}</div>
                  )}
                </div>
              </div>
            ))
          )}

          {logsTotalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-white/10">
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                disabled={logsPage <= 1}
                className="app-lg-news-pill px-4 py-2 text-xs font-bold disabled:opacity-35"
              >
                Anterior
              </Button>
              <span className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                Página <span className="text-accent">{logsPage}</span> de {logsTotalPages} · {logsTotal} registros
              </span>
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() => setLogsPage((p) => Math.min(logsTotalPages, p + 1))}
                disabled={logsPage >= logsTotalPages}
                className="app-lg-news-pill px-4 py-2 text-xs font-bold disabled:opacity-35"
              >
                Siguiente
              </Button>
            </div>
          )}
        </div>
      )}

      {!loading && activeTab === 'blacklist' && (
        <div className="space-y-4">
          <form noValidate onSubmit={handleBlockIp} className="bg-red/5 p-5 rounded-2xl ring-1 ring-red/20 mb-6">
            <h3 className="text-sm font-bold text-red mb-4 flex items-center gap-2">
              <FaShieldHalved className="text-sm shrink-0" aria-hidden="true" /> Bloquear Nueva IP Manualmente
            </h3>
            <div className="space-y-4">
              <div>
                <input 
                  type="text" 
                  placeholder="Dirección IP (ej. 192.168.1.1)" 
                  value={newIpToBlock}
                  onChange={e => {
                    setNewIpToBlock(e.target.value);
                    if (ipError) setIpError('');
                  }}
                  aria-invalid={Boolean(ipError)}
                  className={`w-full bg-black/5 dark:bg-white/5 border-none ring-1 ${ipError ? 'ring-red' : 'ring-black/10 dark:ring-white/10'} rounded-xl px-4 py-3 text-sm text-text-primary font-mono outline-none transition-all`}
                />
                {ipError && (
                  <p className="text-xs font-bold text-red mt-1.5 px-1">{ipError}</p>
                )}
              </div>
              <input 
                type="text" 
                placeholder="Motivo (opcional)" 
                value={blockReason}
                onChange={e => setBlockReason(e.target.value)}
                className="w-full bg-black/5 dark:bg-white/5 border-none ring-1 ring-black/10 dark:ring-white/10 rounded-xl px-4 py-3 text-sm text-text-primary outline-none"
              />
              <Button
                type="submit"
                variant="filled"
                size="md"
                className="app-lg-danger-cta w-full justify-center font-bold text-sm rounded-2xl"
              >
                <FaPlus className="text-xs shrink-0" aria-hidden="true" /> Añadir a Lista Negra
              </Button>
            </div>
          </form>

          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold flex items-center gap-2 text-text-primary">
              <FaBan className="text-red text-sm shrink-0" aria-hidden="true" /> IPs en Lista Negra Activa
            </h3>
            <span className="text-xs bg-red/20 text-red px-2.5 py-0.5 rounded-full font-bold">
              {blacklist.length} en total
            </span>
          </div>
          
          <div className="space-y-2">
            {blacklist.length === 0 ? (
              <p className="text-center text-text-secondary py-4 font-medium text-sm">No hay IPs bloqueadas actualmente.</p>
            ) : (
              blacklist
                .slice((blacklistPage - 1) * BLACKLIST_PER_PAGE, blacklistPage * BLACKLIST_PER_PAGE)
                .map(item => {
                const isExpired = item.expiresAt && new Date(item.expiresAt) < new Date();
                return (
                  <div key={item.id} className="bg-black/5 dark:bg-white/5 p-4 rounded-2xl flex justify-between items-center ring-1 ring-black/5 dark:ring-white/10">
                    <div>
                      <div className="font-mono text-sm text-text-primary font-bold flex items-center gap-2">
                        {item.ipAddress}
                        {isExpired ? (
                          <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-500/20 text-text-secondary">Expirado</span>
                        ) : item.expiresAt ? (
                          <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-500">Temporal</span>
                        ) : (
                          <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-red/20 text-red">Permanente</span>
                        )}
                      </div>
                      {item.reason && <div className="text-xs text-text-secondary mt-1">{item.reason}</div>}
                      <div className="text-[10px] text-text-secondary mt-1 font-bold uppercase tracking-wider flex items-center gap-3">
                        <span>Bloqueado: {new Date(item.createdAt).toLocaleString()}</span>
                        {item.expiresAt && (
                          <span>Expira: {new Date(item.expiresAt).toLocaleString()}</span>
                        )}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="glass"
                      size="sm"
                      onClick={() => handleUnblockIp(item.ipAddress)}
                      className="app-lg-back-btn text-text-secondary hover:text-red shrink-0"
                      title="Desbloquear IP"
                      aria-label={`Desbloquear IP ${item.ipAddress}`}
                    >
                      <FaLockOpen className="text-sm" aria-hidden="true" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          {blacklist.length > BLACKLIST_PER_PAGE && (() => {
            const blTotalPages = Math.ceil(blacklist.length / BLACKLIST_PER_PAGE);
            return (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-white/10">
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={() => setBlacklistPage((p) => Math.max(1, p - 1))}
                  disabled={blacklistPage <= 1}
                  className="app-lg-news-pill px-4 py-2 text-xs font-bold disabled:opacity-35"
                >
                  Anterior
                </Button>
                <span className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                  Página <span className="text-accent">{blacklistPage}</span> de {blTotalPages}
                </span>
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={() => setBlacklistPage((p) => Math.min(blTotalPages, p + 1))}
                  disabled={blacklistPage >= blTotalPages}
                  className="app-lg-news-pill px-4 py-2 text-xs font-bold disabled:opacity-35"
                >
                  Siguiente
                </Button>
              </div>
            );
          })()}
        </div>
      )}

      {ipToUnblock && (
        <ConfirmationModal
          message={`¿Quieres desbloquear la IP ${ipToUnblock}? Podrá volver a acceder a la aplicación.`}
          confirmText="Desbloquear IP"
          cancelText="Cancelar"
          onConfirm={confirmUnblockIp}
          onCancel={() => setIpToUnblock(null)}
          isLoading={isUnblocking}
        />
      )}
    </div>
  );
};

export default SecurityDashboard;
