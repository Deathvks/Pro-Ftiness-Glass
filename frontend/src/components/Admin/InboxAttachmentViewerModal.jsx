/* frontend/src/components/Admin/InboxAttachmentViewerModal.jsx */
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Paperclip,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from 'glisse';
import ModalPortal from '../ModalPortal';
import Spinner from '../Spinner';
import useModalLock from '../../hooks/useModalLock';
import { fetchInboxAttachmentBlob } from '../../services/adminService';

let pdfjsPromise = null;

const loadPdfJs = async () => {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjs, workerModule]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
      return pdfjs;
    });
  }
  return pdfjsPromise;
};

const formatBytes = (bytes) => {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

const triggerBrowserDownload = (blobUrl, filename) => {
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename || 'adjunto';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

export default function InboxAttachmentViewerModal({
  open,
  attachment,
  mailbox,
  folder,
  uid,
  onClose,
}) {
  useModalLock(open);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [blobUrl, setBlobUrl] = useState('');
  const [blobData, setBlobData] = useState(null);
  const [detectedType, setDetectedType] = useState('');
  const [textContent, setTextContent] = useState('');
  const [numPages, setNumPages] = useState(0);
  const [renderingPdf, setRenderingPdf] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const scrollWrapRef = useRef(null);
  const pagesHostRef = useRef(null);
  const pdfDocRef = useRef(null);

  const isPdf = Boolean(
    attachment?.isPdf ||
      detectedType.includes('application/pdf') ||
      String(attachment?.filename || '').toLowerCase().endsWith('.pdf')
  );
  const isImage = Boolean(
    !isPdf && (attachment?.isImage || /^image\/(png|jpe?g|gif|webp|bmp)/.test(detectedType))
  );
  const isText = Boolean(
    !isPdf &&
      !isImage &&
      (attachment?.isText ||
        detectedType.startsWith('text/') ||
        detectedType.includes('json') ||
        detectedType.includes('xml') ||
        detectedType.includes('delivery-status'))
  );

  // Cargar el archivo autenticado en memoria
  useEffect(() => {
    if (!open || !attachment || !uid) return undefined;
    let active = true;
    let createdUrl = '';

    setLoading(true);
    setError('');
    setBlobUrl('');
    setBlobData(null);
    setTextContent('');
    setNumPages(0);
    setZoom(1);
    if (pagesHostRef.current) pagesHostRef.current.innerHTML = '';

    fetchInboxAttachmentBlob(uid, attachment.index, { mailbox, folder })
      .then(async ({ blob, contentType }) => {
        if (!active) return;
        const cleanType = String(contentType || '').split(';')[0].trim().toLowerCase();
        setDetectedType(cleanType);
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
        setBlobData(blob);

        const looksText =
          attachment?.isText ||
          cleanType.startsWith('text/') ||
          cleanType.includes('json') ||
          cleanType.includes('xml') ||
          cleanType.includes('delivery-status');
        const looksPdf =
          attachment?.isPdf ||
          cleanType === 'application/pdf' ||
          String(attachment?.filename || '').toLowerCase().endsWith('.pdf');
        const looksImage =
          !looksPdf &&
          (attachment?.isImage || /^image\/(png|jpe?g|gif|webp|bmp)$/.test(cleanType));

        if (!looksPdf && !looksImage && looksText) {
          const txt = await blob.text();
          if (active) setTextContent(txt);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'No se pudo abrir el adjunto.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy?.().catch(() => {});
        pdfDocRef.current = null;
      }
    };
  }, [open, attachment, mailbox, folder, uid]);

  // Medir ancho disponible del visor para ajustar el PDF de forma responsive
  useEffect(() => {
    if (!open || !scrollWrapRef.current) return undefined;
    const el = scrollWrapRef.current;
    const updateWidth = () => {
      const style = window.getComputedStyle(el);
      const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const w = Math.max(240, Math.floor(el.clientWidth - padX));
      setContainerWidth(w);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, loading]);

  // Renderizar páginas del PDF en canvas responsive con pdfjs-dist
  useEffect(() => {
    if (!open || !isPdf || !blobData || !containerWidth || !pagesHostRef.current) return undefined;
    let cancelled = false;
    const renderTasks = [];

    const renderPdf = async () => {
      setRenderingPdf(true);
      setError('');
      try {
        const pdfjs = await loadPdfJs();
        if (cancelled) return;

        if (!pdfDocRef.current) {
          const ab = await blobData.arrayBuffer();
          if (cancelled) return;
          const doc = await pdfjs.getDocument({ data: new Uint8Array(ab) }).promise;
          if (cancelled) {
            doc.destroy?.().catch(() => {});
            return;
          }
          pdfDocRef.current = doc;
        }

        const pdf = pdfDocRef.current;
        if (cancelled) return;
        setNumPages(pdf.numPages || 0);

        const host = pagesHostRef.current;
        if (!host) return;
        host.innerHTML = '';

        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
          if (cancelled) break;
          const page = await pdf.getPage(pageNum);
          if (cancelled) break;

          const baseViewport = page.getViewport({ scale: 1 });
          const targetCssWidth = Math.min(containerWidth, 900) * zoom;
          const scale = targetCssWidth / baseViewport.width;
          const viewport = page.getViewport({ scale });

          const card = document.createElement('div');
          card.className = 'mx-auto rounded-xl overflow-hidden bg-white shadow-lg border border-black/10 relative';
          card.style.width = `${Math.floor(viewport.width)}px`;

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.style.display = 'block';

          const ctx = canvas.getContext('2d');
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          card.appendChild(canvas);

          if (pdf.numPages > 1) {
            const badge = document.createElement('div');
            badge.textContent = `${pageNum} / ${pdf.numPages}`;
            badge.className = 'absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold pointer-events-none';
            card.appendChild(badge);
          }

          host.appendChild(card);

          const task = page.render({ canvasContext: ctx, viewport });
          renderTasks.push(task);
          await task.promise;
        }
      } catch (err) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          console.warn('[InboxPDFViewer] Error renderizando PDF:', err);
          setError('No se pudo previsualizar el PDF. Puedes abrirlo o descargarlo con los botones superiores.');
        }
      } finally {
        if (!cancelled) setRenderingPdf(false);
      }
    };

    renderPdf();

    return () => {
      cancelled = true;
      renderTasks.forEach((t) => {
        try { t.cancel?.(); } catch {}
      });
    };
  }, [open, isPdf, blobData, containerWidth, zoom]);

  if (!open || !attachment) return null;

  const HeaderIcon = isPdf ? FileText : isImage ? ImageIcon : Paperclip;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <div
          className="w-full max-w-4xl h-[92vh] sm:h-[88vh] flex flex-col bg-bg-primary border border-glass-border rounded-t-[32px] sm:rounded-3xl shadow-2xl overflow-hidden pb-[var(--safe-bottom)] sm:pb-0 animate-[slide-up_0.25s_ease-out] sm:animate-[scale-in_0.2s_ease-out]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Handle móvil */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor"
            className="w-full py-2.5 flex justify-center sm:hidden shrink-0"
          >
            <span className="w-12 h-1.5 bg-black/20 dark:bg-white/25 rounded-full block" />
          </button>

          {/* Cabecera */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-glass-border shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/25 text-accent flex items-center justify-center shrink-0">
                <HeaderIcon size={17} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-text-primary truncate">
                  {attachment.filename}
                </h3>
                <p className="text-[11px] text-text-secondary truncate">
                  {isPdf ? 'PDF' : isImage ? 'Imagen' : isText ? 'Texto' : 'Archivo'} · {formatBytes(attachment.size)}
                  {numPages > 0 ? ` · ${numPages} ${numPages === 1 ? 'página' : 'páginas'}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {blobUrl && (
                <>
                  <Button
                    type="button"
                    variant="glass"
                    size="sm"
                    data-glisse-refraction="off"
                    onClick={() => window.open(blobUrl, '_blank', 'noopener,noreferrer')}
                    className="!rounded-full !px-3 !py-1.5 !text-xs !font-bold"
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <ExternalLink size={13} />
                      <span className="hidden sm:inline">Abrir</span>
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="filled"
                    size="sm"
                    tint="var(--color-accent)"
                    data-glisse-refraction="off"
                    onClick={() => triggerBrowserDownload(blobUrl, attachment.filename)}
                    className="!rounded-full !px-3 !py-1.5 !text-xs !font-black"
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Download size={13} />
                      <span className="hidden sm:inline">Descargar</span>
                    </span>
                  </Button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="w-9 h-9 rounded-full bg-bg-secondary border border-glass-border flex items-center justify-center text-text-secondary hover:text-text-primary shrink-0"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Controles de zoom para PDF */}
          {isPdf && blobData && !loading && (
            <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-glass-border bg-bg-secondary/60 shrink-0">
              <span className="text-[11px] font-bold text-text-secondary">
                Zoom: {Math.round(zoom * 100)}%
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Reducir zoom"
                  disabled={zoom <= 0.6}
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                  className="w-8 h-8 rounded-full bg-bg-primary border border-glass-border flex items-center justify-center text-text-primary disabled:opacity-40"
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Ajustar al ancho"
                  onClick={() => setZoom(1)}
                  className="px-2.5 h-8 rounded-full bg-bg-primary border border-glass-border text-[11px] font-bold text-text-primary inline-flex items-center gap-1"
                >
                  <Maximize2 size={11} /> Ajustar
                </button>
                <button
                  type="button"
                  aria-label="Aumentar zoom"
                  disabled={zoom >= 2.2}
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
                  className="w-8 h-8 rounded-full bg-bg-primary border border-glass-border flex items-center justify-center text-text-primary disabled:opacity-40"
                >
                  <ZoomIn size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Cuerpo del visor */}
          <div
            ref={scrollWrapRef}
            className="flex-1 overflow-auto p-3 sm:p-5 bg-black/5 dark:bg-black/30"
          >
            {loading ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-text-secondary">
                <Spinner size={28} />
                <span className="text-xs">Cargando adjunto desde el buzón…</span>
              </div>
            ) : error ? (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center gap-2 px-4">
                <AlertOctagon size={30} className="text-amber-500" />
                <p className="text-sm font-bold text-text-primary">{error}</p>
                {blobUrl && (
                  <div className="flex items-center gap-2 mt-2">
                    <Button
                      type="button"
                      variant="filled"
                      size="sm"
                      tint="var(--color-accent)"
                      data-glisse-refraction="off"
                      onClick={() => triggerBrowserDownload(blobUrl, attachment.filename)}
                      className="!rounded-full !px-4 !py-2 !text-xs !font-black"
                    >
                      Descargar archivo
                    </Button>
                  </div>
                )}
              </div>
            ) : isPdf ? (
              <div className="space-y-4">
                {renderingPdf && (
                  <div className="flex items-center justify-center gap-2 text-xs text-text-secondary py-2">
                    <Spinner size={16} />
                    <span>Renderizando páginas…</span>
                  </div>
                )}
                <div ref={pagesHostRef} className="flex flex-col gap-4 items-center" />
              </div>
            ) : isImage && blobUrl ? (
              <div className="min-h-full flex items-center justify-center">
                <img
                  src={blobUrl}
                  alt={attachment.filename}
                  className="max-w-full max-h-[75vh] object-contain rounded-2xl border border-glass-border shadow-xl bg-white/5"
                />
              </div>
            ) : isText ? (
              <pre className="p-4 rounded-2xl bg-bg-primary border border-glass-border text-xs text-text-primary whitespace-pre-wrap break-words font-mono leading-relaxed">
                {textContent || '(Archivo vacío)'}
              </pre>
            ) : (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center gap-3 px-4">
                <Paperclip size={34} className="text-text-secondary opacity-50" />
                <div>
                  <p className="text-sm font-bold text-text-primary">Vista previa no disponible</p>
                  <p className="text-xs text-text-secondary mt-1">
                    Este tipo de archivo ({detectedType || attachment.contentType || 'binario'}) se puede descargar directamente.
                  </p>
                </div>
                {blobUrl && (
                  <Button
                    type="button"
                    variant="filled"
                    size="sm"
                    tint="var(--color-accent)"
                    data-glisse-refraction="off"
                    onClick={() => triggerBrowserDownload(blobUrl, attachment.filename)}
                    className="!rounded-full !px-5 !py-2 !text-xs !font-black"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Download size={14} /> Descargar {attachment.filename}
                    </span>
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
