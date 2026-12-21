import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  History, CheckCircle2, XCircle, Search, Users, ChevronLeft, ChevronRight, Activity,
  Eye, Mail, Smartphone, Monitor, Code2, ShieldCheck, RefreshCw, Sparkles
} from 'lucide-react';
import { Button } from 'glisse';
import { getEmailLogs, getEmailStats, getEmailPreviews } from '../services/adminService';
import { useToast } from '../hooks/useToast';
import CustomSelect from '../components/CustomSelect';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';

let cachedEmailLogs = null;
let cachedEmailStats = null;
let cachedEmailTotalPages = 1;
let cachedEmailPreviews = null;

const VALID_SUBTABS = ['history', 'previews'];

const buildSandboxedEmailDocument = (bodyHtml) => `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <base target="_blank" />
    <style>
      html, body {
        margin: 0;
        padding: 16px 12px;
        background-color: #f1f5f9;
        color: #0f172a;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
        -webkit-text-size-adjust: 100%;
        box-sizing: border-box;
      }
      *, *::before, *::after { box-sizing: border-box; }
      img { max-width: 100%; height: auto; }
      table { max-width: 100%; }
      a { word-break: break-word; }
    </style>
  </head>
  <body>${bodyHtml || ''}</body>
</html>`;

const AdminEmails = () => {
  const [subTab, setSubTab] = useState(() => {
    try {
      const saved = localStorage.getItem('admin_email_subtab');
      return VALID_SUBTABS.includes(saved) ? saved : 'history';
    } catch {
      return 'history';
    }
  });

  const [logs, setLogs] = useState(() => cachedEmailLogs || []);
  const [stats, setStats] = useState(() => cachedEmailStats);
  const [loading, setLoading] = useState(() => !cachedEmailLogs);
  const { addToast } = useToast();

  const [filterStatus, setFilterStatus] = useState(() => {
    try { return localStorage.getItem('admin_email_status') || 'all'; } catch { return 'all'; }
  });
  const [filterRange, setFilterRange] = useState(() => {
    try {
      const val = parseInt(localStorage.getItem('admin_email_range') || '30', 10);
      return [1, 3, 7, 14, 30].includes(val) ? val : 30;
    } catch {
      return 30;
    }
  });

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(() => cachedEmailTotalPages);

  // Vista previa de plantillas
  const [previews, setPreviews] = useState(() => cachedEmailPreviews || []);
  const [loadingPreviews, setLoadingPreviews] = useState(false);
  const [previewCategory, setPreviewCategory] = useState(() => {
    try { return localStorage.getItem('admin_email_preview_category') || 'all'; } catch { return 'all'; }
  });
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [previewViewport, setPreviewViewport] = useState(() => {
    try {
      const saved = localStorage.getItem('admin_email_preview_viewport');
      return saved === 'mobile' || saved === 'desktop' ? saved : 'desktop';
    } catch { return 'desktop'; }
  });
  const [previewFormat, setPreviewFormat] = useState(() => {
    try {
      const saved = localStorage.getItem('admin_email_preview_format');
      return saved === 'html' || saved === 'visual' ? saved : 'visual';
    } catch { return 'visual'; }
  });
  const [iframeHeight, setIframeHeight] = useState(460);
  const iframeRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem('admin_email_subtab', subTab);
      localStorage.setItem('admin_email_status', filterStatus);
      localStorage.setItem('admin_email_range', String(filterRange));
      localStorage.setItem('admin_email_preview_category', previewCategory);
      localStorage.setItem('admin_email_preview_viewport', previewViewport);
      localStorage.setItem('admin_email_preview_format', previewFormat);
    } catch {}
  }, [subTab, filterStatus, filterRange, previewCategory, previewViewport, previewFormat]);

  useEffect(() => {
    if (subTab !== 'history') return undefined;
    fetchLogs(false);
    const interval = setInterval(() => fetchLogs(true), 15000);
    return () => clearInterval(interval);
  }, [subTab, filterStatus, filterRange, page]);

  useEffect(() => {
    if (subTab === 'previews' && previews.length === 0) {
      fetchPreviews(false);
    }
  }, [subTab]);

  const fetchLogs = async (silent = false) => {
    if (!silent && !cachedEmailLogs) setLoading(true);
    try {
      const [logsRes, statsRes] = await Promise.all([
        getEmailLogs({
          status: filterStatus,
          range: filterRange,
          page,
          limit: 20
        }),
        getEmailStats({ range: filterRange })
      ]);
      const safeLogs = Array.isArray(logsRes?.logs) ? logsRes.logs : [];
      const safePages = logsRes?.totalPages || 1;
      cachedEmailLogs = safeLogs;
      cachedEmailStats = statsRes || null;
      cachedEmailTotalPages = safePages;
      setLogs(safeLogs);
      setTotalPages(safePages);
      setStats(statsRes || null);
    } catch (err) {
      if (!silent) {
        setLogs([]);
        addToast('Error al cargar historial de correos', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchPreviews = async (force = false) => {
    if (!force && cachedEmailPreviews && cachedEmailPreviews.length > 0) {
      setPreviews(cachedEmailPreviews);
      return;
    }
    setLoadingPreviews(true);
    try {
      const res = await getEmailPreviews();
      const list = Array.isArray(res?.templates) ? res.templates : [];
      cachedEmailPreviews = list;
      setPreviews(list);
      if (list.length > 0 && !list.some((t) => t.id === selectedTemplateId)) {
        setSelectedTemplateId(list[0].id);
      }
    } catch (err) {
      addToast(err?.message || 'Error al cargar plantillas de correo', 'error');
    } finally {
      setLoadingPreviews(false);
    }
  };

  const filteredPreviews = useMemo(() => {
    if (previewCategory === 'all') return previews;
    return previews.filter((t) => t.category === previewCategory);
  }, [previews, previewCategory]);

  const activeTemplate = useMemo(() => {
    if (filteredPreviews.length === 0) return null;
    return filteredPreviews.find((t) => t.id === selectedTemplateId) || filteredPreviews[0];
  }, [filteredPreviews, selectedTemplateId]);

  const activeTemplateIndex = useMemo(() => {
    if (!activeTemplate) return 0;
    return Math.max(0, filteredPreviews.findIndex((t) => t.id === activeTemplate.id));
  }, [filteredPreviews, activeTemplate]);

  useEffect(() => {
    if (filteredPreviews.length > 0 && (!selectedTemplateId || !filteredPreviews.some((t) => t.id === selectedTemplateId))) {
      setSelectedTemplateId(filteredPreviews[0].id);
    }
  }, [filteredPreviews, selectedTemplateId]);

  const previewSrcDoc = useMemo(() => {
    if (!activeTemplate?.html) return '';
    return buildSandboxedEmailDocument(activeTemplate.html);
  }, [activeTemplate]);

  const syncIframeHeight = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const bodyHeight = doc.body?.scrollHeight || 0;
      const rootHeight = doc.documentElement?.scrollHeight || 0;
      const measured = Math.max(bodyHeight, rootHeight);
      if (measured > 120) {
        setIframeHeight(Math.min(Math.max(measured + 12, 360), 1200));
      }
    } catch {}
  };

  useEffect(() => {
    const timer = setTimeout(syncIframeHeight, 60);
    return () => clearTimeout(timer);
  }, [previewViewport, previewSrcDoc, previewFormat]);

  const formatDate = (dateString) => {
    const d = new Date(dateString);
    return d.toLocaleString('es-ES', {
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const categoryCounts = useMemo(() => ({
    all: previews.length,
    security: previews.filter((p) => p.category === 'security').length,
    coaching: previews.filter((p) => p.category === 'coaching').length,
    retention: previews.filter((p) => p.category === 'retention').length,
    tests: previews.filter((p) => p.category === 'tests').length,
  }), [previews]);

  return (
    <div className="animate-[fade-in_0.3s_ease-out] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="hidden items-center gap-2 text-xl font-black text-text-primary md:flex">
          <Mail size={24} className="text-accent shrink-0" />
          Correos y Plantillas
        </h2>

        <div className="w-full sm:w-[320px] shrink-0">
          <GlassSegmentedTabs
            preset="admin-fit"
            id="admin-emails-main-tabs"
            fullWidth
            ariaLabel="Apartados de correos admin"
            value={subTab}
            onChange={setSubTab}
            items={[
              { value: 'history', label: 'Historial', icon: History },
              {
                value: 'previews',
                label: previews.length > 0 ? `Vista Previa (${previews.length})` : 'Vista Previa',
                icon: Eye,
              },
            ]}
          />
        </div>
      </div>

      {subTab === 'history' ? (
        <div className="flex flex-col">
          <div className="flex flex-col gap-3 mb-6 w-full bg-black/5 dark:bg-white/5 p-3 sm:p-4 rounded-2xl border border-glass-border">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 sm:flex-none sm:w-64 min-w-0">
                <CustomSelect
                  options={[
                    { value: 'all', label: <span className="flex items-center gap-2"><Search size={16} /> Todos los estados</span> },
                    { value: 'sent', label: <span className="flex items-center gap-2 text-green-500"><CheckCircle2 size={16} /> Enviados</span> },
                    { value: 'failed', label: <span className="flex items-center gap-2 text-red-500"><XCircle size={16} /> Fallidos</span> }
                  ]}
                  value={filterStatus}
                  onChange={(val) => { setFilterStatus(val); setPage(1); }}
                  placeholder="Estado"
                />
              </div>

              <Button
                type="button"
                variant="glass"
                size="md"
                onClick={() => fetchLogs(false)}
                className="app-lg-back-btn shrink-0"
                title="Actualizar historial de correos"
                aria-label="Actualizar historial de correos"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              </Button>
            </div>

            <div className="w-full">
              <GlassSegmentedTabs
                preset="ranges"
                id="admin-email-range-tabs"
                fullWidth
                size="sm"
                ariaLabel="Rango de días de correos"
                value={String(filterRange)}
                onChange={(val) => { setFilterRange(Number(val)); setPage(1); }}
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

          {stats && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <div className="bg-black/5 dark:bg-white/5 p-5 rounded-2xl flex flex-col items-center justify-center ring-1 ring-black/5 dark:ring-white/10">
                <span className="text-3xl font-black text-text-primary tabular-nums">{stats.total}</span>
                <span className="text-xs text-text-secondary font-bold mt-1 uppercase tracking-wider">Total Enviados</span>
              </div>
              <div className="bg-green-500/5 p-5 rounded-2xl flex flex-col items-center justify-center ring-1 ring-green-500/20">
                <span className="text-3xl font-black text-green-500 tabular-nums">{stats.success}</span>
                <span className="text-xs text-green-500/70 font-bold mt-1 uppercase tracking-wider">Exitosos</span>
              </div>
              <div className="bg-red-500/5 p-5 rounded-2xl flex flex-col items-center justify-center ring-1 ring-red-500/20">
                <span className="text-3xl font-black text-red-500 tabular-nums">{stats.failed}</span>
                <span className="text-xs text-red-500/70 font-bold mt-1 uppercase tracking-wider">Fallidos</span>
              </div>
            </div>
          )}

          <div className="overflow-x-auto bg-black/5 dark:bg-white/5 rounded-2xl border border-glass-border">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-text-secondary uppercase bg-black/5 dark:bg-white/5 border-b border-glass-border">
                <tr>
                  <th scope="col" className="px-4 py-3 font-bold">Fecha</th>
                  <th scope="col" className="px-4 py-3 font-bold">Estado</th>
                  <th scope="col" className="px-4 py-3 font-bold">Destinatario</th>
                  <th scope="col" className="px-4 py-3 font-bold">Asunto</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="4" className="px-4 py-12 text-center">
                      <Activity className="w-8 h-8 animate-spin text-accent mx-auto" />
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="px-4 py-12 text-center text-text-muted">
                      No se encontraron correos para este filtro.
                    </td>
                  </tr>
                ) : (
                  logs.map(log => (
                    <tr key={log.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors border-b border-glass-border last:border-0">
                      <td className="px-4 py-4 text-text-secondary whitespace-nowrap">
                        {formatDate(log.sent_at)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {log.status === 'sent' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-green-500/10 text-green-500 border border-green-500/20">
                            <CheckCircle2 size={14} /> Exitoso
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-500 border border-red-500/20">
                            <XCircle size={14} /> Fallido
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-text-primary whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Users size={14} className="text-text-muted" />
                          {log.recipient_email}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-text-primary min-w-[200px]">
                        {log.subject}
                        {log.error_message && (
                          <div className="mt-1 text-xs text-red-400 bg-red-400/10 p-1.5 rounded border border-red-400/20 truncate max-w-xs">
                            {log.error_message}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-4 mt-6">
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="app-lg-back-btn disabled:opacity-40"
                aria-label="Página anterior"
              >
                <ChevronLeft size={18} strokeWidth={2.5} />
              </Button>
              <span className="text-sm font-bold text-text-secondary tabular-nums">
                Página {page} de {totalPages}
              </span>
              <Button
                type="button"
                variant="glass"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="app-lg-back-btn disabled:opacity-40"
                aria-label="Página siguiente"
              >
                <ChevronRight size={18} strokeWidth={2.5} />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-black/5 dark:bg-white/5 p-3 sm:p-4 rounded-2xl border border-glass-border">
            <div className="w-full sm:w-auto max-w-full">
              <GlassSegmentedTabs
                preset="categories"
                id="admin-email-preview-categories"
                scrollable
                size="sm"
                ariaLabel="Filtrar plantillas por categoría"
                value={previewCategory}
                onChange={setPreviewCategory}
                items={[
                  { value: 'all', label: `Todas (${categoryCounts.all})` },
                  { value: 'security', label: `Seguridad (${categoryCounts.security})` },
                  { value: 'coaching', label: `Asesoría (${categoryCounts.coaching})` },
                  { value: 'retention', label: `Retención (${categoryCounts.retention})` },
                  { value: 'tests', label: `Pruebas (${categoryCounts.tests})` },
                ]}
              />
            </div>

            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={() => fetchPreviews(true)}
              disabled={loadingPreviews}
              className="app-lg-news-pill px-3.5 py-2 text-xs font-extrabold gap-1.5 shrink-0 self-end md:self-auto"
            >
              <RefreshCw size={13} className={loadingPreviews ? 'animate-spin' : ''} />
              <span>Actualizar plantillas</span>
            </Button>
          </div>

          {loadingPreviews && previews.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 bg-black/5 dark:bg-white/5 rounded-2xl border border-glass-border">
              <Activity className="w-8 h-8 animate-spin text-accent" />
              <p className="text-xs font-bold text-text-secondary">Cargando plantillas reales desde el servidor...</p>
            </div>
          ) : filteredPreviews.length === 0 ? (
            <div className="text-center py-14 text-text-muted bg-black/5 dark:bg-white/5 rounded-2xl border border-glass-border">
              No hay plantillas en esta categoría.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 items-start">
              {/* Selector móvil rápido */}
              <div className="lg:hidden space-y-2.5 bg-black/5 dark:bg-white/5 p-3 rounded-2xl border border-glass-border">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-text-secondary">
                    Plantilla ({activeTemplateIndex + 1}/{filteredPreviews.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="glass"
                      size="sm"
                      disabled={activeTemplateIndex <= 0}
                      onClick={() => {
                        const prev = filteredPreviews[activeTemplateIndex - 1];
                        if (prev) setSelectedTemplateId(prev.id);
                      }}
                      className="app-lg-back-btn disabled:opacity-40"
                      aria-label="Plantilla anterior"
                    >
                      <ChevronLeft size={16} />
                    </Button>
                    <Button
                      type="button"
                      variant="glass"
                      size="sm"
                      disabled={activeTemplateIndex >= filteredPreviews.length - 1}
                      onClick={() => {
                        const next = filteredPreviews[activeTemplateIndex + 1];
                        if (next) setSelectedTemplateId(next.id);
                      }}
                      className="app-lg-back-btn disabled:opacity-40"
                      aria-label="Siguiente plantilla"
                    >
                      <ChevronRight size={16} />
                    </Button>
                  </div>
                </div>
                <CustomSelect
                  value={activeTemplate?.id || ''}
                  onChange={setSelectedTemplateId}
                  options={filteredPreviews.map((tpl) => ({
                    value: tpl.id,
                    label: `${tpl.name} · ${tpl.categoryLabel}`,
                  }))}
                  placeholder="Seleccionar plantilla"
                />
              </div>

              {/* Lista lateral desktop */}
              <div className="hidden lg:flex flex-col gap-2 max-h-[760px] overflow-y-auto custom-scrollbar pr-1">
                {filteredPreviews.map((tpl) => {
                  const selected = tpl.id === activeTemplate?.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                        selected
                          ? 'bg-accent/12 border-accent/50 ring-1 ring-accent/40 shadow-sm'
                          : 'bg-black/5 dark:bg-white/5 border-glass-border hover:bg-black/10 dark:hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-extrabold truncate ${selected ? 'text-accent' : 'text-text-primary'}`}>
                          {tpl.name}
                        </span>
                        {tpl.promotional ? (
                          <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 shrink-0">
                            Promo
                          </span>
                        ) : tpl.requiresConsent ? (
                          <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-500 shrink-0">
                            Opcional
                          </span>
                        ) : (
                          <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 shrink-0">
                            Sistema
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-text-secondary truncate">
                        {tpl.subject}
                      </p>
                      <p className="text-[10px] text-text-muted line-clamp-2 leading-relaxed">
                        {tpl.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Visor exacto de la plantilla */}
              {activeTemplate && (
                <div className="min-w-0 bg-black/5 dark:bg-white/5 rounded-2xl border border-glass-border overflow-hidden flex flex-col">
                  {/* Cabecera real del correo + controles */}
                  <div className="p-3.5 sm:p-4 border-b border-glass-border space-y-3 bg-bg-primary/50">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent/15 text-accent">
                            {activeTemplate.categoryLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-text-secondary">
                            {activeTemplate.promotional ? (
                              <>
                                <Sparkles size={11} className="text-amber-500" />
                                Consentimiento promocional ({activeTemplate.requiresConsent})
                              </>
                            ) : activeTemplate.requiresConsent ? (
                              <>
                                <Mail size={11} className="text-sky-500" />
                                Opcional · Preferencia {activeTemplate.requiresConsent}
                              </>
                            ) : (
                              <>
                                <ShieldCheck size={11} className="text-emerald-500" />
                                Transaccional / Servicio
                              </>
                            )}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-text-primary leading-snug break-words">
                          {activeTemplate.name}
                        </h3>
                        <p className="text-xs text-text-secondary leading-relaxed">
                          {activeTemplate.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div preset="compact">
                          <GlassSegmentedTabs
                            id="admin-email-viewport-tabs"
                            size="sm"
                            ariaLabel="Tamaño de pantalla de vista previa"
                            value={previewViewport}
                            onChange={setPreviewViewport}
                            items={[
                              { value: 'desktop', label: 'PC', icon: Monitor },
                              { value: 'mobile', label: 'Móvil', icon: Smartphone },
                            ]}
                          />
                        </div>
                        <div preset="compact">
                          <GlassSegmentedTabs
                            id="admin-email-format-tabs"
                            size="sm"
                            ariaLabel="Formato de vista previa"
                            value={previewFormat}
                            onChange={setPreviewFormat}
                            items={[
                              { value: 'visual', label: 'Correo', icon: Eye },
                              { value: 'html', label: 'HTML', icon: Code2 },
                            ]}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Metadatos reales del mensaje */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-black/5 dark:bg-white/5 text-xs border border-black/5 dark:border-white/5">
                      <div className="min-w-0 sm:col-span-2">
                        <span className="font-bold text-text-muted uppercase text-[10px] mr-1.5">Asunto:</span>
                        <span className="font-extrabold text-text-primary break-words">{activeTemplate.subject}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-text-muted uppercase text-[10px] mr-1.5">De:</span>
                        <span className="font-mono text-[11px] text-text-secondary break-all">{activeTemplate.from}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-text-muted uppercase text-[10px] mr-1.5">Reply-To:</span>
                        <span className="font-mono text-[11px] text-text-secondary break-all">{activeTemplate.replyTo}</span>
                      </div>
                    </div>
                  </div>

                  {/* Lienzo sandboxed fiel al cliente de correo */}
                  <div className="p-3 sm:p-5 bg-slate-200/70 dark:bg-slate-950/60 flex justify-center overflow-x-auto">
                    {previewFormat === 'visual' ? (
                      <div
                        className={`w-full transition-all duration-200 rounded-2xl overflow-hidden shadow-lg ring-1 ring-black/10 dark:ring-white/10 bg-[#f1f5f9] ${
                          previewViewport === 'mobile' ? 'max-w-[375px]' : 'max-w-[680px]'
                        }`}>
                        <iframe
                          ref={iframeRef}
                          key={`${activeTemplate.id}-${previewViewport}`}
                          title={`Vista previa de ${activeTemplate.name}`}
                          srcDoc={previewSrcDoc}
                          sandbox="allow-same-origin"
                          onLoad={syncIframeHeight}
                          style={{ height: `${iframeHeight}px` }}
                          className="w-full border-0 block bg-[#f1f5f9]"
                        />
                      </div>
                    ) : (
                      <div className="w-full rounded-2xl bg-slate-950 text-slate-100 p-4 border border-white/10 overflow-x-auto max-h-[620px] custom-scrollbar space-y-4">
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
                            HTML enviado por SMTP
                          </div>
                          <pre className="text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-all">
                            {activeTemplate.html || ''}
                          </pre>
                        </div>
                        {activeTemplate.text && (
                          <div className="pt-3 border-t border-white/10">
                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
                              Versión texto plano (fallback)
                            </div>
                            <pre className="text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-words text-emerald-300">
                              {activeTemplate.text}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminEmails;
