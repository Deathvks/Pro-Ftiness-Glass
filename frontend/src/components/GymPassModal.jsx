/* frontend/src/components/GymPassModal.jsx */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';
import { Html5Qrcode } from 'html5-qrcode';
import {
  FaCamera,
  FaImage,
  FaExpand,
  FaPlus,
  FaQrcode,
  FaTrash,
  FaFont,
  FaXmark,
  FaArrowLeft,
  FaCircleInfo,
} from 'react-icons/fa6';
import ModalPortal from './ModalPortal';
import GlassCard from './GlassCard';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import ConfirmationModal from './ConfirmationModal';
import { useToast } from '../hooks/useToast';
import {
  compressImageToDataUrl,
  getJsBarcodeFormat,
  loadGymPasses,
  mapHtml5FormatToPassFormat,
  saveGymPasses,
} from '../utils/gymPassStorage';

const BarcodeSvg = ({ value, format, className = '' }) => {
  const svgRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: getJsBarcodeFormat(format),
        background: '#ffffff',
        lineColor: '#000000',
        width: 2.2,
        height: 86,
        displayValue: true,
        fontSize: 15,
        margin: 12,
      });
    } catch {
      try {
        JsBarcode(svgRef.current, value, {
          format: 'CODE128',
          background: '#ffffff',
          lineColor: '#000000',
          width: 2.2,
          height: 86,
          displayValue: true,
          fontSize: 15,
          margin: 12,
        });
      } catch {
        setFailed(true);
      }
    }
  }, [value, format]);

  if (failed) {
    return (
      <div className="p-4 text-center text-sm text-neutral-700 font-semibold">
        {value}
      </div>
    );
  }
  return <svg ref={svgRef} className={`w-full max-w-[320px] h-auto ${className}`} />;
};

const PassGraphic = ({ pass, large = false }) => {
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!pass || pass.format !== 'qr' || !pass.value) {
      setQrUrl('');
      return undefined;
    }
    QRCode.toDataURL(pass.value, {
      width: large ? 760 : 520,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [pass, large]);

  if (!pass) return null;

  if (pass.format === 'qr') {
    return qrUrl ? (
      <img
        src={qrUrl}
        alt={`QR de ${pass.name}`}
        className={`${large ? 'w-72 h-72 sm:w-80 sm:h-80' : 'w-56 h-56 sm:w-64 sm:h-64'} object-contain mx-auto`}
        style={{ imageRendering: 'pixelated' }}
      />
    ) : (
      <div className="h-56 flex items-center justify-center text-xs text-neutral-500">
        Generando QR...
      </div>
    );
  }

  if (pass.format === 'image' && pass.imageDataUrl) {
    return (
      <img
        src={pass.imageDataUrl}
        alt={`Pase de ${pass.name}`}
        className={`${large ? 'max-h-[62vh]' : 'max-h-60'} w-auto max-w-full object-contain mx-auto rounded-lg`}
      />
    );
  }

  return (
    <div className="flex flex-col items-center justify-center w-full py-2">
      <BarcodeSvg value={pass.value} format={pass.format} />
    </div>
  );
};

