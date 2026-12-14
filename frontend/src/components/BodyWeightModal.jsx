import ModalPortal from './ModalPortal';
/* frontend/src/components/BodyWeightModal.jsx */
import React, { useState, useEffect } from 'react';
import useModalLock from '../hooks/useModalLock';
import { useToast } from '../hooks/useToast';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';

const BodyWeightModal = ({ onSave, onClose, existingLog }) => {

  // --- Bloquear scroll del fondo y swipe entre páginas ---
  useModalLock();
  const { addToast } = useToast();

  const [weight, setWeight] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (existingLog) {
      setWeight(existingLog.weight_kg);
    }
  }, [existingLog]);

  const handleSaveClick = () => {
    // Aseguramos que el valor se parsee correctamente, reemplazando comas por puntos.
    const newWeight = parseFloat(String(weight).replace(',', '.'));

    if (!isNaN(newWeight) && newWeight > 0) {
      setError('');
      onSave({ weight: newWeight });
      onClose();
    } else {
      const msg = 'Por favor, introduce un peso válido.';
      setError(msg);
      addToast(msg, 'error');
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    handleSaveClick();
  };

  return <ModalPortal>
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.3s_ease-out]"
      onClick={onClose}>
      
      <div
        className="relative w-full max-w-md p-8 mt-auto sm:mt-0 pb-[calc(2rem+var(--safe-bottom))] sm:pb-8 sm:m-4 bg-bg-primary rounded-t-[32px] rounded-b-none sm:rounded-2xl border border-glass-border shadow-2xl animate-[slide-up_0.3s_ease-out] sm:animate-[scale-in_0.3s_ease-out]"
        onClick={(e) => e.stopPropagation()}>

        {/* Drag handle for mobile */}
        <div className="w-12 h-1.5 bg-black/10 dark:bg-white/20 rounded-full mx-auto mb-4 sm:hidden shrink-0" />
        
        <LiquidGlassCloseButton onClick={onClose} ariaLabel="Cerrar" className="absolute top-4 right-4" />

        <h3 className="text-xl font-bold text-text-primary text-center mb-4">
          {existingLog ? 'Editar Peso de Hoy' : 'Registrar Peso Corporal'}
        </h3>

        <form noValidate onSubmit={handleFormSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="weight-input" className="block text-sm font-medium text-text-secondary mb-2 text-center">
              Peso (kg)
            </label>
            <input
              id="weight-input"
              type="text"
              inputMode="decimal"
              value={weight}
              onChange={(e) => {
                setWeight(e.target.value.replace(',', '.'));
                if (error) setError('');
              }}
              className={`w-full text-center bg-bg-secondary border ${error ? 'border-red-500' : 'border-glass-border'} rounded-xl px-4 py-3 text-text-primary focus:border-accent focus:ring-accent/50 focus:ring-2 outline-none transition placeholder-text-tertiary`}
              placeholder="Ej: 80.5"
              autoFocus />
            {error && <p className="text-red-500 text-sm text-center mt-2 font-medium">{error}</p>}
          </div>
          <button
            type="submit"
            className="w-full mt-2 py-3 rounded-xl bg-accent text-bg-secondary font-bold shadow-lg shadow-accent/20 transition hover:scale-[1.02] active:scale-[0.98]">
            
            Guardar Registro
          </button>
        </form>
      </div>
    </div></ModalPortal>;

};

export default BodyWeightModal;