/* frontend/src/pages/UserEditModal.jsx */
import React, { useState } from 'react';
import ModalPortal from '../components/ModalPortal';
import { UserCog, Camera, Trash2 } from 'lucide-react';
import { LiquidGlassCloseButton } from '../components/LiquidGlassBackButton';
import Spinner from '../components/Spinner';
import CustomSelect from '../components/CustomSelect';
import UserAvatar from '../components/UserAvatar';
import { useToast } from '../hooks/useToast';

const UserEditModal = ({ user, onSave, onCancel, isLoading, onEditPhoto, onRemovePhoto }) => {
  const { addToast } = useToast();
  const [formData, setFormData] = useState({
    name: user.name || '',
    email: user.email || '',
    role: user.role || 'user',
    level: user.level || 1,
  });
  const [errors, setErrors] = useState({});

  const isTrainer = user.role === 'trainer' || user.role === 'entrenador';

  const handleChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleSaveClick = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!formData.name.trim()) {
      nextErrors.name = 'El nombre es obligatorio.';
    }
    if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) {
      nextErrors.email = 'Introduce un correo electrónico válido.';
    }
    const parsedLevel = parseInt(formData.level, 10);
    if (isNaN(parsedLevel) || parsedLevel < 1) {
      nextErrors.level = 'El nivel debe ser al menos 1.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      addToast(Object.values(nextErrors)[0], 'error');
      return;
    }
    setErrors({});
    const dataToSave = { ...formData, name: formData.name.trim(), email: formData.email.trim(), level: parsedLevel };
    onSave(user.id, dataToSave);
  };
  
  const baseInputClasses = "w-full bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-xl px-4 py-3.5 text-text-primary focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all placeholder:text-text-muted";
  
  const roleOptions = [
    { value: 'user', label: 'Usuario' },
    { value: 'trainer', label: 'Entrenador' },
    { value: 'admin', label: 'Admin' },
  ];

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/60 backdrop-blur-sm animate-[fade-in_0.3s_ease-out]"
        onClick={onCancel}
      >
        <div
          className="w-full max-w-md bg-bg-primary rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl flex flex-col relative mt-auto sm:mt-0 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] sm:pb-0 max-h-[90vh] sm:max-h-full border border-black/5 dark:border-white/5 animate-[slide-up_0.3s_ease-out] sm:animate-[scale-in_0.3s_ease-out]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-col p-6 pt-4 pb-2 border-b border-black/5 dark:border-white/5 shrink-0">
            <div className="w-12 h-1.5 bg-black/10 dark:bg-white/20 rounded-full mx-auto mb-4 sm:hidden shrink-0" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-accent/20 flex items-center justify-center">
                  <UserCog className="text-accent" size={20} strokeWidth={2.5} />
                </div>
                <h3 className="text-xl font-black text-text-primary">Editar Usuario</h3>
              </div>
              <LiquidGlassCloseButton onClick={onCancel} />
            </div>
          </div>

          <div className="p-6 overflow-y-auto custom-scrollbar">
            {/* Seccion de foto de perfil: UNICAMENTE para entrenadores */}
            {isTrainer && (
              <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 mb-5">
                <div className="relative mb-3 group">
                  <UserAvatar user={user} size={16} className="shadow-md ring-2 ring-orange-500/30" />
                  <button
                    type="button"
                    onClick={() => onEditPhoto?.(user)}
                    className="absolute -bottom-1 -right-1 p-2 rounded-full bg-accent text-accent-contrast shadow-lg hover:scale-110 active:scale-95 transition-all"
                    title="Cambiar foto de perfil"
                  >
                    <Camera size={14} />
                  </button>
                </div>
                <div className="text-center mb-2">
                  <span className="text-xs font-black uppercase tracking-wider text-orange-500 bg-orange-500/10 px-2.5 py-0.5 rounded-full ring-1 ring-orange-500/20">
                    Entrenador
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  <button
                    type="button"
                    onClick={() => onEditPhoto?.(user)}
                    className="text-xs font-bold text-accent bg-accent/10 hover:bg-accent/20 px-3.5 py-2 rounded-xl transition-all active:scale-95 flex items-center gap-1.5"
                  >
                    <Camera size={14} />
                    Cambiar foto
                  </button>
                  {user.profile_image_url && (
                    <button
                      type="button"
                      onClick={() => onRemovePhoto?.(user)}
                      className="text-xs font-bold text-red bg-red/10 hover:bg-red/20 px-3.5 py-2 rounded-xl transition-all active:scale-95 flex items-center gap-1.5"
                    >
                      <Trash2 size={14} />
                      Eliminar foto
                    </button>
                  )}
                </div>
              </div>
            )}

            <form id="editUserForm" noValidate onSubmit={handleSaveClick} className="flex flex-col gap-5">
              <div>
                <label htmlFor="name" className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Nombre Completo</label>
                <input id="name" name="name" type="text" value={formData.name} onChange={(e) => handleChange('name', e.target.value)} className={baseInputClasses} />
                {errors.name && <p className="text-xs font-bold text-red mt-1.5 ml-1">{errors.name}</p>}
              </div>
              <div>
                <label htmlFor="email" className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Correo Electrónico</label>
                <input id="email" name="email" type="email" value={formData.email} onChange={(e) => handleChange('email', e.target.value)} className={baseInputClasses} />
                {errors.email && <p className="text-xs font-bold text-red mt-1.5 ml-1">{errors.email}</p>}
              </div>
              <div>
                <label htmlFor="level" className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Nivel</label>
                <input id="level" name="level" type="text" inputMode="numeric" value={formData.level} onChange={(e) => handleChange('level', e.target.value.replace(/[^0-9]/g, ''))} className={baseInputClasses} />
                {errors.level && <p className="text-xs font-bold text-red mt-1.5 ml-1">{errors.level}</p>}
                <p className="text-[10px] text-text-muted mt-2 ml-1 font-medium">Si cambias el nivel, la experiencia se ajustará automáticamente.</p>
              </div>
              <div>
                <label htmlFor="role" className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Rol en el Sistema</label>
                <CustomSelect
                  value={formData.role}
                  onChange={(value) => handleChange('role', value)}
                  options={roleOptions}
                  placeholder="Seleccionar rol"
                />
              </div>
            </form>
          </div>
          
          <div className="p-6 pt-2 bg-bg-primary border-t border-black/5 dark:border-white/5">
            <button
              type="submit"
              form="editUserForm"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 p-4 rounded-[20px] bg-accent text-accent-contrast font-bold text-lg hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-accent/20 disabled:opacity-70 disabled:hover:scale-100"
            >
              {isLoading ? <Spinner className="w-6 h-6" /> : 'Guardar Cambios'}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};

export default UserEditModal;