export default function GymPassModal({ isOpen, onClose, userId, onPassesChange }) {
  const { addToast } = useToast();
  const fileInputRef = useRef(null);
  const scannerRef = useRef(null);
  const scannerId = 'gym-pass-camera-scanner';

  const [passes, setPasses] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [mode, setMode] = useState('view'); // 'view' | 'add' | 'scan' | 'manual'
  const [fullscreenPass, setFullscreenPass] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [passName, setPassName] = useState('');
  const [manualValue, setManualValue] = useState('');
  const [manualFormat, setManualFormat] = useState('qr');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const loaded = loadGymPasses(userId);
    setPasses(loaded);
    setSelectedId(loaded[0]?.id || null);
    setMode(loaded.length > 0 ? 'view' : 'add');
  }, [isOpen, userId]);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {}
      try {
        scannerRef.current.clear();
      } catch {}
      scannerRef.current = null;
    }
  };

  useEffect(() => {
    if (mode !== 'scan' || !isOpen) {
      void stopCamera();
      return undefined;
    }
    let cancelled = false;
    const start = async () => {
      try {
        const instance = new Html5Qrcode(scannerId, false);
        scannerRef.current = instance;
        await instance.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          async (decodedText, decodedResult) => {
            if (cancelled) return;
            const rawFormat = decodedResult?.result?.format?.formatName || 'QR_CODE';
            const detectedFormat = mapHtml5FormatToPassFormat(rawFormat);
            await stopCamera();
            persistNewPass({
              name: passName.trim() || 'Mi Gimnasio',
              value: decodedText.trim(),
              format: detectedFormat,
            });
          },
          () => {}
        );
      } catch {
        addToast('No se pudo abrir la cámara. Puedes subir una captura o escribir el código.', 'error');
        setMode('add');
      }
    };
    const t = setTimeout(start, 180);
    return () => {
      cancelled = true;
      clearTimeout(t);
      void stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, isOpen]);

  const persistNewPass = ({ name, value = '', format = 'qr', imageDataUrl = null }) => {
    const newPass = {
      id: `pass_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(name || 'Mi Gimnasio').trim().slice(0, 48),
      value,
      format,
      imageDataUrl,
      createdAt: new Date().toISOString(),
    };
    const next = [newPass, ...passes];
    const ok = saveGymPasses(userId, next);
    if (!ok) {
      addToast('No queda espacio en el dispositivo para guardar este pase.', 'error');
      return;
    }
    setPasses(next);
    setSelectedId(newPass.id);
    setPassName('');
    setManualValue('');
    setMode('view');
    onPassesChange?.(next.length);
    addToast(
      format === 'image'
        ? 'Captura guardada en este dispositivo.'
        : 'Código leído y optimizado en alta nitidez.',
      'success'
    );
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setProcessing(true);
    try {
      const tempId = 'gym-pass-file-decoder';
      let hidden = document.getElementById(tempId);
      if (!hidden) {
        hidden = document.createElement('div');
        hidden.id = tempId;
        hidden.style.display = 'none';
        document.body.appendChild(hidden);
      }
      const decoder = new Html5Qrcode(tempId, false);
      try {
        const result = await decoder.scanFileV2(file, false);
        const fmt = mapHtml5FormatToPassFormat(result?.result?.format?.formatName || 'QR_CODE');
        decoder.clear();
        persistNewPass({
          name: passName.trim() || 'Mi Gimnasio',
          value: String(result.decodedText || '').trim(),
          format: fmt,
        });
        return;
      } catch {
        try {
          decoder.clear();
        } catch {}
      }

      // Fallback: si no pudo decodificar el código, guardar la captura optimizada
      const dataUrl = await compressImageToDataUrl(file);
      persistNewPass({
        name: passName.trim() || 'Mi Gimnasio',
        value: '',
        format: 'image',
        imageDataUrl: dataUrl,
      });
    } catch {
      addToast('No se pudo leer la imagen seleccionada.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const clean = manualValue.trim();
    if (!clean) {
      addToast('Introduce el contenido del código o número de socio.', 'error');
      return;
    }
    persistNewPass({
      name: passName.trim() || 'Mi Gimnasio',
      value: clean,
      format: manualFormat,
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const next = passes.filter((p) => p.id !== deleteTarget.id);
    saveGymPasses(userId, next);
    setPasses(next);
    setSelectedId(next[0]?.id || null);
    if (next.length === 0) setMode('add');
    onPassesChange?.(next.length);
    setDeleteTarget(null);
    addToast('Pase eliminado del dispositivo.', 'info');
  };

  const selectedPass = passes.find((p) => p.id === selectedId) || passes[0] || null;

  if (!isOpen) return null;

  return (
    <>
      <ModalPortal isOpen={isOpen} onClose={onClose} disableSwipeToClose={mode === 'scan'}>
        <div
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4"
          onClick={onClose}
        >
          <GlassCard
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[30px] sm:rounded-[30px] p-5 sm:p-6 border-none ring-1 ring-black/5 dark:ring-white/10 shadow-2xl bg-bg-primary"
            style={{
              paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                {mode !== 'view' && passes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="p-2 rounded-full bg-black/5 dark:bg-white/10 text-text-secondary hover:text-text-primary transition-colors"
                    aria-label="Volver"
                  >
                    <FaArrowLeft size={15} />
                  </button>
                )}
                <div className="w-10 h-10 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
                  <FaQrcode size={19} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold text-text-primary truncate">
                    Pase de Gym
                  </h2>
                  <p className="text-[11px] text-text-muted truncate">
                    Guardado solo en este dispositivo (offline)
                  </p>
                </div>
              </div>
              <LiquidGlassCloseButton onClick={onClose} />
            </div>

            {mode === 'view' && selectedPass && (
              <div className="space-y-4">
                {passes.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {passes.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedId(p.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                          selectedPass.id === p.id
                            ? 'bg-accent text-accent-contrast shadow-sm'
                            : 'bg-black/5 dark:bg-white/10 text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                )}

                <div className="rounded-[24px] bg-white p-5 sm:p-6 shadow-inner ring-1 ring-black/10 text-center">
                  <p className="text-sm font-extrabold text-neutral-900 mb-3 truncate">
                    {selectedPass.name}
                  </p>
                  <PassGraphic pass={selectedPass} />
                  {selectedPass.format === 'qr' && selectedPass.value.length <= 40 && (
                    <p className="mt-3 text-xs font-mono font-semibold text-neutral-600 break-all">
                      {selectedPass.value}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFullscreenPass(selectedPass)}
                    className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-accent text-accent-contrast font-bold text-sm py-3 px-4 active:scale-[0.98] transition-all"
                  >
                    <FaExpand size={15} />
                    Pantalla completa
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('add')}
                    className="p-3 rounded-2xl bg-black/5 dark:bg-white/10 text-text-primary hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
                    title="Añadir otro pase"
                    aria-label="Añadir otro pase"
                  >
                    <FaPlus size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedPass)}
                    className="p-3 rounded-2xl bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors"
                    title="Eliminar pase"
                    aria-label="Eliminar pase"
                  >
                    <FaTrash size={15} />
                  </button>
                </div>
              </div>
            )}

            {mode === 'add' && (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/10 ring-1 ring-amber-500/20 p-3 text-xs text-text-secondary leading-relaxed">
                  <FaCircleInfo size={15} className="text-amber-500 shrink-0 mt-0.5" />
                  <span>
                    Sirve para <strong>QR o códigos de barras estáticos</strong>. No funciona con códigos dinámicos ni apps que bloquean capturas (ej. Fitness Park).
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-text-secondary mb-1.5">
                    Nombre del pase
                  </label>
                  <input
                    type="text"
                    maxLength={48}
                    value={passName}
                    onChange={(e) => setPassName(e.target.value)}
                    placeholder="Ej: Mi Gimnasio, Taquilla, Parking..."
                    className="w-full px-4 py-3 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/10 dark:ring-white/10 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/50"
                  />
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />

                <div className="grid gap-2.5">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl bg-accent text-accent-contrast font-bold text-sm active:scale-[0.98] transition-all disabled:opacity-60"
                  >
                    <FaImage size={18} />
                    <span className="text-left">
                      {processing ? 'Leyendo imagen...' : 'Subir captura o foto del código'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => setMode('scan')}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl bg-black/5 dark:bg-white/10 text-text-primary font-bold text-sm hover:bg-black/10 dark:hover:bg-white/15 transition-all"
                  >
                    <FaCamera size={18} className="text-accent" />
                    <span>Escanear con la cámara</span>
                  </button>

                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => setMode('manual')}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl bg-black/5 dark:bg-white/10 text-text-primary font-bold text-sm hover:bg-black/10 dark:hover:bg-white/15 transition-all"
                  >
                    <FaFont size={18} className="text-accent" />
                    <span>Escribir código manualmente</span>
                  </button>
                </div>
              </div>
            )}

            {mode === 'scan' && (
              <div className="space-y-3">
                <div
                  id={scannerId}
                  className="w-full overflow-hidden rounded-2xl bg-black min-h-[260px]"
                />
                <p className="text-xs text-center text-text-secondary">
                  Apunta al QR o código de barras de tu tarjeta de acceso.
                </p>
                <button
                  type="button"
                  onClick={() => setMode('add')}
                  className="w-full rounded-2xl bg-black/5 dark:bg-white/10 text-text-primary font-semibold text-sm py-3"
                >
                  Cancelar escáner
                </button>
              </div>
            )}

            {mode === 'manual' && (
              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-text-secondary mb-1.5">
                    Formato
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'qr', label: 'Código QR' },
                      { id: 'code128', label: 'Código de barras' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setManualFormat(opt.id)}
                        className={`py-2.5 px-3 rounded-2xl text-xs font-bold transition-all ${
                          manualFormat === opt.id
                            ? 'bg-accent text-accent-contrast'
                            : 'bg-black/5 dark:bg-white/10 text-text-secondary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-text-secondary mb-1.5">
                    Contenido / Número de socio
                  </label>
                  <input
                    type="text"
                    value={manualValue}
                    onChange={(e) => setManualValue(e.target.value)}
                    placeholder="Pega o escribe el código"
                    className="w-full px-4 py-3 rounded-2xl bg-black/5 dark:bg-white/5 ring-1 ring-black/10 dark:ring-white/10 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/50"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-2xl bg-accent text-accent-contrast font-bold text-sm py-3.5 active:scale-[0.98] transition-all"
                >
                  Guardar pase
                </button>
              </form>
            )}
          </GlassCard>
        </div>
      </ModalPortal>

      {/* Visor blanco puro a pantalla completa para tornos */}
      {fullscreenPass &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-white flex flex-col items-center justify-between p-6"
            style={{
              paddingTop: 'calc(1.5rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
              paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
            }}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-base font-extrabold text-neutral-900 truncate">
                {fullscreenPass.name}
              </span>
              <button
                type="button"
                onClick={() => setFullscreenPass(null)}
                className="p-2.5 rounded-full bg-neutral-100 text-neutral-900 active:scale-95"
                aria-label="Cerrar pantalla completa"
              >
                <FaXmark size={20} />
              </button>
            </div>

            <div className="w-full flex flex-col items-center justify-center my-auto px-2">
              <PassGraphic pass={fullscreenPass} large />
              {fullscreenPass.value && fullscreenPass.format === 'qr' && fullscreenPass.value.length <= 48 && (
                <p className="mt-4 text-sm font-mono font-bold text-neutral-700 break-all text-center">
                  {fullscreenPass.value}
                </p>
              )}
            </div>

            <p className="text-xs font-medium text-neutral-500 text-center">
              Sube el brillo de tu pantalla si el torno no lo lee a la primera.
            </p>
          </div>,
          document.body
        )}

      {deleteTarget &&
        createPortal(
          <ConfirmationModal
            isOpen={Boolean(deleteTarget)}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={confirmDelete}
            title="Eliminar pase"
            message={`¿Seguro que quieres borrar "${deleteTarget.name}" de este dispositivo?`}
            confirmText="Eliminar"
            cancelText="Cancelar"
            isDestructive={true}
          />,
          document.body
        )}
    </>
  );
}
