import ModalPortal from '../ModalPortal';
import React, { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  ChevronLeftIcon,
  UserPlusIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  PencilIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  LinkIcon,
  ArrowPathIcon,
  ChatBubbleLeftRightIcon } from
'@heroicons/react/24/outline';
import { AlertTriangle, HelpCircle, UserCheck } from 'lucide-react';
import apiClient from '../../services/apiClient';
import AddClientFlow from './AddClientFlow';
import AnamnesisForm from './AnamnesisForm';
import ClientDetailPanel from './ClientDetailPanel';
import TrainerChats from '../TrainerChats';
import TrainerRoutines from './TrainerRoutines';
import TrainerGuideModal from './TrainerGuideModal';
import BugReportModal from '../BugReportModal';
import AdminExercises from '../../pages/AdminExercises';
import CustomSelect from '../CustomSelect';
import UserAvatar from '../UserAvatar';
import { useToast } from '../../hooks/useToast';
import useAppStore from '../../store/useAppStore';

let cachedTrainerClients = null;
try {
  const saved = localStorage.getItem('pfg_trainer_clients');
  if (saved) cachedTrainerClients = JSON.parse(saved);
} catch {
  cachedTrainerClients = null;
}

export default function TrainerPanel({ setView, embeddedSection = null }) {
  const [clients, setClients] = useState(() => cachedTrainerClients || []);
  const [loading, setLoading] = useState(() => !cachedTrainerClients || cachedTrainerClients.length === 0);

  const [showAddFlow, setShowAddFlow] = useState(() => sessionStorage.getItem('trainer_showAddFlow') === 'true');
  const [editingClient, setEditingClient] = useState(() => {
    const saved = sessionStorage.getItem('trainer_editingClient');
    return saved ? JSON.parse(saved) : null;
  });

  const [clientToDetail, setClientToDetail] = useState(() => {
    const saved = sessionStorage.getItem('trainer_clientToDetail');
    return saved ? JSON.parse(saved) : null;
  });

  const [clientToUnlink, setClientToUnlink] = useState(null);
  const [clientToRelink, setClientToRelink] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [adherenceFilter, setAdherenceFilter] = useState('all'); // 'all' | 'alerts' | 'critical' | 'warning' | 'on_track' | 'trained_today' | 'anamnesis_pending'
  const [sortBy, setSortBy] = useState('priority'); // 'priority' | 'recent' | 'name'
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showBugModal, setShowBugModal] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    if (embeddedSection === 'clients') return 'activos';
    if (embeddedSection) return embeddedSection;
    return sessionStorage.getItem('trainer_activeTab') || 'activos';
  });
  const effectiveTab =
    embeddedSection && embeddedSection !== 'clients'
      ? embeddedSection
      : embeddedSection === 'clients' && !['activos', 'antiguos'].includes(activeTab)
      ? 'activos'
      : activeTab;
  const unreadChats = useAppStore(state => state.unreadChats);
  const userProfile = useAppStore(state => state.userProfile);
  const { addToast } = useToast();

  useEffect(() => {
    sessionStorage.setItem('trainer_showAddFlow', showAddFlow);
  }, [showAddFlow]);

  useEffect(() => {
    if (!embeddedSection) {
      sessionStorage.setItem('trainer_activeTab', activeTab);
    }
  }, [activeTab, embeddedSection]);

  useEffect(() => {
    if (editingClient) {
      sessionStorage.setItem('trainer_editingClient', JSON.stringify(editingClient));
    } else {
      sessionStorage.removeItem('trainer_editingClient');
    }
  }, [editingClient]);

  useEffect(() => {
    if (clientToDetail) {
      sessionStorage.setItem('trainer_clientToDetail', JSON.stringify(clientToDetail));
    } else {
      sessionStorage.removeItem('trainer_clientToDetail');
    }
  }, [clientToDetail]);

  const fetchClients = async () => {
    try {
      if (!cachedTrainerClients || cachedTrainerClients.length === 0) {
        setLoading(true);
      }
      const res = await apiClient('/trainer/clients', { method: 'GET' });
      const clientList = Array.isArray(res) ? res : [];
      cachedTrainerClients = clientList;
      setClients(clientList);
      try {
        localStorage.setItem('pfg_trainer_clients', JSON.stringify(clientList));
      } catch {
        // Ignore storage quota errors
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const confirmUnlink = async () => {
    if (!clientToUnlink) return;
    try {
      await apiClient(`/trainer/clients/${clientToUnlink.id}/unlink`, { method: 'PUT' });
      addToast('Cliente dado de baja correctamente', 'success');
      setClientToUnlink(null);
      fetchClients();
    } catch (err) {
      console.error(err);
      addToast('Error al dar de baja', 'error');
    }
  };

  const confirmRelink = async () => {
    if (!clientToRelink) return;
    try {
      await apiClient(`/trainer/clients/${clientToRelink.id}/link`, { method: 'PUT' });
      addToast('Cliente revinculado correctamente', 'success');
      setClientToRelink(null);
      fetchClients();
    } catch (err) {
      console.error(err);
      addToast('Error al revincular', 'error');
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  // Filter logic
  const normalizeStr = (str) => {
    return str ? str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : '';
  };

  const alertStats = React.useMemo(() => {
    const active = clients.filter((c) => c.isActive);
    const critical = active.filter((c) => c.adherenceStatus === 'critical').length;
    const warning = active.filter((c) => c.adherenceStatus === 'warning').length;
    const anamnesisPending = active.filter((c) => !c.isAnamnesisComplete).length;
    const trainedToday = active.filter((c) => c.trainedToday).length;
    const onTrack = active.filter((c) => (c.alerts?.length || 0) === 0).length;
    const anyAlert = active.filter((c) => (c.alerts?.length || 0) > 0).length;
    return { total: active.length, critical, warning, anamnesisPending, trainedToday, onTrack, anyAlert };
  }, [clients]);

  const filteredClients = clients
    .filter((client) => {
      if (activeTab === 'activos' && !client.isActive) return false;
      if (activeTab === 'antiguos' && client.isActive) return false;

      const searchMatch =
        !searchTerm ||
        normalizeStr(client.name).includes(normalizeStr(searchTerm)) ||
        normalizeStr(client.username).includes(normalizeStr(searchTerm));

      let dateMatch = true;
      if (dateFilter !== 'all' && client.createdAt) {
        const clientDate = new Date(client.createdAt);
        const now = new Date();
        clientDate.setHours(0, 0, 0, 0);
        now.setHours(0, 0, 0, 0);

        const diffTime = Math.abs(now - clientDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (dateFilter === 'today') dateMatch = diffDays <= 1;
        if (dateFilter === 'week') dateMatch = diffDays <= 7;
        if (dateFilter === 'month') dateMatch = diffDays <= 30;
      }

      let adherenceMatch = true;
      if (activeTab === 'activos' && adherenceFilter !== 'all') {
        if (adherenceFilter === 'alerts') adherenceMatch = (client.alerts?.length || 0) > 0;
        else if (adherenceFilter === 'critical') adherenceMatch = client.adherenceStatus === 'critical';
        else if (adherenceFilter === 'warning') adherenceMatch = client.adherenceStatus === 'warning';
        else if (adherenceFilter === 'on_track') adherenceMatch = (client.alerts?.length || 0) === 0;
        else if (adherenceFilter === 'trained_today') adherenceMatch = Boolean(client.trainedToday);
        else if (adherenceFilter === 'anamnesis_pending') adherenceMatch = !client.isAnamnesisComplete;
      }

      return searchMatch && dateMatch && adherenceMatch;
    })
    .sort((a, b) => {
      if (activeTab !== 'activos') return 0;
      if (sortBy === 'priority') {
        const rank = { critical: 2, warning: 1, on_track: 0 };
        const diffRank = (rank[b.adherenceStatus] || 0) - (rank[a.adherenceStatus] || 0);
        if (diffRank !== 0) return diffRank;
        const diffDays = (b.daysSinceLastWorkout ?? 999) - (a.daysSinceLastWorkout ?? 999);
        if (diffDays !== 0) return diffDays;
      } else if (sortBy === 'name') {
        return (a.name || '').localeCompare(b.name || '', 'es');
      } else if (sortBy === 'recent') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      return 0;
    });

  const formatLastWorkoutLabel = (client) => {
    if (client.trainedToday) return 'Entrenó hoy';
    if (client.daysSinceLastWorkout == null) return 'Sin entrenos aún';
    if (client.daysSinceLastWorkout === 1) return 'Último: ayer';
    return `Hace ${client.daysSinceLastWorkout} días`;
  };

  const formatDate = (isoString) => {
    if (!isoString) return 'Desconocida';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Desconocida';
    return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  if (showAddFlow) {
    return (
      <AddClientFlow
        onBack={() => {
          setShowAddFlow(false);
          sessionStorage.removeItem('trainer_showAddFlow');
          fetchClients();
        }} />);
  }

  if (editingClient) {
    return (
      <AnamnesisForm
        client={editingClient}
        isEditing={true}
        onFinish={() => {
          setEditingClient(null);
          sessionStorage.removeItem('trainer_editingClient');
          fetchClients();
        }}
        onBack={() => {
          setEditingClient(null);
          sessionStorage.removeItem('trainer_editingClient');
        }} />);
  }

  if (clientToDetail) {
    return (
      <ModalPortal disableSwipeToClose>
        <div className="fixed inset-0 z-[45] bg-bg-primary animate-fade-in-up">
          <ClientDetailPanel
            client={clientToDetail}
            onBack={() => {
              setClientToDetail(null);
              sessionStorage.removeItem('trainer_clientToDetail');
              fetchClients();
            }} />
        </div>
      </ModalPortal>
    );
  }

  return (
    <div id="tutorial-trainer-panel" className="w-full h-full pb-[calc(var(--safe-bottom)+90px)] md:pb-0 animate-fade-in overflow-y-auto flex flex-col">
      <Helmet>
        <title>Panel de Entrenador - Pro Fitness Glass</title>
      </Helmet>

      <div className="px-4 pt-6 pb-28 md:pb-8 md:p-8 max-w-5xl w-full mx-auto flex flex-col flex-1 space-y-6">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6 mb-2">
          <div className="flex items-center justify-between md:justify-start gap-3 flex-wrap">
            {!embeddedSection && (
              <button 
                onClick={() => setView('hub')} 
                className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 text-text-secondary font-bold hover:bg-black/10 dark:hover:bg-white/10 transition-colors w-fit shrink-0"
              >
                <ChevronLeftIcon className="w-5 h-5" />
                Volver al Hub
              </button>
            )}
            <h1 className="hidden md:block text-4xl font-extrabold tracking-tight text-text-primary">
              {embeddedSection === 'chats'
                ? 'Asesorías y Chats'
                : embeddedSection === 'rutinas'
                ? 'Rutinas del Entrenador'
                : embeddedSection === 'ejercicios'
                ? 'Librería de Ejercicios'
                : 'Mis Clientes'}
            </h1>
          </div>
          {userProfile?.role === 'admin' && (
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem('admin_active_tab', 'trainers');
                setView('adminPanel', { section: 'trainers' });
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-accent/15 text-accent border border-accent/25 text-xs sm:text-sm font-bold hover:bg-accent/25 active:scale-95 transition-all w-full md:w-auto whitespace-nowrap"
            >
              <UserCheck size={16} className="shrink-0" />
              <span className="truncate">Otros entrenadores (Admin)</span>
            </button>
          )}
        </div>

        {(!embeddedSection || embeddedSection === 'clients') && (
        <div className="flex flex-row items-center justify-between gap-3 md:gap-4">
          <button
            onClick={() => setShowAddFlow(true)}
            className="flex-1 md:flex-none md:w-auto px-4 md:px-8 py-3.5 flex items-center justify-center gap-2 bg-accent text-bg-primary font-bold rounded-2xl active:scale-95 transition-transform shadow-lg shadow-accent/20">
            <UserPlusIcon className="w-5 h-5 md:w-6 md:h-6 shrink-0" />
            <span className="text-sm md:text-base whitespace-nowrap">Añadir Nuevo Cliente</span>
          </button>
          
          <div className="flex items-center gap-2 justify-end shrink-0">
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="p-3 bg-bg-secondary text-text-primary rounded-xl ring-1 ring-black/5 dark:ring-white/10 border-none hover:bg-accent/15 hover:text-accent transition-colors active:scale-95"
              title="Guía y tutorial del Panel de Entrenador"
              aria-label="Abrir guía del Panel de Entrenador"
            >
              <HelpCircle className="w-6 h-6" />
            </button>
            <button
              onClick={fetchClients}
              disabled={loading}
              className={`p-3 bg-bg-secondary text-text-primary rounded-xl ring-1 ring-black/5 dark:ring-white/10 border-none hover:bg-glass-border/30 transition-colors ${loading ? 'opacity-50 animate-pulse' : 'active:scale-95'}`}
              title="Actualizar datos">
              <ArrowPathIcon className={`w-6 h-6 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        )}

        {effectiveTab !== 'ejercicios' && effectiveTab !== 'rutinas' &&
        <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" />
              <input
              type="text"
              placeholder="Buscar por nombre o usuario..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-bg-secondary ring-1 ring-black/5 dark:ring-white/10 border-none rounded-xl text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all" />
            
            </div>
            <div className="w-full sm:w-48 shrink-0">
              <CustomSelect
              value={dateFilter}
              onChange={setDateFilter}
              options={[
              { value: 'all', label: 'Cualquier fecha' },
              { value: 'today', label: 'Hoy' },
              { value: 'week', label: 'Última semana' },
              { value: 'month', label: 'Último mes' }]
              }
              placeholder="Fecha" />
            
            </div>
          </div>
        }

        {/* Tabs */}
        {(!embeddedSection || embeddedSection === 'clients') && (
        <div className="flex flex-nowrap gap-2 overflow-x-auto hide-scrollbar bg-bg-secondary p-2 rounded-2xl ring-1 ring-black/5 dark:ring-white/10 border-none w-fit max-w-full mx-auto md:mx-0">
          <button
            onClick={() => setActiveTab('activos')}
            className={`shrink-0 whitespace-nowrap py-3 px-5 font-bold rounded-xl transition-all ${effectiveTab === 'activos' ? 'bg-accent text-bg-primary shadow-sm' : 'text-text-secondary hover:text-text-primary hover:bg-glass-border/30'}`}>
            Activos
          </button>
          {!embeddedSection && (
            <button
              onClick={() => setActiveTab('chats')}
              className={`shrink-0 whitespace-nowrap py-3 px-5 font-bold rounded-xl transition-all flex items-center justify-center gap-2 relative ${effectiveTab === 'chats' ? 'bg-accent text-bg-primary shadow-sm' : 'text-text-secondary hover:text-text-primary hover:bg-glass-border/30'}`}>
              <ChatBubbleLeftRightIcon className="w-5 h-5 shrink-0" />
              Asesorías
              {unreadChats > 0 && (
                <span className="absolute top-1 right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-accent shadow-[0_0_8px_rgba(0,0,0,0.5)]"></span>
                </span>
              )}
            </button>
          )}
          <button
            onClick={() => setActiveTab('antiguos')}
            className={`shrink-0 whitespace-nowrap py-3 px-5 font-bold rounded-xl transition-all ${effectiveTab === 'antiguos' ? 'bg-accent text-bg-primary shadow-sm' : 'text-text-secondary hover:text-text-primary hover:bg-glass-border/30'}`}>
            Antiguos Clientes
          </button>
          {!embeddedSection && (
            <>
              <button
                onClick={() => setActiveTab('ejercicios')}
                className={`shrink-0 whitespace-nowrap py-3 px-5 font-bold rounded-xl transition-all ${effectiveTab === 'ejercicios' ? 'bg-accent text-bg-primary shadow-sm' : 'text-text-secondary hover:text-text-primary hover:bg-glass-border/30'}`}>
                Librería Ejercicios
              </button>
              <button
                onClick={() => setActiveTab('rutinas')}
                className={`shrink-0 whitespace-nowrap py-3 px-5 font-bold rounded-xl transition-all ${effectiveTab === 'rutinas' ? 'bg-accent text-bg-primary shadow-sm' : 'text-text-secondary hover:text-text-primary hover:bg-glass-border/30'}`}>
                Mis Rutinas
              </button>
            </>
          )}
        </div>
        )}

        {effectiveTab === 'ejercicios' ?
        <div className="mt-4">
            <AdminExercises isTrainerMode={true} />
        </div> :
        effectiveTab === 'rutinas' ?
        <div className="mt-4">
            <TrainerRoutines activeClients={clients.filter(c => c.isActive)} />
        </div> :
        effectiveTab === 'chats' ?
        <div className="h-[600px] md:h-[600px] mt-4 w-full">
            <TrainerChats
              onClose={() => {
                if (embeddedSection) {
                  setView?.('trainerClients');
                } else {
                  setActiveTab('activos');
                }
              }}
            />
          </div> :
        <>
        {effectiveTab === 'activos' && alertStats.total > 0 && (
          <div className="space-y-3">
            {alertStats.anyAlert > 0 && (
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-600 dark:text-amber-400 mr-1">
                  <AlertTriangle size={15} />
                  Resumen de alertas:
                </span>
                {alertStats.critical > 0 && (
                  <button
                    type="button"
                    onClick={() => setAdherenceFilter((f) => (f === 'critical' ? 'all' : 'critical'))}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all ${
                      adherenceFilter === 'critical'
                        ? 'bg-red-500 text-white'
                        : 'bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/25'
                    }`}
                  >
                    {alertStats.critical} inactivos (+7d)
                  </button>
                )}
                {alertStats.warning > 0 && (
                  <button
                    type="button"
                    onClick={() => setAdherenceFilter((f) => (f === 'warning' ? 'all' : 'warning'))}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all ${
                      adherenceFilter === 'warning'
                        ? 'bg-amber-500 text-white'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25'
                    }`}
                  >
                    {alertStats.warning} en aviso
                  </button>
                )}
                {alertStats.anamnesisPending > 0 && (
                  <button
                    type="button"
                    onClick={() => setAdherenceFilter((f) => (f === 'anamnesis_pending' ? 'all' : 'anamnesis_pending'))}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all ${
                      adherenceFilter === 'anamnesis_pending'
                        ? 'bg-orange-500 text-white'
                        : 'bg-orange-500/15 text-orange-600 dark:text-orange-400 hover:bg-orange-500/25'
                    }`}
                  >
                    {alertStats.anamnesisPending} sin anamnesis
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto overflow-y-hidden hide-scrollbar py-1.5 px-1">
                {[
                  { id: 'all', label: `Todos (${alertStats.total})` },
                  { id: 'alerts', label: `Con alertas (${alertStats.anyAlert})` },
                  { id: 'critical', label: `+7d sin entrenar (${alertStats.critical})` },
                  { id: 'warning', label: `Aviso (${alertStats.warning})` },
                  { id: 'on_track', label: `Al día (${alertStats.onTrack})` },
                  { id: 'trained_today', label: `Hoy (${alertStats.trainedToday})` },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setAdherenceFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all border ${
                      adherenceFilter === chip.id
                        ? 'bg-accent text-accent-contrast border-accent shadow-sm'
                        : 'bg-bg-secondary text-text-secondary border-glass-border hover:text-text-primary'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="w-full sm:w-52 shrink-0">
                <CustomSelect
                  value={sortBy}
                  onChange={setSortBy}
                  options={[
                    { value: 'priority', label: 'Orden: Alertas primero' },
                    { value: 'recent', label: 'Orden: Más recientes' },
                    { value: 'name', label: 'Orden: Nombre A–Z' },
                  ]}
                  placeholder="Ordenar"
                />
              </div>
            </div>
          </div>
        )}

        <div>
          <h2 className="text-xl font-bold text-text-primary mb-4 flex items-center gap-2">
            {effectiveTab === 'activos' ? 'Mis Clientes' : 'Antiguos Clientes'}
            <span className="text-sm font-medium bg-bg-secondary px-2 py-0.5 rounded-lg ring-1 ring-black/5 dark:ring-white/10 border-none">
              {filteredClients.length}
            </span>
          </h2>
          {loading ?
          <div className="flex justify-center p-8">
              <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
            </div> :
          filteredClients.length === 0 ?
          <div className="text-center p-8 glass rounded-2xl ring-1 ring-black/5 dark:ring-white/10 border-none">
              <p className="text-text-secondary">No se han encontrado clientes con esos filtros.</p>
            </div> :

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredClients.map((client) =>
            <div
              key={client.id}
              onClick={() => {
                if (client.isActive) setClientToDetail(client);
              }}
              className={`bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 rounded-3xl flex flex-col justify-between transition-colors shadow-sm ${client.isActive ? 'cursor-pointer hover:shadow-md hover:ring-black/10 dark:hover:ring-white/20' : ''} overflow-hidden`}>
              
                  <div className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <UserAvatar user={client} size={12} className="shrink-0" />
                      <div>
                        <p className="font-bold text-text-primary text-lg">{client.name}</p>
                        <p className="text-sm text-text-secondary mt-0.5 mb-2">@{client.username}</p>
                        
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          <div
                            className={`flex items-center justify-center gap-1 text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-md ring-1 border-none ${
                              client.trainedToday
                                ? 'text-green-500 bg-green-500/10 ring-green-500/20'
                                : client.adherenceStatus === 'critical'
                                ? 'text-red-500 bg-red-500/10 ring-red-500/20'
                                : client.adherenceStatus === 'warning'
                                ? 'text-amber-500 bg-amber-500/10 ring-amber-500/20'
                                : 'text-text-secondary bg-bg-secondary ring-black/5 dark:ring-white/10'
                            }`}
                          >
                            {client.trainedToday && <CheckCircleIcon className="w-3.5 h-3.5" />}
                            <span>{formatLastWorkoutLabel(client)}</span>
                          </div>

                          {client.isActive && client.plannedDaysPerWeek > 0 && (
                            <div className="flex items-center text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-md bg-accent/10 text-accent ring-1 ring-accent/20">
                              {client.workoutsLast7d ?? 0}/{client.plannedDaysPerWeek} sem
                            </div>
                          )}

                          {client.isAnamnesisComplete ? (
                            <div className="flex items-center justify-center gap-1 text-green-500 text-[10px] sm:text-xs font-bold bg-green-500/10 px-2 py-0.5 rounded-md ring-1 ring-green-500/20 border-none">
                              <CheckCircleIcon className="w-3.5 h-3.5" />
                              <span>Anamnesis OK</span>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1 text-orange-400 text-[10px] sm:text-xs font-bold bg-orange-400/10 px-2 py-0.5 rounded-md ring-1 ring-orange-400/20 border-none">
                              <ExclamationCircleIcon className="w-3.5 h-3.5" />
                              <span>Falta Anamnesis</span>
                            </div>
                          )}
                        </div>

                        {client.isActive && client.alerts?.length > 0 && (
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 mb-2">
                            <AlertTriangle size={12} className="shrink-0" />
                            <span className="truncate">{client.alerts[0]}</span>
                          </div>
                        )}

                        {/* Resumen Días Entreno */}
                        {(() => {
                      const todayId = new Date().getDay().toString();
                      const trainingDays = client.anamnesisData?.trainingDays || [];
                      const trainedTodayUnplanned = client.trainedToday && !trainingDays.includes(todayId);

                      const daysToDisplay = [...new Set([...trainingDays, ...(trainedTodayUnplanned ? [todayId] : [])])];

                      if (daysToDisplay.length === 0) return null;

                      return (
                        <div className="flex gap-1 mb-2">
                              {daysToDisplay.
                          sort((a, b) => ['1', '2', '3', '4', '5', '6', '0'].indexOf(a) - ['1', '2', '3', '4', '5', '6', '0'].indexOf(b)).
                          map((d) => {
                            const isUnplanned = trainedTodayUnplanned && d === todayId;
                            return (
                              <span
                                key={d}
                                title={isUnplanned ? "Entrenamiento extra hoy (no planificado)" : "Día planificado"}
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 ${
                                isUnplanned ?
                                'bg-green-500/20 text-green-500 border border-green-500/50 shadow-[0_0_5px_rgba(34,197,94,0.3)] animate-pulse' :
                                'bg-accent/20 text-accent'}`
                                }>
                                
                                      {{ '1': 'L', '2': 'M', '3': 'X', '4': 'J', '5': 'V', '6': 'S', '0': 'D' }[d]}
                                      {isUnplanned && <span>🔥</span>}
                                    </span>);

                          })}
                            </div>);

                    })()}
                        
                        <p className="text-[10px] sm:text-xs text-text-muted">Alta: {formatDate(client.createdAt || client.created_at)}</p>
                      </div>
                    </div>
                  </div>

                  {/* Footer con botones de acción */}
                  <div className="border-t border-glass-border/30 bg-black/5 px-4 py-3 flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                    {client.isActive ?
                <>
                        <button
                    title="Editar Anamnesis"
                    onClick={() => setEditingClient(client)}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-text-secondary hover:text-accent bg-bg-secondary rounded-lg ring-1 ring-black/5 dark:ring-white/10 border-none hover:border-accent/30 transition-all">
                    
                          <PencilIcon className="w-4 h-4" />
                          <span>Anamnesis</span>
                        </button>
                        <button
                    title="Dar de baja"
                    onClick={() => setClientToUnlink(client)}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-text-secondary hover:text-orange-500 bg-bg-secondary rounded-lg ring-1 ring-black/5 dark:ring-white/10 border-none hover:border-orange-500/30 transition-all">
                    
                          <XMarkIcon className="w-4 h-4" />
                          <span>Baja</span>
                        </button>
                      </> :

                <div className="flex items-center justify-between w-full">
                        <span className="text-xs text-text-secondary font-medium mr-2">Dado de baja</span>
                        <button
                    onClick={() => setClientToRelink(client)}
                    className="px-4 py-1.5 text-xs bg-accent/10 text-accent border border-accent/30 font-bold rounded-lg hover:bg-accent/20 transition-colors">
                    
                          Revincular
                        </button>
                      </div>
                }
                  </div>
                </div>
            )}
            </div>
          }
        </div>
        </>
        }
      </div>

      {clientToUnlink && <ModalPortal>
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-bg-primary max-w-sm w-full rounded-3xl ring-1 ring-black/5 dark:ring-white/10 border-none p-6 shadow-2xl relative">
            <button
              onClick={() => setClientToUnlink(null)}
              className="absolute top-4 right-4 p-2 text-text-secondary hover:text-red-500 bg-bg-secondary rounded-full transition-colors">
              
              <XMarkIcon className="w-5 h-5" />
            </button>
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-orange-500/10 text-orange-500 rounded-full flex items-center justify-center mb-2 border border-orange-500/20">
                <XMarkIcon className="w-10 h-10" />
              </div>
              <h3 className="text-2xl font-black text-text-primary">¿Dar de baja?</h3>
              <p className="text-text-secondary text-sm">
                Estás a punto de dar de baja a <strong className="text-text-primary">{clientToUnlink.name}</strong>. Pasará a ser un usuario normal y aparecerá en tus Antiguos Clientes.
              </p>
              <div className="flex gap-3 w-full mt-4">
                <button
                  onClick={() => setClientToUnlink(null)}
                  className="flex-1 py-3 bg-bg-secondary text-text-primary font-bold rounded-xl ring-1 ring-black/5 dark:ring-white/10 border-none hover:bg-glass-border/50 transition-colors">
                  
                  Cancelar
                </button>
                <button
                  onClick={confirmUnlink}
                  className="flex-1 py-3 bg-orange-500 text-white font-bold rounded-xl shadow-lg hover:bg-orange-600 transition-colors">
                  
                  Sí, dar de baja
                </button>
              </div>
            </div>
          </div>
        </div></ModalPortal>
      }

      {clientToRelink && <ModalPortal>
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-bg-primary max-w-sm w-full rounded-3xl ring-1 ring-black/5 dark:ring-white/10 border-none p-6 shadow-2xl relative">
            <button
              onClick={() => setClientToRelink(null)}
              className="absolute top-4 right-4 p-2 text-text-secondary hover:text-red-500 bg-bg-secondary rounded-full transition-colors">
              
              <XMarkIcon className="w-5 h-5" />
            </button>
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-accent/10 text-accent rounded-full flex items-center justify-center mb-2 border border-accent/20">
                <LinkIcon className="w-10 h-10" />
              </div>
              <h3 className="text-2xl font-black text-text-primary">¿Revincular cliente?</h3>
              <p className="text-text-secondary text-sm">
                Estás a punto de volver a añadir a <strong className="text-text-primary">{clientToRelink.name}</strong> a tu lista de clientes activos. ¿Continuar?
              </p>
              <div className="flex gap-3 w-full mt-4">
                <button
                  onClick={() => setClientToRelink(null)}
                  className="flex-1 py-3 bg-bg-secondary text-text-primary font-bold rounded-xl ring-1 ring-black/5 dark:ring-white/10 border-none hover:bg-glass-border/50 transition-colors">
                  
                  Cancelar
                </button>
                <button
                  onClick={confirmRelink}
                  className="flex-1 py-3 bg-accent text-bg-primary font-bold rounded-xl shadow-lg hover:bg-accent/80 transition-colors">
                  
                  Sí, revincular
                </button>
              </div>
            </div>
          </div>
        </div></ModalPortal>
      }

      <TrainerGuideModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        onNavigateTab={(nextTab) => {
          if (embeddedSection && nextTab === 'rutinas') {
            setView?.('trainerRoutines');
          } else if (embeddedSection && nextTab === 'chats') {
            setView?.('trainerChats');
          } else if (embeddedSection && nextTab === 'ejercicios') {
            setView?.('trainerExercises');
          } else {
            setActiveTab(nextTab);
          }
        }}
        onFilterAlerts={() => {
          setActiveTab('activos');
          setAdherenceFilter('alerts');
        }}
        onOpenAddClient={() => setShowAddFlow(true)}
        onOpenBugReport={() => setShowBugModal(true)}
      />
      {showBugModal && <BugReportModal onClose={() => setShowBugModal(false)} />}
    </div>);

}
