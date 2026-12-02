import React, { useState, useEffect, useMemo } from 'react';
import { 
  Bell, History, Send, Clock, CheckCircle2, XCircle, 
  Search, Users, MessageSquare, Link, ChevronLeft, ChevronRight, Activity, Globe, User, RefreshCw,
  Home, Dumbbell, TrendingUp, Utensils, Trophy, Play, Inbox, CheckCheck, Trash2, X, ShieldAlert, Eye
} from 'lucide-react';
import { getAllUsers, getPushLogs, sendCustomPush, getCronJobs, testCronJob } from '../services/adminService';
import { useToast } from '../hooks/useToast';
import CustomSelect from '../components/CustomSelect';
import UserAvatar from '../components/UserAvatar';
import ModalPortal from '../components/ModalPortal';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';

let cachedPushLogs = null;
let cachedPushTotalPages = 1;

const VALID_NOTIF_TABS = ['inbox', 'history', 'send', 'cron'];

const AdminNotifications = () => {
  const {
    notifications,
    unreadCount,
    fetchNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    removeNotification,
  } = useAppStore(useShallow(state => ({
    notifications: state.notifications || [],
    unreadCount: state.unreadCount || 0,
    fetchNotifications: state.fetchNotifications,
    markNotificationAsRead: state.markNotificationAsRead,
    markAllNotificationsAsRead: state.markAllNotificationsAsRead,
    removeNotification: state.removeNotification,
  })));

  const [activeTab, setActiveTab] = useState(() => {
    try {
      const saved = localStorage.getItem('adminNotificationsTab');
      if (VALID_NOTIF_TABS.includes(saved)) return saved;
    } catch {}
    return 'history';
  });

  useEffect(() => {
    try { localStorage.setItem('adminNotificationsTab', activeTab); } catch {}
  }, [activeTab]);

  const { showToast } = useToast();

  // Bandeja admin state
  const [inboxFilter, setInboxFilter] = useState('unread'); // 'unread' | 'all'
  const [selectedNotice, setSelectedNotice] = useState(null);

  // History State con caché SWR en memoria
  const [logs, setLogs] = useState(() => cachedPushLogs || []);
  const [loadingLogs, setLoadingLogs] = useState(() => !cachedPushLogs);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(() => cachedPushTotalPages);
  const [totalLogs, setTotalLogs] = useState(0);
  const [totalSuccess, setTotalSuccess] = useState(0);
  const [totalError, setTotalError] = useState(0);
  const [selectedLog, setSelectedLog] = useState(null);
  const [statusFilter, setStatusFilter] = useState(() => {
    try { return localStorage.getItem('admin_notif_status') || 'all'; } catch { return 'all'; }
  });
  const [typeFilter, setTypeFilter] = useState(() => {
    try { return localStorage.getItem('admin_notif_type') || 'all'; } catch { return 'all'; }
  });
  const [titleFilter, setTitleFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [timeRange, setTimeRange] = useState(() => {
    try {
      const val = parseInt(localStorage.getItem('admin_notif_range') || '30', 10);
      return Number.isFinite(val) && val > 0 ? val : 30;
    } catch {
      return 30;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('admin_notif_status', statusFilter);
      localStorage.setItem('admin_notif_type', typeFilter);
      localStorage.setItem('admin_notif_range', String(timeRange));
    } catch {}
  }, [statusFilter, typeFilter, timeRange]);

  const visibleInboxItems = useMemo(() => {
    const list = Array.isArray(notifications) ? notifications : [];
    return inboxFilter === 'unread' ? list.filter(n => !n.is_read) : list;
  }, [notifications, inboxFilter]);
  
  // Send State
  const [users, setUsers] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    url: '',
    target_user_id: 'ALL'
  });
  const [sending, setSending] = useState(false);
  
  // Cron State
  const [cronJobs, setCronJobs] = useState([]);

  useEffect(() => {
    if (activeTab === 'send' && users.length === 0) {
      fetchUsers();
    }
  }, [activeTab, users.length]);

  useEffect(() => {
    if (activeTab === 'inbox') {
      void fetchNotifications?.(1);
    }
  }, [activeTab, fetchNotifications]);

  useEffect(() => {
    let interval;
    if (activeTab === 'history') {
      fetchLogs(true);
      interval = setInterval(() => fetchLogs(false), 10000); // 10s silent polling
    }
    if (activeTab === 'cron') fetchCronList();
    
    return () => {
      if (interval) clearInterval(interval);
    }
  }, [activeTab, page, statusFilter, typeFilter, titleFilter, submittedSearch, timeRange]);

  const fetchUsers = async () => {
    try {
      const data = await getAllUsers();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setUsers([]);
      showToast('Error cargando usuarios', 'error');
    }
  };

  const fetchLogs = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoadingLogs(true);
      const data = await getPushLogs(page, statusFilter, titleFilter, timeRange, submittedSearch, typeFilter);
      const safeLogs = Array.isArray(data?.logs) ? data.logs : [];
      cachedPushLogs = safeLogs;
      cachedPushTotalPages = data?.totalPages || 1;
      setLogs(safeLogs);
      setTotalPages(cachedPushTotalPages);
      setTotalLogs(Number(data?.total) || safeLogs.length);
      setTotalSuccess(Number(data?.totalSuccess) || 0);
      setTotalError(Number(data?.totalError) || 0);
    } catch (err) {
      console.error(err);
      setLogs([]);
      if (showSpinner) showToast('Error cargando historial de notificaciones', 'error');
    } finally {
      if (showSpinner) setLoadingLogs(false);
    }
  };

  const fetchCronList = async () => {
    try {
      const data = await getCronJobs();
      setCronJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setCronJobs([]);
      showToast('Error cargando tareas automáticas', 'error');
    }
  };

  const handleSendPush = async (e) => {
    e.preventDefault();
    if (!formData.target_user_id) {
      showToast("Por favor, selecciona un destinatario", "error");
      return;
    }
    if (!formData.title?.trim() || !formData.message?.trim()) {
      showToast("El título y mensaje no pueden estar vacíos", "error");
      return;
    }
    
    setSending(true);
    try {
      const data = await sendCustomPush(formData);
      showToast(data.message || 'Notificación enviada', 'success');
      setFormData({ title: '', message: '', url: '', target_user_id: 'ALL' });
      setActiveTab('history');
      setPage(1);
      fetchLogs();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Error enviando la notificación', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleTestCron = async (jobId) => {
    try {
      const data = await testCronJob(jobId);
      showToast(data.message, 'success');
    } catch (err) {
      console.error(err);
      // Extraemos el mensaje de error de forma más limpia, traduciendo errores comunes
      let errorMessage = err.message || 'Error desconocido al probar la tarea.';
      if (errorMessage.includes('Failed to fetch') || errorMessage.includes('Unexpected end of JSON input')) {
        errorMessage = 'No se pudo conectar con el servidor para probar la tarea.';
      }
      showToast(errorMessage, 'error');
    }
  };

  const statusOptions = [
    { value: 'all', label: <span className="flex items-center gap-2"><Search size={16} /> Todos</span> },
    { value: 'success', label: <span className="flex items-center gap-2 text-green-500"><CheckCircle2 size={16} /> Exitosas</span> },
    { value: 'error', label: <span className="flex items-center gap-2 text-red-500"><XCircle size={16} /> Errores</span> }
  ];

  const userOptions = [
    { value: 'ALL', label: <span className="flex items-center gap-2 font-bold"><Globe size={16} className="text-accent" /> TODOS LOS USUARIOS</span>, searchText: 'todos los usuarios all' },
    ...users.map(u => ({ 
      value: String(u.id), 
      label: (
        <span className="flex items-center gap-2">
          <UserAvatar user={u} size={6} className="shrink-0 ring-1 ring-black/10 dark:ring-white/10" /> 
          @{u.username}{u.name ? ` · ${u.name}` : ''}
        </span>
      ),
      searchText: `${u.username || ''} ${u.name || ''} ${u.email || ''}`
    }))
  ];

  return (
    <div className="animate-[fade-in_0.3s_ease-out]">
      
      {unreadCount > 0 && activeTab !== 'inbox' && (
        <div className="mb-4 p-3.5 rounded-2xl bg-accent/10 border border-accent/30 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-accent animate-ping shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-text-primary truncate">
              Tienes {unreadCount} {unreadCount === 1 ? 'alerta sin leer' : 'alertas sin leer'} en tu bandeja admin
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('inbox')}
              className="px-3 py-1.5 rounded-xl bg-accent text-accent-contrast text-xs font-extrabold whitespace-nowrap"
            >
              Ver bandeja
            </button>
            <button
              type="button"
              onClick={() => {
                void markAllNotificationsAsRead?.();
                showToast('Notificaciones marcadas como leídas', 'success');
              }}
              className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/10 text-text-primary text-xs font-bold whitespace-nowrap"
            >
              Marcar leídas
            </button>
          </div>
        </div>
      )}

      {/* Contenedor de Pestañas (Scrollable en móviles) */}
      <div className="flex overflow-x-auto no-scrollbar gap-2 mb-6 snap-x p-1">
        <button
          onClick={() => setActiveTab('inbox')}
          className={`flex-1 min-w-[125px] py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap snap-center ${
            activeTab === 'inbox'
            ? 'bg-accent shadow-lg shadow-accent/20 text-accent-contrast'
            : 'bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10'
          }`}
        >
          <Inbox size={16} />
          <span>Bandeja</span>
          {unreadCount > 0 && (
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'inbox' ? 'bg-black/20 text-inherit' : 'bg-accent text-accent-contrast'}`}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 min-w-[120px] py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap snap-center ${
            activeTab === 'history' 
            ? 'bg-accent shadow-lg shadow-accent/20 text-accent-contrast' 
            : 'bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10'
          }`}
        >
          <History size={16} /> Logs Push
        </button>
        <button
          onClick={() => setActiveTab('send')}
          className={`flex-1 min-w-[130px] py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap snap-center ${
            activeTab === 'send' 
            ? 'bg-accent shadow-lg shadow-accent/20 text-accent-contrast' 
            : 'bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10'
          }`}
        >
          <Send size={16} /> Enviar Nueva
        </button>
        <button
          onClick={() => setActiveTab('cron')}
          className={`flex-1 min-w-[130px] py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap snap-center ${
            activeTab === 'cron' 
            ? 'bg-accent shadow-lg shadow-accent/20 text-accent-contrast' 
            : 'bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10'
          }`}
        >
          <Clock size={16} /> Programadas
        </button>
      </div>

      {/* BANDEJA ADMIN TAB */}
      {activeTab === 'inbox' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInboxFilter('unread')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                  inboxFilter === 'unread' ? 'bg-accent text-accent-contrast' : 'bg-black/5 dark:bg-white/5 text-text-secondary'
                }`}
              >
                Sin leer ({unreadCount})
              </button>
              <button
                type="button"
                onClick={() => setInboxFilter('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                  inboxFilter === 'all' ? 'bg-accent text-accent-contrast' : 'bg-black/5 dark:bg-white/5 text-text-secondary'
                }`}
              >
                Todas ({notifications.length})
              </button>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  void markAllNotificationsAsRead?.();
                  showToast('Todas las notificaciones marcadas como leídas', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-accent/15 text-accent hover:bg-accent/25 text-xs font-extrabold transition-colors whitespace-nowrap"
              >
                <CheckCheck size={14} /> Marcar todas leídas
              </button>
            )}
          </div>

          {visibleInboxItems.length === 0 ? (
            <div className="text-center py-12 bg-black/5 dark:bg-white/5 rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
              <Bell size={32} className="mx-auto mb-2 text-text-muted opacity-60" />
              <p className="text-sm font-bold text-text-primary">
                {inboxFilter === 'unread' ? 'No tienes alertas sin leer' : 'Bandeja vacía'}
              </p>
              <p className="text-xs text-text-secondary mt-1">
                {inboxFilter === 'unread' ? 'Todo revisado por ahora.' : 'Aquí aparecerán avisos de seguridad y alertas del sistema.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleInboxItems.map(item => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!item.is_read) void markNotificationAsRead?.(item.id);
                    setSelectedNotice(item);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (!item.is_read) void markNotificationAsRead?.(item.id);
                      setSelectedNotice(item);
                    }
                  }}
                  className={`p-4 rounded-2xl ring-1 transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    !item.is_read
                      ? 'bg-accent/10 ring-accent/35 hover:bg-accent/15'
                      : 'bg-black/5 dark:bg-white/5 ring-black/5 dark:ring-white/10 hover:bg-black/10 dark:hover:bg-white/10'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {!item.is_read && <span className="w-2 h-2 rounded-full bg-accent shrink-0" />}
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-black/10 dark:bg-white/10 text-text-secondary">
                        {item.type || 'info'}
                      </span>
                      <span className="text-[11px] text-text-muted font-mono">
                        {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-text-primary">{item.title || 'Notificación'}</p>
                    <p className="text-xs text-text-secondary line-clamp-2">{item.message}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!item.is_read && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void markNotificationAsRead?.(item.id);
                        }}
                        title="Marcar como leída"
                        className="p-2 rounded-xl bg-accent/15 text-accent hover:bg-accent/25"
                      >
                        <CheckCircle2 size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void removeNotification?.(item.id);
                      }}
                      title="Eliminar"
                      className="p-2 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500/20"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* HISTORIAL TAB */}
      {activeTab === 'history' && (
        <div className="flex flex-col">
          <div className="flex flex-col gap-4 mb-5">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-3">
                  <h2 className="hidden items-center gap-2 text-xl font-black text-text-primary md:flex">
                    <History size={24} className="text-accent shrink-0" />
                    Historial Push
                  </h2>
                  <button 
                    onClick={() => fetchLogs(true)} 
                    className="p-1.5 rounded-lg bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary hover:bg-black/10 dark:hover:bg-white/10 transition-colors shrink-0"
                    title="Recargar datos"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
                {titleFilter && (
                  <div className="flex items-center gap-2 text-sm text-text-secondary bg-black/5 dark:bg-white/5 px-3 py-1 rounded-full w-fit mt-2">
                    <span>Filtrando por tarea: <strong>{titleFilter}</strong></span>
                    <button onClick={() => setTitleFilter('')} className="hover:text-red-500 transition-colors ml-1">
                      <XCircle size={16} />
                    </button>
                  </div>
                )}
              </div>
              
              <div className="w-full md:w-56 shrink-0">
                <CustomSelect
                  value={statusFilter}
                  onChange={(val) => { setStatusFilter(val); setPage(1); }}
                  options={statusOptions}
                  placeholder="Filtrar por estado"
                />
              </div>
            </div>

            {/* Buscador + Filtro plataforma + KPIs rápidos */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSubmittedSearch(searchInput.trim());
                setPage(1);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar por título, mensaje, @usuario o error..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-bg-primary ring-1 ring-black/10 dark:ring-white/10 text-sm text-text-primary outline-none focus:ring-accent"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setSubmittedSearch('');
                      setPage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-accent text-accent-contrast text-xs font-extrabold whitespace-nowrap shrink-0"
              >
                Buscar logs
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {[
                  { id: 'all', label: 'Todos canales' },
                  { id: 'fcm', label: 'Android (FCM)' },
                  { id: 'webpush', label: 'Web Push' },
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => { setTypeFilter(opt.id); setPage(1); }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                      typeFilter === opt.id
                        ? 'bg-accent text-accent-contrast'
                        : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => { setStatusFilter('all'); setPage(1); }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    statusFilter === 'all' ? 'bg-accent/20 text-accent' : 'bg-black/5 dark:bg-white/5 text-text-secondary'
                  }`}
                >
                  Total: {totalSuccess + totalError}
                </button>
                <button
                  type="button"
                  onClick={() => { setStatusFilter('success'); setPage(1); }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    statusFilter === 'success' ? 'bg-green-500/20 text-green-500' : 'bg-green-500/10 text-green-500/80'
                  }`}
                >
                  Éxitos: {totalSuccess}
                </button>
                <button
                  type="button"
                  onClick={() => { setStatusFilter('error'); setPage(1); }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    statusFilter === 'error' ? 'bg-red-500/20 text-red-500' : 'bg-red-500/10 text-red-500/80'
                  }`}
                >
                  Errores: {totalError}
                </button>
              </div>
            </div>

            <div className="flex gap-2 w-full min-w-0 overflow-x-auto no-scrollbar py-1">
              {[1, 3, 7, 14, 30].map(days => (
                <div
                  key={days}
                  role="button"
                  tabIndex={0}
                  onClick={() => { setTimeRange(days); setPage(1); }}
                  className={"px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ring-1 flex items-center justify-center cursor-pointer " + (timeRange === days ? 'bg-accent text-accent-contrast ring-accent shadow-lg shadow-accent/20' : 'bg-black/5 dark:bg-white/5 ring-black/5 dark:ring-white/10 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10')}
                >
                  {days === 1 ? 'Últimas 24h' : `Últimos ${days} Días`}
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto min-h-[300px]">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-black/5 dark:bg-white/5 text-text-secondary uppercase text-xs">
                <tr>
                  <th className="px-4 py-3 rounded-l-xl">Fecha</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Título</th>
                  <th className="px-4 py-3">Detalle Error</th>
                  <th className="px-4 py-3 rounded-r-xl text-right">Ver</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/10">
                {loadingLogs ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-text-muted">Cargando historial...</td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-text-muted">No hay registros para este filtro.</td>
                  </tr>
                ) : (
                  logs.map(log => (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-4 text-text-secondary">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-4">
                        {log.status === 'success' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-green-500/10 text-green-500 border border-green-500/20">
                            <CheckCircle2 size={14} /> Éxito
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-500 border border-red-500/20">
                            <XCircle size={14} /> Error
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-xs font-mono bg-black/10 dark:bg-white/10 px-2 py-1 rounded-md text-text-secondary">
                          {String(log.type || '').toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-semibold text-text-primary">
                        {log.User ? `@${log.User.username}` : `ID: ${log.user_id}`}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-bold text-text-primary truncate max-w-[220px]">{log.title}</div>
                        <div className="text-xs text-text-secondary truncate max-w-[220px]">{log.body}</div>
                      </td>
                      <td className="px-4 py-4 text-xs text-red-400 font-mono max-w-[240px] truncate" title={log.error_message}>
                        {log.error_message || '-'}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent/15 text-accent text-xs font-bold">
                          <Eye size={13} /> Abrir
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-6 pt-4 border-t border-glass-border">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-2 rounded-lg bg-bg-secondary text-text-secondary disabled:opacity-50 hover:bg-black/10 transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <span className="text-xs sm:text-sm font-bold text-text-secondary">
              Página {page} de {totalPages || 1} ({totalLogs} registros)
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages || totalPages === 0}
              className="p-2 rounded-lg bg-bg-secondary text-text-secondary disabled:opacity-50 hover:bg-black/10 transition-colors"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}

      {/* ENVIAR NUEVA TAB */}
      {activeTab === 'send' && (
        <div className="max-w-2xl mx-auto">
          <h2 className="hidden items-center gap-2 text-xl font-black text-text-primary md:flex">
            <Send size={24} className="text-accent" />
            Redactar Notificación Push
          </h2>
          
          <form onSubmit={handleSendPush} className="flex flex-col gap-5 md:mt-6">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-text-secondary flex items-center gap-2">
                <Users size={16} /> Destinatario
              </label>
              <CustomSelect
                value={formData.target_user_id}
                onChange={val => setFormData({...formData, target_user_id: val})}
                options={userOptions}
                placeholder="Seleccionar destinatario..."
                searchable
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-text-secondary flex items-center gap-2">
                <MessageSquare size={16} /> Título
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={e => setFormData({...formData, title: e.target.value})}
                placeholder="Ej: ¡Nueva Actualización!"
                className="bg-bg-secondary border border-transparent dark:border-white/10 rounded-xl px-4 py-3 text-text-primary focus:ring-2 focus:ring-accent outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-text-secondary flex items-center gap-2">
                <Bell size={16} /> Mensaje
              </label>
              <textarea
                value={formData.message}
                onChange={e => setFormData({...formData, message: e.target.value})}
                placeholder="Escribe el cuerpo de la notificación..."
                rows={3}
                className="bg-bg-secondary border border-transparent dark:border-white/10 rounded-xl px-4 py-3 text-text-primary focus:ring-2 focus:ring-accent outline-none resize-none"
              />
              <p className="text-xs text-text-secondary">Este mensaje puede verse en la pantalla bloqueada. Evita incluir datos privados.</p>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-col">
                <label className="text-sm font-bold text-text-secondary flex items-center gap-2">
                  <Link size={16} /> Enlace al tocar (Opcional)
                </label>
                <span className="text-[11px] text-text-secondary/80 ml-6 mt-0.5">
                  Escribe la ruta interna donde quieres que la app redirija al usuario cuando abra la notificación.
                </span>
              </div>
              <CustomSelect
                value={formData.url}
                onChange={val => setFormData({...formData, url: val})}
                options={[
                  { value: '', label: <span className="font-bold text-text-secondary">Ninguno (No redirigir)</span> },
                  { value: '/', label: <span className="flex items-center gap-2"><Home size={16} /> Hub Principal (Inicio)</span> },
                  { value: '/routines', label: <span className="flex items-center gap-2"><Dumbbell size={16} /> Panel de Entrenamiento</span> },
                  { value: '/progress', label: <span className="flex items-center gap-2"><TrendingUp size={16} /> Gráficas de Progreso</span> },
                  { value: '/social', label: <span className="flex items-center gap-2"><Globe size={16} /> Comunidad y Amigos</span> },
                  { value: '/nutrition', label: <span className="flex items-center gap-2"><Utensils size={16} /> Nutrición</span> },
                  { value: '/profile', label: <span className="flex items-center gap-2"><User size={16} /> Perfil de Usuario</span> },
                  { value: '/challenges', label: <span className="flex items-center gap-2"><Trophy size={16} /> Retos</span> },
                  { value: '/notifications', label: <span className="flex items-center gap-2"><Bell size={16} /> Centro de Notificaciones</span> }
                ]}
                placeholder="Seleccionar destino..."
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="mt-4 flex items-center justify-center gap-2 bg-accent text-bg-secondary font-extrabold py-4 rounded-xl hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-accent/20 disabled:opacity-50"
            >
              {sending ? (
                <div className="w-6 h-6 border-2 border-bg-secondary border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Send size={20} strokeWidth={2.5} />
                  Enviar Notificación {formData.target_user_id === 'ALL' ? 'a Todos' : ''}
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* CRON JOBS TAB */}
      {activeTab === 'cron' && (
        <div>
          <h2 className="hidden items-center gap-2 text-xl font-black text-text-primary md:flex">
            <Clock size={24} className="text-accent" />
            Notificaciones Programadas
          </h2>
          <p className="text-sm text-text-secondary mb-6 ml-1 md:mt-2">
            Estas notificaciones se generan automáticamente en el servidor (Cron Jobs) a las horas indicadas para la zona horaria de cada usuario.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cronJobs.map(job => (
              <div 
                key={job.id} 
                onClick={() => {
                  if (job.pushTitle) {
                    setTitleFilter(job.pushTitle);
                    setActiveTab('history');
                  }
                }}
                className="text-left p-5 bg-black/5 dark:bg-white/5 border border-glass-border rounded-2xl flex flex-col gap-3 hover:bg-black/10 dark:hover:bg-white/10 transition-colors active:scale-[0.98] ring-1 ring-transparent hover:ring-accent/50 cursor-pointer"
              >
                <div className="flex justify-between items-start w-full gap-2">
                  <h3 className="font-bold text-lg text-text-primary flex-1">{job.name}</h3>
                  <div className="flex flex-col gap-2 items-end">
                    <span className="bg-bg-primary dark:bg-bg-secondary shadow-sm text-green-500 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5">
                      <Activity size={14} /> Activo
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTestCron(job.id);
                      }}
                      className="bg-accent text-accent-contrast shadow-md shadow-accent/20 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 hover:scale-105 active:scale-95 transition-all"
                    >
                      <Play size={14} fill="currentColor" /> Probar Tarea
                    </button>
                  </div>
                </div>
                
                <div className="text-sm font-bold text-accent flex flex-col gap-1">
                  <span className="flex items-center gap-1.5"><Clock size={16} /> {job.schedule}</span>
                  <span className="flex items-center gap-1.5 opacity-80"><Activity size={16} /> Frecuencia: {job.frequency || 'Automática'}</span>
                </div>
                
                <p className="text-sm text-text-secondary leading-relaxed mt-1">
                  {job.description}
                </p>

                <div className="flex flex-col gap-1.5 mt-2 bg-black/5 dark:bg-white/5 p-3 rounded-xl border border-transparent dark:border-white/5">
                  <span className="text-[10px] font-bold text-text-secondary uppercase tracking-widest flex items-center gap-1.5">
                    <History size={12} /> Último Envío
                  </span>
                  {job.lastRunAt ? (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-text-primary">
                        {new Date(job.lastRunAt).toLocaleString()}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${job.lastRunStatus === 'success' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                        {job.lastRunStatus === 'success' ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                        {job.lastRunStatus === 'success' ? 'Éxito' : 'Error'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-sm text-text-secondary">Nunca o no registrado</span>
                  )}
                </div>

                <div className="text-xs font-bold text-text-muted mt-2 pt-3 border-t border-glass-border flex items-center gap-1.5 w-full">
                  <Search size={14} /> Toca para ver su historial de envíos
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedLog && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 !pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top,0px)))] sm:p-4 animate-[fade-in_0.2s_ease-out]"
            onClick={() => setSelectedLog(null)}
          >
            <div
              className="bg-bg-primary mt-auto sm:mt-0 w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] shadow-2xl ring-1 ring-white/15 p-5 space-y-4 animate-[slide-up_0.25s_ease-out]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    selectedLog.status === 'success' ? 'bg-green-500/15 text-green-500' : 'bg-red-500/15 text-red-500'
                  }`}>
                    {selectedLog.status === 'success' ? 'Entregado' : 'Error de entrega'}
                  </span>
                  <h3 className="text-lg font-extrabold text-text-primary mt-1 break-words">{selectedLog.title || 'Notificación Push'}</h3>
                  <p className="text-xs text-text-muted font-mono mt-0.5">
                    {new Date(selectedLog.created_at).toLocaleString()} · {String(selectedLog.type || '').toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-primary shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10">
                  <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block mb-1">Destinatario</span>
                  <p className="font-bold text-text-primary">
                    {selectedLog.User ? `@${selectedLog.User.username}` : `Usuario ID #${selectedLog.user_id}`}
                    {selectedLog.User?.email ? ` (${selectedLog.User.email})` : ''}
                  </p>
                </div>
                {selectedLog.body && (
                  <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10">
                    <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block mb-1">Contenido completo</span>
                    <p className="text-text-primary whitespace-pre-wrap break-words">{selectedLog.body}</p>
                  </div>
                )}
                {selectedLog.error_message && (
                  <div className="p-3.5 rounded-2xl bg-red-500/10 ring-1 ring-red-500/30">
                    <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider block mb-1">Detalle del error</span>
                    <p className="text-xs font-mono text-red-400 whitespace-pre-wrap break-words">{selectedLog.error_message}</p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {selectedLog.title && (
                  <button
                    type="button"
                    onClick={() => {
                      setTitleFilter(selectedLog.title);
                      setPage(1);
                      setSelectedLog(null);
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-accent/15 text-accent font-bold text-xs whitespace-nowrap"
                  >
                    Filtrar por este título
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-accent text-accent-contrast font-bold text-xs whitespace-nowrap"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {selectedNotice && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 !pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top,0px)))] sm:p-4 animate-[fade-in_0.2s_ease-out]"
            onClick={() => setSelectedNotice(null)}
          >
            <div
              className="bg-bg-primary mt-auto sm:mt-0 w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] shadow-2xl ring-1 ring-white/15 p-5 space-y-4 animate-[slide-up_0.25s_ease-out]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent/15 text-accent uppercase">
                    {selectedNotice.type || 'info'}
                  </span>
                  <h3 className="text-lg font-extrabold text-text-primary mt-1 break-words">{selectedNotice.title || 'Notificación'}</h3>
                  <p className="text-xs text-text-muted font-mono mt-0.5">
                    {selectedNotice.created_at ? new Date(selectedNotice.created_at).toLocaleString() : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNotice(null)}
                  className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-primary shrink-0"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10">
                <p className="text-sm text-text-primary whitespace-pre-wrap break-words">{selectedNotice.message}</p>
              </div>
              {selectedNotice.data && (
                <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 space-y-1 text-xs">
                  {selectedNotice.data.ipAddress && (
                    <p className="font-mono text-text-secondary">IP: <strong className="text-text-primary">{selectedNotice.data.ipAddress}</strong></p>
                  )}
                  {selectedNotice.data.reason && (
                    <p className="text-text-secondary">Motivo: <strong className="text-text-primary">{selectedNotice.data.reason}</strong></p>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="w-full py-2.5 px-4 rounded-xl bg-accent text-accent-contrast font-bold text-xs"
              >
                Cerrar
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default AdminNotifications;
