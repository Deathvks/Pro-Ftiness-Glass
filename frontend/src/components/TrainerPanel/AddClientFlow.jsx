import React, { useState } from 'react';
import {
  CheckCircleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  ShareIcon,
  UserPlusIcon,
} from '@heroicons/react/24/outline';
import apiClient from '../../services/apiClient';
import AnamnesisForm from './AnamnesisForm';
import UserAvatar from '../UserAvatar';
import { useToast } from '../../hooks/useToast';

const copyTextSafely = async (text) => {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
};

export default function AddClientFlow({ onBack }) {
  const [mode, setMode] = useState('create'); // 'create' | 'link'
  const [step, setStep] = useState('form'); // 'form' | 'credentials' | 'anamnesis'
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const { addToast } = useToast();

  const [formData, setFormData] = useState({
    name: '',
    surname1: '',
    surname2: '',
  });

  const [createdClient, setCreatedClient] = useState(null);
  const [tempPassword, setTempPassword] = useState('123456');

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.surname1.trim() || !formData.surname2.trim()) {
      addToast('Por favor, rellena todos los campos (nombre y apellidos).', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient('/trainer/clients', { method: 'POST', body: formData });
      setCreatedClient(res.client);
      setTempPassword(res.tempPassword || '123456');
      setStep('credentials');
      addToast('Cliente creado con éxito', 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Error al crear el cliente', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fillRandomData = () => {
    const names = ['Carlos', 'María', 'Alejandro', 'Lucía', 'Javier', 'Carmen', 'Daniel', 'Laura'];
    const surnames = ['García', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Ruiz'];

    const randomName = names[Math.floor(Math.random() * names.length)];
    const randomSurname1 = surnames[Math.floor(Math.random() * surnames.length)];
    const randomSurname2 = surnames[Math.floor(Math.random() * surnames.length)];

    setFormData({
      name: randomName,
      surname1: randomSurname1,
      surname2: randomSurname2,
    });
  };

  const handleSearch = async (query = '') => {
    setSearchQuery(query);
    if (query.length > 0 && query.length < 3) {
      return;
    }

    setIsSearching(true);
    try {
      const results = await apiClient(`/trainer/users/search?q=${encodeURIComponent(query)}`, { method: 'GET' });
      setSearchResults(results);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  React.useEffect(() => {
    if (mode === 'link' && searchResults.length === 0) {
      handleSearch('');
    }
  }, [mode]);

  const handleLink = async (user) => {
    try {
      await apiClient(`/trainer/clients/${user.id}/link`, { method: 'PUT' });
      addToast('Usuario vinculado con éxito', 'success');
      setCreatedClient(user);
      setStep('anamnesis');
    } catch (err) {
      addToast(err.response?.data?.error || 'Error al vincular el usuario', 'error');
    }
  };

  const buildShareMessage = () => {
    if (!createdClient) return '';
    const firstName = createdClient.name?.split(' ')[0] || createdClient.name;
    return [
      `¡Hola ${firstName}! Ya tienes tu cuenta lista en Pro Fitness Glass 💪`,
      '',
      `Usuario: ${createdClient.username}`,
      `Contraseña temporal: ${tempPassword}`,
      '',
      'Entra e inicia sesión (te pedirá cambiar la contraseña al acceder): https://profitnessglass.com/login',
    ].join('\n');
  };

  const handleCopy = async (field, value) => {
    const ok = await copyTextSafely(value);
    if (ok) {
      setCopiedField(field);
      addToast('Copiado al portapapeles', 'success');
      setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 2200);
    } else {
      addToast('No se pudo copiar automáticamente', 'error');
    }
  };

  const handleShare = async () => {
    const text = buildShareMessage();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Acceso a Pro Fitness Glass',
          text,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    await handleCopy('all', text);
  };

  if (step === 'anamnesis' && createdClient) {
    return <AnamnesisForm client={createdClient} onFinish={onBack} />;
  }

  if (step === 'credentials' && createdClient) {
    const fullMessage = buildShareMessage();
    return (
      <div className="w-full h-full pb-[calc(var(--safe-bottom)+90px)] md:pb-8 animate-fade-in overflow-y-auto">
        <div className="px-4 pt-6 pb-28 md:pb-8 md:p-8 max-w-lg w-full mx-auto space-y-6">
          <div className="bg-bg-primary/60 backdrop-blur-md rounded-3xl p-5 sm:p-8 border border-glass-border shadow-2xl space-y-6">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
                <CheckCircleIcon className="w-8 h-8" />
              </div>
              <h1 className="text-2xl font-black text-text-primary">¡Cliente creado!</h1>
              <p className="text-sm text-text-secondary">
                Comparte estas credenciales con <strong className="text-text-primary">{createdClient.name}</strong> para que acceda a su cuenta.
              </p>
            </div>

            <div className="space-y-3">
              {/* Usuario */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-bg-secondary border border-glass-border">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Usuario</p>
                  <p className="text-base sm:text-lg font-black text-text-primary truncate font-mono">
                    {createdClient.username}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('username', createdClient.username)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border text-xs font-bold text-text-primary hover:border-accent/40 active:scale-95 transition-all"
                >
                  {copiedField === 'username' ? (
                    <>
                      <ClipboardDocumentCheckIcon className="w-4 h-4 text-emerald-500" />
                      <span className="text-emerald-500">Copiado</span>
                    </>
                  ) : (
                    <>
                      <ClipboardDocumentIcon className="w-4 h-4" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>

              {/* Contraseña */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-bg-secondary border border-glass-border">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Contraseña temporal</p>
                  <p className="text-base sm:text-lg font-black text-text-primary truncate font-mono">{tempPassword}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('password', tempPassword)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-glass-border text-xs font-bold text-text-primary hover:border-accent/40 active:scale-95 transition-all"
                >
                  {copiedField === 'password' ? (
                    <>
                      <ClipboardDocumentCheckIcon className="w-4 h-4 text-emerald-500" />
                      <span className="text-emerald-500">Copiado</span>
                    </>
                  ) : (
                    <>
                      <ClipboardDocumentIcon className="w-4 h-4" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>

              {/* Vista previa mensaje completo */}
              <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-glass-border space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">Mensaje listo para enviar</p>
                <pre className="text-xs text-text-secondary whitespace-pre-wrap font-sans leading-relaxed">
                  {fullMessage}
                </pre>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleCopy('all', fullMessage)}
                className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-accent/15 text-accent border border-accent/30 font-bold text-sm hover:bg-accent/20 active:scale-95 transition-all"
              >
                {copiedField === 'all' ? (
                  <>
                    <ClipboardDocumentCheckIcon className="w-5 h-5 text-emerald-500" />
                    <span>¡Mensaje copiado!</span>
                  </>
                ) : (
                  <>
                    <ClipboardDocumentIcon className="w-5 h-5" />
                    <span>Copiar todo</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-bg-secondary border border-glass-border text-text-primary font-bold text-sm hover:border-accent/40 active:scale-95 transition-all"
              >
                <ShareIcon className="w-5 h-5" />
                <span>Compartir</span>
              </button>
            </div>

            <div className="pt-2 border-t border-glass-border space-y-2.5">
              <button
                type="button"
                onClick={() => setStep('anamnesis')}
                className="w-full py-3.5 px-4 bg-accent text-accent-contrast font-extrabold rounded-2xl shadow-lg shadow-accent/20 active:scale-95 transition-all"
              >
                Continuar al cuestionario inicial
              </button>
              <button
                type="button"
                onClick={onBack}
                className="w-full py-2.5 px-4 text-xs sm:text-sm font-bold text-text-secondary hover:text-text-primary transition-colors"
              >
                Ir al panel y completar después
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full pb-[calc(var(--safe-bottom)+90px)] md:pb-0 animate-fade-in overflow-y-auto flex flex-col">
      <div className="px-4 pt-6 pb-28 md:pb-8 md:p-8 max-w-lg w-full mx-auto flex flex-col flex-1 space-y-6 md:space-y-8">
        {/* CABECERA */}
        <div className="flex items-center w-full mb-4 md:mb-8">
          <button
            onClick={onBack}
            className="w-10 h-10 shrink-0 rounded-full bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 flex items-center justify-center text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            <ChevronLeftIcon className="w-5 h-5" />
          </button>

          <h1 className="flex-1 text-2xl md:text-3xl font-extrabold tracking-tight text-text-primary text-center">
            Nuevo Cliente
          </h1>

          <div className="w-10 shrink-0"></div>
        </div>

        {/* CONTENEDOR CENTRAL DEL FORMULARIO */}
        <div className="w-full flex flex-col">
          <div className="bg-bg-primary/50 backdrop-blur-md rounded-3xl p-5 sm:p-8 border border-glass-border shadow-2xl shadow-black/5 dark:shadow-white/5 relative overflow-hidden">
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-accent/20 rounded-full blur-[50px] pointer-events-none"></div>

            {/* Pestañas Crear / Vincular */}
            <div className="flex gap-2 bg-bg-secondary p-1.5 rounded-[20px] border border-glass-border mb-8 relative z-10">
              <button
                onClick={() => setMode('create')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-2 font-bold rounded-2xl transition-all ${
                  mode === 'create'
                    ? 'bg-accent text-bg-primary shadow-md'
                    : 'text-text-secondary hover:text-text-primary hover:bg-glass-border/30'
                }`}
              >
                <UserPlusIcon className="w-5 h-5 shrink-0" />
                <span className="hidden sm:inline whitespace-nowrap">Crear Nuevo</span>
                <span className="sm:hidden">Crear</span>
              </button>
              <button
                onClick={() => setMode('link')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-2 font-bold rounded-2xl transition-all ${
                  mode === 'link'
                    ? 'bg-accent text-bg-primary shadow-md'
                    : 'text-text-secondary hover:text-text-primary hover:bg-glass-border/30'
                }`}
              >
                <LinkIcon className="w-5 h-5 shrink-0" />
                <span className="hidden sm:inline whitespace-nowrap">Vincular Existente</span>
                <span className="sm:hidden">Vincular</span>
              </button>
            </div>

            <div className="relative z-10">
              {mode === 'create' ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between mb-6 gap-4">
                    <p className="text-text-secondary text-sm flex-1">
                      El usuario se generará automáticamente y la contraseña inicial será <strong>123456</strong>. Al crearlo podrás copiar sus credenciales.
                    </p>
                    <button
                      type="button"
                      onClick={fillRandomData}
                      className="text-xs px-4 py-2 bg-accent text-bg-primary rounded-xl font-bold hover:scale-105 active:scale-95 transition-all shadow-lg shadow-accent/20 shrink-0 w-fit self-start"
                    >
                      Datos de Prueba
                    </button>
                  </div>

                  <form onSubmit={handleCreate} className="space-y-4" noValidate>
                    <div>
                      <label className="block text-sm font-bold text-text-secondary mb-1.5 ml-1">Nombre</label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full p-3.5 bg-bg-secondary border border-glass-border rounded-xl text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all shadow-inner"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-text-secondary mb-1.5 ml-1">Primer Apellido</label>
                      <input
                        type="text"
                        value={formData.surname1}
                        onChange={(e) => setFormData({ ...formData, surname1: e.target.value })}
                        className="w-full p-3.5 bg-bg-secondary border border-glass-border rounded-xl text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all shadow-inner"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-text-secondary mb-1.5 ml-1">Segundo Apellido</label>
                      <input
                        type="text"
                        value={formData.surname2}
                        onChange={(e) => setFormData({ ...formData, surname2: e.target.value })}
                        className="w-full p-3.5 bg-bg-secondary border border-glass-border rounded-xl text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all shadow-inner"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full mt-6 flex items-center justify-center gap-2 p-4 bg-accent text-bg-primary font-extrabold rounded-2xl active:scale-95 transition-all disabled:opacity-50 shadow-xl shadow-accent/20 hover:shadow-accent/40"
                    >
                      {loading ? 'Creando...' : 'Crear y Ver Credenciales'}
                      {!loading && <CheckIcon className="w-5 h-5 stroke-2" />}
                    </button>
                  </form>
                </>
              ) : (
                <div className="space-y-4">
                  <p className="text-text-secondary text-sm">
                    Busca un usuario existente en la plataforma por su nombre, usuario o email para vincularlo a tu equipo.
                  </p>

                  <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" />
                    <input
                      type="text"
                      placeholder="Escribe al menos 3 letras..."
                      value={searchQuery}
                      onChange={(e) => handleSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-bg-secondary border border-glass-border rounded-xl text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all"
                    />
                  </div>

                  <div className="mt-4">
                    {isSearching ? (
                      <div className="flex justify-center p-4">
                        <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    ) : searchResults.length > 0 ? (
                      <div className="space-y-2">
                        {searchResults.map((user) => (
                          <div
                            key={user.id}
                            className="p-3 glass rounded-xl border border-glass-border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
                          >
                            <div className="flex items-center gap-4">
                              <UserAvatar user={user} size={10} className="shrink-0" />
                              <div>
                                <p className="font-bold text-text-primary">{user.name}</p>
                                <p className="text-sm text-text-secondary">@{user.username}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleLink(user)}
                              className="w-full sm:w-auto px-4 py-2 bg-accent/10 text-accent border border-accent/30 font-bold rounded-xl hover:bg-accent hover:text-bg-primary transition-all active:scale-95"
                            >
                              Vincular
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : searchQuery.length > 0 && searchQuery.length < 3 ? (
                      <p className="text-text-secondary text-sm text-center p-4 glass rounded-xl">
                        Escribe al menos 3 letras para buscar...
                      </p>
                    ) : (
                      <p className="text-text-secondary text-sm text-center p-4 glass rounded-xl">
                        No hay usuarios disponibles en este momento.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
