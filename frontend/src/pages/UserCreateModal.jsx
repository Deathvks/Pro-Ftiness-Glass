import React, { useState } from 'react';
import ModalPortal from '../components/ModalPortal';
import { UserPlus } from 'lucide-react';
import { LiquidGlassCloseButton } from '../components/LiquidGlassBackButton';
import Spinner from '../components/Spinner';
import CustomSelect from '../components/CustomSelect';
import { useToast } from '../hooks/useToast';

const UserCreateModal = ({ onSave, onCancel, isLoading }) => {
    const { addToast } = useToast();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        role: 'user',
    });
    const [errors, setErrors] = useState({});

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
            nextErrors.name = 'El nombre completo es obligatorio.';
        }
        if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) {
            nextErrors.email = 'Introduce un correo electrónico válido.';
        }
        if (!formData.password || formData.password.length < 6) {
            nextErrors.password = 'La contraseña debe tener al menos 6 caracteres.';
        }
        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            addToast(Object.values(nextErrors)[0], 'error');
            return;
        }
        setErrors({});
        onSave({ ...formData, name: formData.name.trim(), email: formData.email.trim() });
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
                            <UserPlus className="text-accent" size={20} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-xl font-black text-text-primary">Añadir Usuario</h3>
                    </div>
                    <LiquidGlassCloseButton onClick={onCancel} />
                    </div>
                </div>

                <div className="p-6 overflow-y-auto custom-scrollbar">
                    <form id="createUserForm" noValidate onSubmit={handleSaveClick} className="flex flex-col gap-5">
                        <div>
                            <label htmlFor="name" className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Nombre Completo</label>
                            <input id="name" name="name" type="text" placeholder="Ej. Juan Pérez" value={formData.name} onChange={(e) => handleChange('name', e.target.value)} className={baseInputClasses} />
                            {errors.name && <p className="text-xs font-bold text-red mt-1.5 ml-1">{errors.name}</p>}
                        </div>
                        <div>
                            <label htmlFor="email" className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Correo Electrónico</label>
                            <input id="email" name="email" type="email" placeholder="juan@ejemplo.com" value={formData.email} onChange={(e) => handleChange('email', e.target.value)} className={baseInputClasses} />
                            {errors.email && <p className="text-xs font-bold text-red mt-1.5 ml-1">{errors.email}</p>}
                        </div>
                        <div>
                            <label htmlFor="password" className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Contraseña Inicial</label>
                            <input id="password" name="password" type="password" placeholder="Mínimo 6 caracteres" value={formData.password} onChange={(e) => handleChange('password', e.target.value)} className={baseInputClasses} />
                            {errors.password && <p className="text-xs font-bold text-red mt-1.5 ml-1">{errors.password}</p>}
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
                        form="createUserForm"
                        disabled={isLoading}
                        className="w-full flex items-center justify-center gap-2 p-4 rounded-[20px] bg-accent text-accent-contrast font-bold text-lg hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-accent/20 disabled:opacity-70 disabled:hover:scale-100"
                    >
                        {isLoading ? <Spinner className="w-6 h-6" /> : 'Crear Usuario'}
                    </button>
                </div>
            </div>
        </div>
        </ModalPortal>
    );
};

export default UserCreateModal;