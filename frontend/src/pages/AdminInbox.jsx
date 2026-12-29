/* frontend/src/pages/AdminInbox.jsx */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowDown,
  ArrowDownWideNarrow,
  ArrowUp,
  ArrowUpNarrowWide,
  AtSign,
  Ban,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Equal,
  Eye,
  FileText,
  Flame,
  Folder,
  Globe,
  Handshake,
  Image as ImageIcon,
  Inbox,
  Layers,
  LifeBuoy,
  Mail,
  MailOpen,
  Minus,
  Paperclip,
  Plus,
  Receipt,
  RefreshCw,
  Reply,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from 'glisse';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import CustomSelect from '../components/CustomSelect';
import ConfirmationModal from '../components/ConfirmationModal';
import ModalPortal from '../components/ModalPortal';
import InboxAttachmentViewerModal from '../components/Admin/InboxAttachmentViewerModal';
import Spinner from '../components/Spinner';
import useModalLock from '../hooks/useModalLock';
import { useToast } from '../hooks/useToast';
import {
  deleteInboxMessage,
  deleteInboxRule,
  getInboxAccounts,
  getInboxMessageDetail,
  getInboxMessages,
  getInboxRules,
  moveInboxMessage,
  replyInboxMessage,
  updateInboxMessageFlags,
  updateInboxMessageMeta,
  upsertInboxRule,
} from '../services/adminService';

const FOLDER_TABS = [
  { value: 'INBOX', label: 'Recibidos', icon: Inbox },
  { value: 'SENT', label: 'Enviados', icon: Send },
  { value: 'SPAM', label: 'Spam', icon: ShieldAlert },
  { value: 'TRASH', label: 'Papelera', icon: Trash2 },
];

const OptionLabel = ({ Icon, iconClass, text }) => (
  <span className="inline-flex items-center gap-2 min-w-0">
    {Icon && <Icon size={14} className={`shrink-0 ${iconClass || ''}`} />}
    <span className="truncate">{text}</span>
  </span>
);

const buildOptions = (defs) =>
  defs.map(({ value, text, Icon, iconClass }) => ({
    value,
    text,
    Icon,
    iconClass,
    searchText: text,
    label: <OptionLabel Icon={Icon} iconClass={iconClass} text={text} />,
  }));

const PRIORITY_DEFS = [
  { value: 'none', text: 'Sin prioridad', Icon: Minus, iconClass: 'text-slate-400' },
  { value: 'urgent', text: 'Urgente', Icon: Flame, iconClass: 'text-red-500' },
  { value: 'high', text: 'Alta', Icon: ArrowUp, iconClass: 'text-amber-500' },
  { value: 'normal', text: 'Normal', Icon: Equal, iconClass: 'text-sky-500' },
  { value: 'low', text: 'Baja', Icon: ArrowDown, iconClass: 'text-slate-400' },
];

const PRIORITY_OPTIONS = buildOptions(PRIORITY_DEFS);

const PRIORITY_FILTER_OPTIONS = buildOptions([
  { value: 'all', text: 'Todas las prioridades', Icon: Layers, iconClass: 'text-text-secondary' },
  ...PRIORITY_DEFS,
]);

const CATEGORY_DEFS = [
  { value: 'none', text: 'Sin categoría', Icon: Tag, iconClass: 'text-slate-400' },
  { value: 'support', text: 'Soporte', Icon: LifeBuoy, iconClass: 'text-sky-500' },
  { value: 'partner', text: 'Colaboración', Icon: Handshake, iconClass: 'text-emerald-500' },
  { value: 'privacy', text: 'Privacidad / RGPD', Icon: ShieldCheck, iconClass: 'text-violet-500' },
  { value: 'billing', text: 'Facturación', Icon: Receipt, iconClass: 'text-amber-500' },
  { value: 'spam', text: 'Spam', Icon: Ban, iconClass: 'text-red-500' },
  { value: 'other', text: 'Otros', Icon: Folder, iconClass: 'text-slate-400' },
];

const CATEGORY_OPTIONS = buildOptions(CATEGORY_DEFS);

const CATEGORY_FILTER_OPTIONS = buildOptions([
  { value: 'all', text: 'Todas las categorías', Icon: Tags, iconClass: 'text-text-secondary' },
  ...CATEGORY_DEFS,
]);

const READ_FILTER_OPTIONS = buildOptions([
  { value: 'all', text: 'Todos', Icon: Inbox, iconClass: 'text-text-secondary' },
  { value: 'unread', text: 'No leídos', Icon: Mail, iconClass: 'text-accent' },
]);

const RULE_MATCH_OPTIONS = buildOptions([
  { value: 'email', text: 'Solo este remitente', Icon: AtSign, iconClass: 'text-accent' },
  { value: 'domain', text: 'Todo el dominio', Icon: Globe, iconClass: 'text-sky-500' },
]);

const RULE_MAILBOX_OPTIONS = buildOptions([
  { value: 'all', text: 'Las 3 cuentas', Icon: Layers, iconClass: 'text-accent' },
  { value: 'support', text: 'Solo Soporte', Icon: LifeBuoy, iconClass: 'text-sky-500' },
  { value: 'notifications', text: 'Solo Notificaciones', Icon: Bell, iconClass: 'text-amber-500' },
  { value: 'privacy', text: 'Solo Privacidad', Icon: ShieldCheck, iconClass: 'text-violet-500' },
]);

const PRIORITY_STYLES = {
  urgent: 'bg-red-500/15 text-red-500 border-red-500/30',
  high: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  normal: 'bg-sky-500/15 text-sky-500 border-sky-500/30',
  low: 'bg-slate-500/15 text-text-secondary border-glass-border',
  none: 'bg-transparent text-text-secondary border-glass-border',
};

const CATEGORY_STYLES = {
  support: 'bg-sky-500/12 text-sky-500 border-sky-500/25',
  partner: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  privacy: 'bg-violet-500/12 text-violet-500 border-violet-500/25',
  billing: 'bg-amber-500/12 text-amber-500 border-amber-500/25',
  spam: 'bg-red-500/15 text-red-500 border-red-500/30',
  other: 'bg-slate-500/12 text-text-secondary border-glass-border',
  none: 'bg-transparent text-text-secondary border-glass-border',
};

const renderBadge = (options, stylesMap, val) => {
  const opt = options.find((o) => o.value === val);
  const text = opt?.text || val;
  const Icon = opt?.Icon;
  const cls = stylesMap[val] || stylesMap.none;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${cls}`}>
      {Icon && <Icon size={10} className="shrink-0" />}
      <span>{text}</span>
    </span>
  );
};

const formatShortDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
};

const formatFullDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatBytes = (bytes) => {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

const buildSandboxedEmailDoc = (bodyHtml) => `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <base target="_blank" />
    <style>
      html, body {
        margin: 0;
        padding: 16px;
        background: #ffffff;
        color: #0f172a;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
        font-size: 14px;
        line-height: 1.6;
        word-break: break-word;
      }
      img { max-width: 100%; height: auto; }
      table { max-width: 100%; }
      a { color: #0284c7; }
    </style>
  </head>
  <body>${bodyHtml || ''}</body>
</html>`;

const storageGet = (k, fallback) => {
  try {
    const v = localStorage.getItem(k);
    return v !== null ? v : fallback;
  } catch {
    return fallback;
  }
};

const RulesModal = ({ open, onClose, rules, onRefresh, addToast }) => {
  useModalLock(open);
  const [matchType, setMatchType] = useState('email');
  const [matchValue, setMatchValue] = useState('');
  const [priority, setPriority] = useState('urgent');
  const [category, setCategory] = useState('support');
  const [scope, setScope] = useState('all');
  const [saving, setSaving] = useState(false);
  const [ruleToDelete, setRuleToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  if (!open) return null;

  const handleAddRule = async (e) => {
    e.preventDefault();
    if (!matchValue.trim()) {
      addToast('Escribe un correo o dominio.', 'error');
      return;
    }
    setSaving(true);
    try {
      await upsertInboxRule({
        match_type: matchType,
        match_value: matchValue.trim().toLowerCase(),
        priority,
        category,
        is_spam: category === 'spam',
        mailbox: scope === 'all' ? null : scope,
      });
      setMatchValue('');
      addToast('Regla automática guardada.', 'success');
      await onRefresh();
    } catch (err) {
      addToast(err?.message || 'No se pudo guardar la regla.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRule = async () => {
    if (!ruleToDelete) return;
    setDeleting(true);
    try {
      await deleteInboxRule(ruleToDelete.id);
      addToast('Regla eliminada.', 'success');
      setRuleToDelete(null);
      await onRefresh();
    } catch (err) {
      addToast(err?.message || 'No se pudo eliminar la regla.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[220] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-2xl max-h-[88vh] flex flex-col bg-bg-primary border border-glass-border rounded-t-[32px] sm:rounded-3xl shadow-2xl overflow-hidden pb-[var(--safe-bottom)] sm:pb-0 animate-[slide-up_0.25s_ease-out] sm:animate-[scale-in_0.2s_ease-out]"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar reglas"
            className="w-full py-2.5 flex justify-center sm:hidden shrink-0"
          >
            <span className="w-12 h-1.5 bg-black/20 dark:bg-white/25 rounded-full block" />
          </button>

          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-glass-border shrink-0">
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-text-primary flex items-center gap-2">
                <Sparkles size={17} className="text-accent shrink-0" />
                <span>Reglas automáticas</span>
              </h3>
              <p className="text-xs text-text-secondary">
                Los próximos correos de estos remitentes o dominios se categorizarán solos.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="w-9 h-9 rounded-full bg-bg-secondary border border-glass-border flex items-center justify-center text-text-secondary hover:text-text-primary shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          <div className="overflow-y-auto p-5 space-y-5 flex-1">
            <form onSubmit={handleAddRule} className="p-4 rounded-2xl bg-bg-secondary border border-glass-border space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-text-primary">
                <Plus size={14} className="text-accent" />
                <span>Añadir regla manual</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomSelect
                  value={matchType}
                  onChange={setMatchType}
                  options={RULE_MATCH_OPTIONS}
                  placeholder="Tipo de coincidencia"
                />
                <input
                  type="text"
                  value={matchValue}
                  onChange={(e) => setMatchValue(e.target.value)}
                  placeholder={matchType === 'domain' ? 'ejemplo.com' : 'remitente@ejemplo.com'}
                  className="w-full h-10 px-3.5 rounded-xl bg-bg-primary border border-glass-border text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
                />
                <CustomSelect
                  value={priority}
                  onChange={setPriority}
                  options={PRIORITY_OPTIONS}
                  placeholder="Prioridad"
                />
                <CustomSelect
                  value={category}
                  onChange={setCategory}
                  options={CATEGORY_OPTIONS}
                  placeholder="Categoría"
                />
                <CustomSelect
                  value={scope}
                  onChange={setScope}
                  options={RULE_MAILBOX_OPTIONS}
                  placeholder="Aplicar a"
                />
                <Button
                  type="submit"
                  variant="filled"
                  tint="var(--color-accent)"
                  disabled={saving}
                  data-glisse-refraction="off"
                  className="w-full h-10 !rounded-xl !text-xs !font-black"
                >
                  {saving ? 'Guardando…' : 'Guardar regla'}
                </Button>
              </div>
            </form>

            <div className="space-y-2.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-text-secondary">
                Reglas guardadas ({rules.length})
              </h4>
              {rules.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-glass-border text-xs text-text-secondary">
                  Aún no hay reglas. Cuando categorices un correo con la casilla «Recordar para futuros correos» activa, aparecerá aquí automáticamente.
                </div>
              ) : (
                <div className="space-y-2">
                  {rules.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-bg-secondary border border-glass-border"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-text-primary truncate">
                            {r.match_type === 'domain' ? `@${r.match_value}` : r.match_value}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-glass-border text-text-secondary">
                            {r.match_type === 'domain' ? 'Dominio' : 'Correo'}
                          </span>
                          {r.mailbox && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-glass-border text-text-secondary">
                              {r.mailbox}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {r.priority && r.priority !== 'none' && renderBadge(PRIORITY_OPTIONS, PRIORITY_STYLES, r.priority)}
                          {r.category && r.category !== 'none' && renderBadge(CATEGORY_OPTIONS, CATEGORY_STYLES, r.category)}
                          {r.is_spam && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border border-red-500/30 bg-red-500/15 text-red-500">
                              <Ban size={10} className="shrink-0" />
                              Auto-Spam
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRuleToDelete(r)}
                        aria-label="Eliminar regla"
                        className="w-9 h-9 rounded-xl border border-glass-border bg-bg-primary text-text-secondary hover:text-red-500 hover:border-red-500/30 flex items-center justify-center shrink-0 transition"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {ruleToDelete && (
        <ConfirmationModal
          title="Eliminar regla automática"
          message={`Los futuros correos de "${ruleToDelete.match_value}" dejarán de categorizarse automáticamente.`}
          confirmText="Eliminar"
          isLoading={deleting}
          onConfirm={handleDeleteRule}
          onCancel={() => setRuleToDelete(null)}
        />
      )}
    </ModalPortal>
  );
};

export default function AdminInbox() {
  const { addToast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);

  const [mailbox, setMailbox] = useState(() => storageGet('admin_inbox_mailbox', 'support'));
  const [folder, setFolder] = useState(() => storageGet('admin_inbox_folder', 'INBOX'));
  const [sortOrder, setSortOrder] = useState(() => (storageGet('admin_inbox_sort', 'desc') === 'asc' ? 'asc' : 'desc'));
  const [priorityFilter, setPriorityFilter] = useState(() => storageGet('admin_inbox_priority_filter', 'all'));
  const [categoryFilter, setCategoryFilter] = useState(() => storageGet('admin_inbox_category_filter', 'all'));
  const [readFilter, setReadFilter] = useState(() => storageGet('admin_inbox_read_filter', 'all'));
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [messages, setMessages] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [refreshingSilent, setRefreshingSilent] = useState(false);
  const lastSyncRef = useRef(0);
  const [listError, setListError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [partialScan, setPartialScan] = useState(false);

  const [selectedSummary, setSelectedSummary] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [bodyMode, setBodyMode] = useState('html');
  const [iframeHeight, setIframeHeight] = useState(320);
  const iframeRef = useRef(null);

  // Estado de categorización del mensaje abierto
  const [metaPriority, setMetaPriority] = useState('none');
  const [metaCategory, setMetaCategory] = useState('none');
  const [metaNotes, setMetaNotes] = useState('');
  const [saveAsRule, setSaveAsRule] = useState(true);
  const [ruleMatchType, setRuleMatchType] = useState('email');
  const [savingMeta, setSavingMeta] = useState(false);

  // Respuesta
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Modales de confirmación y reglas
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deletingMsg, setDeletingMsg] = useState(false);
  const [confirmSpam, setConfirmSpam] = useState(null);
  const [markSenderSpam, setMarkSenderSpam] = useState(true);
  const [movingSpam, setMovingSpam] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rules, setRules] = useState([]);
  const [activeAttachment, setActiveAttachment] = useState(null);

  useModalLock(mobileDetailOpen);

  useEffect(() => {
    try {
      localStorage.setItem('admin_inbox_mailbox', mailbox);
      localStorage.setItem('admin_inbox_folder', folder);
      localStorage.setItem('admin_inbox_sort', sortOrder);
      localStorage.setItem('admin_inbox_priority_filter', priorityFilter);
      localStorage.setItem('admin_inbox_category_filter', categoryFilter);
      localStorage.setItem('admin_inbox_read_filter', readFilter);
    } catch {}
  }, [mailbox, folder, sortOrder, priorityFilter, categoryFilter, readFilter]);

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const res = await getInboxAccounts();
      setAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
    } catch {
      setAccounts([]);
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  const loadRules = useCallback(async () => {
    try {
      const res = await getInboxRules();
      setRules(Array.isArray(res?.rules) ? res.rules : []);
    } catch {
      setRules([]);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
    loadRules();
  }, [loadAccounts, loadRules]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.key === mailbox) || null,
    [accounts, mailbox]
  );

  const loadMessages = useCallback(async (opts = {}) => {
    const targetPage = opts.page ?? page;
    const silent = Boolean(opts.silent);
    if (silent) setRefreshingSilent(true);
    else setLoadingList(true);
    if (!silent) setListError(null);
    try {
      const res = await getInboxMessages({
        mailbox,
        folder,
        page: targetPage,
        limit: 20,
        sort: sortOrder,
        search: searchQuery,
        priority: priorityFilter,
        category: categoryFilter,
        unreadOnly: readFilter === 'unread' ? 'true' : '',
      });
      setMessages(Array.isArray(res?.messages) ? res.messages : []);
      setTotalPages(res?.totalPages || 1);
      setTotalCount(Number(res?.total || 0));
      setPartialScan(Boolean(res?.partialScan));
      if (folder === 'INBOX' && typeof res?.unreadCount === 'number') {
        setAccounts((prev) =>
          prev.map((a) => (a.key === mailbox ? { ...a, unreadCount: res.unreadCount } : a))
        );
      }
      lastSyncRef.current = Date.now();
    } catch (err) {
      if (!silent) {
        setMessages([]);
        setTotalPages(1);
        setTotalCount(0);
        setListError({
          message: err?.message || 'No se pudo cargar la bandeja.',
          code: err?.code || null,
        });
      }
    } finally {
      if (silent) setRefreshingSilent(false);
      else setLoadingList(false);
    }
  }, [mailbox, folder, page, sortOrder, searchQuery, priorityFilter, categoryFilter, readFilter]);

  useEffect(() => {
    if (activeAccount && !activeAccount.imapConfigured) {
      setMessages([]);
      setListError(null);
      return;
    }
    loadMessages();
  }, [loadMessages, activeAccount?.imapConfigured]);

  // Auto-actualización suave (cada 90 s) solo con la pestaña visible y sin bloquear DonDominio
  useEffect(() => {
    if (activeAccount && !activeAccount.imapConfigured) return undefined;

    const runSilentSync = () => {
      if (document.visibilityState !== 'visible') return;
      if (replyOpen || loadingList || loadingDetail || rulesOpen || activeAttachment || confirmDelete || confirmSpam) return;
      loadMessages({ silent: true });
    };

    const interval = setInterval(runSilentSync, 90000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncRef.current > 45000) {
        runSilentSync();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [
    activeAccount?.imapConfigured,
    loadAccounts,
    loadMessages,
    replyOpen,
    loadingList,
    loadingDetail,
    rulesOpen,
    activeAttachment,
    confirmDelete,
    confirmSpam,
  ]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleOpenMessage = async (msg) => {
    setSelectedSummary(msg);
    setDetail(null);
    setReplyOpen(false);
    setReplyText('');
    setMetaPriority(msg.priority || 'normal');
    setMetaCategory(msg.category || 'none');
    setMetaNotes(msg.notes || '');
    setSaveAsRule(true);
    setRuleMatchType('email');
    setBodyMode('html');
    if (window.innerWidth < 1024) {
      setMobileDetailOpen(true);
    }

    setLoadingDetail(true);
    try {
      const res = await getInboxMessageDetail(msg.uid, {
        mailbox,
        folder,
        markRead: !msg.seen,
      });
      const full = res?.message || null;
      setDetail(full);
      if (full) {
        setMetaPriority(full.priority || 'normal');
        setMetaCategory(full.category || 'none');
        setMetaNotes(full.notes || '');
        setBodyMode(full.html ? 'html' : 'text');
        setMessages((prev) =>
          prev.map((m) => (m.uid === msg.uid ? { ...m, seen: true } : m))
        );
        setAccounts((prev) =>
          prev.map((a) =>
            a.key === mailbox && !msg.seen && a.unreadCount > 0 && folder === 'INBOX'
              ? { ...a, unreadCount: a.unreadCount - 1 }
              : a
          )
        );
      }
    } catch (err) {
      addToast(err?.message || 'Error al abrir el correo.', 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleToggleSeen = async (msg) => {
    const nextSeen = !msg.seen;
    try {
      await updateInboxMessageFlags(msg.uid, { mailbox, folder, seen: nextSeen });
      setMessages((prev) => prev.map((m) => (m.uid === msg.uid ? { ...m, seen: nextSeen } : m)));
      if (detail?.uid === msg.uid) setDetail((d) => (d ? { ...d, seen: nextSeen } : d));
      if (selectedSummary?.uid === msg.uid) setSelectedSummary((s) => (s ? { ...s, seen: nextSeen } : s));
      loadAccounts();
    } catch (err) {
      addToast(err?.message || 'No se pudo cambiar el estado de lectura.', 'error');
    }
  };

  const handleToggleFlag = async (msg) => {
    const nextFlag = !msg.flagged;
    try {
      await updateInboxMessageFlags(msg.uid, { mailbox, folder, flagged: nextFlag });
      setMessages((prev) => prev.map((m) => (m.uid === msg.uid ? { ...m, flagged: nextFlag } : m)));
      if (detail?.uid === msg.uid) setDetail((d) => (d ? { ...d, flagged: nextFlag } : d));
    } catch (err) {
      addToast(err?.message || 'No se pudo destacar el correo.', 'error');
    }
  };

  const persistMetaValues = async ({
    priorityVal,
    categoryVal,
    notesVal,
    withRule = false,
    silentToast = false,
  }) => {
    const target = detail || selectedSummary;
    if (!target) return;
    setSavingMeta(true);
    try {
      const res = await updateInboxMessageMeta(target.uid, {
        mailbox,
        folder,
        messageKey: target.messageKey,
        senderEmail: target.fromEmail,
        priority: priorityVal,
        category: categoryVal,
        isSpam: categoryVal === 'spam',
        notes: notesVal,
        saveRule: withRule,
        ruleMatchType,
        ruleScopeAll: true,
      });
      const updated = res?.meta;
      const nextPriority = updated?.priority ?? priorityVal;
      const nextCategory = updated?.category ?? categoryVal;
      const nextIsSpam = updated?.isSpam ?? categoryVal === 'spam';
      const nextNotes = updated?.notes ?? notesVal;
      setMessages((prev) =>
        prev.map((m) =>
          m.uid === target.uid
            ? {
                ...m,
                priority: nextPriority,
                category: nextCategory,
                isSpam: nextIsSpam,
                notes: nextNotes,
                metaSource: 'message',
              }
            : withRule && m.fromEmail && target.fromEmail && m.fromEmail === target.fromEmail && m.metaSource !== 'message'
            ? {
                ...m,
                priority: nextPriority,
                category: nextCategory,
                isSpam: nextIsSpam,
                metaSource: 'rule_email',
              }
            : m
        )
      );
      if (selectedSummary?.uid === target.uid) {
        setSelectedSummary((s) =>
          s ? { ...s, priority: nextPriority, category: nextCategory, isSpam: nextIsSpam, notes: nextNotes, metaSource: 'message' } : s
        );
      }
      if (detail?.uid === target.uid) {
        setDetail((d) =>
          d ? { ...d, priority: nextPriority, category: nextCategory, isSpam: nextIsSpam, notes: nextNotes, metaSource: 'message' } : d
        );
      }
      if (res?.savedRule) {
        loadRules();
        addToast('Categoría y regla automática guardadas.', 'success');
      } else if (!silentToast) {
        addToast('Guardado.', 'success');
      }
    } catch (err) {
      addToast(err?.message || 'Error al guardar categorización.', 'error');
      throw err;
    } finally {
      setSavingMeta(false);
    }
  };

  const handlePriorityChange = async (nextPriority) => {
    const prev = metaPriority;
    setMetaPriority(nextPriority);
    try {
      await persistMetaValues({
        priorityVal: nextPriority,
        categoryVal: metaCategory,
        notesVal: metaNotes,
        withRule: false,
      });
    } catch {
      setMetaPriority(prev);
    }
  };

  const handleCategoryChange = async (nextCategory) => {
    const prev = metaCategory;
    setMetaCategory(nextCategory);
    try {
      await persistMetaValues({
        priorityVal: metaPriority,
        categoryVal: nextCategory,
        notesVal: metaNotes,
        withRule: false,
      });
    } catch {
      setMetaCategory(prev);
    }
  };

  const handleSaveMeta = async () => {
    try {
      await persistMetaValues({
        priorityVal: metaPriority,
        categoryVal: metaCategory,
        notesVal: metaNotes,
        withRule: saveAsRule,
      });
    } catch {}
  };

  const handleConfirmMoveSpam = async () => {
    if (!confirmSpam) return;
    setMovingSpam(true);
    const targetFolder = folder === 'SPAM' ? 'INBOX' : 'SPAM';
    try {
      const res = await moveInboxMessage(confirmSpam.uid, {
        mailbox,
        folder,
        targetFolder,
        messageKey: confirmSpam.messageKey,
        senderEmail: confirmSpam.fromEmail,
        markSenderSpam: targetFolder === 'SPAM' && markSenderSpam,
      });
      addToast(
        targetFolder === 'SPAM'
          ? res?.movedToFolder
            ? markSenderSpam
              ? 'Movido a Spam y remitente recordado.'
              : 'Correo movido a Spam.'
            : 'Etiquetado como Spam en la app.'
          : 'Correo devuelto a Recibidos.',
        'success'
      );
      setConfirmSpam(null);
      setMobileDetailOpen(false);
      setSelectedSummary(null);
      setDetail(null);
      loadMessages();
      loadAccounts();
      loadRules();
    } catch (err) {
      addToast(err?.message || 'No se pudo mover el correo.', 'error');
    } finally {
      setMovingSpam(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeletingMsg(true);
    try {
      const permanent = folder === 'TRASH';
      const res = await deleteInboxMessage(confirmDelete.uid, {
        mailbox,
        folder,
        permanent,
      });
      addToast(
        res?.deletedPermanently ? 'Correo eliminado definitivamente.' : 'Correo movido a la Papelera.',
        'success'
      );
      setConfirmDelete(null);
      setMobileDetailOpen(false);
      setSelectedSummary(null);
      setDetail(null);
      loadMessages();
      loadAccounts();
    } catch (err) {
      addToast(err?.message || 'No se pudo borrar el correo.', 'error');
    } finally {
      setDeletingMsg(false);
    }
  };

  const handleSendReply = async () => {
    if (!detail) return;
    const recipient = detail.replyTo?.[0]?.email || detail.fromEmail;
    if (!recipient) {
      addToast('Este correo no tiene dirección de respuesta.', 'error');
      return;
    }
    if (replyText.trim().length < 2) {
      addToast('Escribe tu respuesta antes de enviar.', 'error');
      return;
    }
    setSendingReply(true);
    try {
      await replyInboxMessage(detail.uid, {
        mailbox,
        to: recipient,
        subject: detail.subject,
        text: replyText.trim(),
        inReplyTo: detail.messageId,
        references: [detail.references, detail.messageId].filter(Boolean).join(' ').trim(),
      });
      addToast(`Respuesta enviada desde ${activeAccount?.email || mailbox}.`, 'success');
      setReplyText('');
      setReplyOpen(false);
      setMessages((prev) => prev.map((m) => (m.uid === detail.uid ? { ...m, answered: true } : m)));
    } catch (err) {
      addToast(err?.message || 'Error al enviar la respuesta.', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const syncIframeHeight = () => {
    try {
      const doc = iframeRef.current?.contentWindow?.document;
      if (doc?.body) {
        const h = Math.min(Math.max(doc.body.scrollHeight + 24, 240), 1100);
        setIframeHeight(h);
      }
    } catch {}
  };

  const mailboxTabs = useMemo(() => {
    const defaults = [
      { key: 'support', label: 'Soporte' },
      { key: 'notifications', label: 'Notif.' },
      { key: 'privacy', label: 'Privacidad' },
    ];
    return defaults.map((def) => {
      const acc = accounts.find((a) => a.key === def.key);
      const badge = acc?.unreadCount > 0 ? ` (${acc.unreadCount})` : '';
      return {
        value: def.key,
        label: `${def.label}${badge}`,
        icon: Mail,
      };
    });
  }, [accounts]);

  const sortTabs = useMemo(
    () => [
      { value: 'desc', label: 'Recientes', icon: ArrowDownWideNarrow },
      { value: 'asc', label: 'Antiguos', icon: ArrowUpNarrowWide },
    ],
    []
  );

  const renderMessageDetail = (isMobileSheet = false) => {
    const current = detail || selectedSummary;
    if (!current) {
      return (
        <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center p-8 text-text-secondary">
          <Inbox size={36} className="opacity-35 mb-3" />
          <p className="text-sm font-bold text-text-primary">Selecciona un correo</p>
          <p className="text-xs mt-1 max-w-xs">
            Lee el mensaje completo, categorízalo con reglas automáticas, márcalo como spam o responde directamente desde la cuenta.
          </p>
        </div>
      );
    }

    return (
      <div className="flex flex-col h-full min-h-0">
        {/* Cabecera de acciones */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-glass-border shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isMobileSheet && (
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                aria-label="Volver"
                className="w-9 h-9 rounded-full bg-bg-secondary border border-glass-border flex items-center justify-center text-text-primary mr-1"
              >
                <ChevronLeft size={16} />
              </button>
            )}
            <Button
              type="button"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => handleToggleSeen(current)}
              className="!rounded-full !px-3 !py-1.5 !text-xs !font-bold"
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                {current.seen ? <Mail size={13} /> : <MailOpen size={13} />}
                {current.seen ? 'No leído' : 'Leído'}
              </span>
            </Button>
            <Button
              type="button"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => setConfirmSpam(current)}
              className="!rounded-full !px-3 !py-1.5 !text-xs !font-bold"
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-amber-500">
                <AlertOctagon size={13} />
                {folder === 'SPAM' ? 'No es spam' : 'Spam'}
              </span>
            </Button>
            <Button
              type="button"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => setConfirmDelete(current)}
              className="!rounded-full !px-3 !py-1.5 !text-xs !font-bold"
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-red-500">
                <Trash2 size={13} />
                {folder === 'TRASH' ? 'Eliminar' : 'Borrar'}
              </span>
            </Button>
          </div>
          {folder !== 'SENT' && detail && (
            <Button
              type="button"
              variant="filled"
              size="sm"
              tint="var(--color-accent)"
              data-glisse-refraction="off"
              onClick={() => setReplyOpen((prev) => !prev)}
              className="!rounded-full !px-3.5 !py-1.5 !text-xs !font-black"
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Reply size={13} />
                Responder
              </span>
            </Button>
          )}
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-black text-text-primary leading-snug break-words">
              {current.subject}
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
              <div className="min-w-0">
                <span className="font-bold text-text-primary">
                  {current.fromName || current.fromEmail || 'Desconocido'}
                </span>
                {current.fromName && current.fromEmail && (
                  <span className="ml-1.5 break-all">&lt;{current.fromEmail}&gt;</span>
                )}
              </div>
              <span className="shrink-0">{formatFullDate(current.date)}</span>
            </div>
            {(current.metaSource === 'rule_email' || current.metaSource === 'rule_domain') && (
              <div className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent border border-accent/25">
                <Sparkles size={10} />
                Categorizado automáticamente ({current.metaSource === 'rule_domain' ? 'regla de dominio' : 'regla de remitente'})
              </div>
            )}
          </div>

          {/* Categorización persistente con Custom Select */}
          <div className="p-3.5 rounded-2xl bg-bg-secondary border border-glass-border space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-text-secondary">
                Clasificación y regla automática
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-text-secondary mb-1">Prioridad</label>
                <CustomSelect
                  value={metaPriority}
                  onChange={handlePriorityChange}
                  options={PRIORITY_OPTIONS}
                  placeholder="Prioridad"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-text-secondary mb-1">Categoría</label>
                <CustomSelect
                  value={metaCategory}
                  onChange={handleCategoryChange}
                  options={CATEGORY_OPTIONS}
                  placeholder="Categoría"
                />
              </div>
            </div>

            <textarea
              rows={2}
              value={metaNotes}
              onChange={(e) => setMetaNotes(e.target.value)}
              placeholder="Nota interna (opcional, solo visible para admin)…"
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-glass-border text-xs text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent resize-none"
            />

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-between">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none min-w-0">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={saveAsRule}
                  onClick={() => setSaveAsRule((v) => !v)}
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                    saveAsRule
                      ? 'bg-accent border-accent text-accent-contrast'
                      : 'bg-bg-primary border-glass-border text-transparent'
                  }`}
                >
                  <Check size={12} strokeWidth={3} />
                </button>
                <span className="text-xs text-text-secondary leading-snug">
                  Recordar para futuros correos
                </span>
              </label>

              {saveAsRule && (
                <div className="w-full sm:w-44 shrink-0">
                  <CustomSelect
                    value={ruleMatchType}
                    onChange={setRuleMatchType}
                    options={RULE_MATCH_OPTIONS}
                    placeholder="Alcance"
                    triggerClassName="!py-2 !text-xs"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="filled"
                size="sm"
                tint="var(--color-accent)"
                disabled={savingMeta}
                data-glisse-refraction="off"
                onClick={handleSaveMeta}
                className="!rounded-full !px-4 !py-1.5 !text-xs !font-black"
              >
                {savingMeta ? 'Guardando…' : 'Guardar nota y regla'}
              </Button>
            </div>
          </div>

          {/* Formulario de respuesta */}
          {replyOpen && detail && (
            <div className="p-3.5 rounded-2xl bg-bg-secondary border border-accent/35 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-text-primary truncate">
                  Responder a: {detail.replyTo?.[0]?.email || detail.fromEmail}
                </span>
                <span className="text-[11px] text-text-secondary shrink-0">
                  Desde {activeAccount?.email}
                </span>
              </div>
              <textarea
                rows={4}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Escribe tu respuesta..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-bg-primary border border-glass-border text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
              />
              {activeAccount && !activeAccount.smtpConfigured && (
                <p className="text-[11px] text-amber-500">
                  Configura <code>{activeAccount.missingEnvHint}</code> en el servidor para enviar respuestas desde esta cuenta.
                </p>
              )}
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  data-glisse-refraction="off"
                  onClick={() => setReplyOpen(false)}
                  className="!rounded-full !px-3.5 !py-1.5 !text-xs !font-bold"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="filled"
                  size="sm"
                  tint="var(--color-accent)"
                  disabled={sendingReply || !replyText.trim()}
                  data-glisse-refraction="off"
                  onClick={handleSendReply}
                  className="!rounded-full !px-4 !py-1.5 !text-xs !font-black"
                >
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <Send size={13} />
                    {sendingReply ? 'Enviando…' : 'Enviar respuesta'}
                  </span>
                </Button>
              </div>
            </div>
          )}

          {/* Cuerpo del correo */}
          {loadingDetail ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-text-secondary">
              <Spinner size={26} />
              <span className="text-xs">Cargando mensaje desde IMAP…</span>
            </div>
          ) : detail ? (
            <div className="space-y-3">
              {detail.html && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                    Contenido del correo
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setBodyMode('html')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        bodyMode === 'html'
                          ? 'bg-accent/15 text-accent border-accent/30'
                          : 'bg-bg-secondary text-text-secondary border-glass-border'
                      }`}
                    >
                      <Eye size={11} /> Vista HTML
                    </button>
                    <button
                      type="button"
                      onClick={() => setBodyMode('text')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        bodyMode === 'text'
                          ? 'bg-accent/15 text-accent border-accent/30'
                          : 'bg-bg-secondary text-text-secondary border-glass-border'
                      }`}
                    >
                      <Code2 size={11} /> Texto
                    </button>
                  </div>
                </div>
              )}

              {detail.html && bodyMode === 'html' ? (
                <div className="rounded-2xl overflow-hidden border border-glass-border bg-white">
                  <iframe
                    ref={iframeRef}
                    title={`email-${detail.uid}`}
                    sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
                    srcDoc={buildSandboxedEmailDoc(detail.html)}
                    onLoad={syncIframeHeight}
                    style={{ width: '100%', height: `${iframeHeight}px`, border: 'none', display: 'block' }}
                  />
                </div>
              ) : (
                <pre className="p-4 rounded-2xl bg-bg-secondary border border-glass-border text-xs sm:text-sm text-text-primary whitespace-pre-wrap break-words font-sans leading-relaxed">
                  {detail.text || '(Mensaje sin texto)'}
                </pre>
              )}

              {Array.isArray(detail.attachments) && detail.attachments.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-bg-secondary border border-glass-border space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-text-primary">
                    <Paperclip size={13} className="text-accent" />
                    <span>Adjuntos ({detail.attachments.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {detail.attachments.map((att, idx) => {
                      const attIndex = typeof att.index === 'number' ? att.index : idx;
                      const isPdfAtt = Boolean(
                        att.isPdf ||
                        String(att.contentType || '').toLowerCase().includes('pdf') ||
                        String(att.filename || '').toLowerCase().endsWith('.pdf')
                      );
                      const isImgAtt = Boolean(
                        !isPdfAtt && (att.isImage || String(att.contentType || '').toLowerCase().startsWith('image/'))
                      );
                      const AttIcon = isPdfAtt ? FileText : isImgAtt ? ImageIcon : Paperclip;
                      return (
                        <button
                          key={`${att.filename}-${attIndex}`}
                          type="button"
                          onClick={() => setActiveAttachment({ ...att, index: attIndex })}
                          className="inline-flex items-center gap-2 text-[11px] font-semibold px-3 py-1.5 rounded-xl bg-bg-primary border border-glass-border text-text-primary hover:border-accent hover:text-accent transition cursor-pointer"
                        >
                          <AttIcon size={13} className={isPdfAtt ? 'text-red-500 shrink-0' : isImgAtt ? 'text-sky-500 shrink-0' : 'text-accent shrink-0'} />
                          <span className="truncate max-w-[180px] sm:max-w-[240px]">{att.filename}</span>
                          <span className="text-text-secondary font-normal whitespace-nowrap">· {formatBytes(att.size)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-text-primary flex items-center gap-2">
            <Inbox size={20} className="text-accent" />
            <span>Bandeja de entrada real</span>
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Gestiona en tiempo real Soporte, Notificaciones y Privacidad con reglas automáticas.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="glass"
            size="sm"
            data-glisse-refraction="off"
            onClick={() => setRulesOpen(true)}
            className="!rounded-full !px-3.5 !py-2 !text-xs !font-bold"
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Settings2 size={14} />
              Reglas ({rules.length})
            </span>
          </Button>
          <Button
            type="button"
            variant="glass"
            size="sm"
            data-glisse-refraction="off"
            onClick={() => {
              loadAccounts();
              loadMessages();
            }}
            className="!rounded-full !px-3.5 !py-2 !text-xs !font-bold"
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <RefreshCw size={14} className={loadingList || loadingAccounts || refreshingSilent ? 'animate-spin' : ''} />
              Actualizar
            </span>
          </Button>
        </div>
      </div>

      {/* Deslizante Glisse de las 3 cuentas */}
      <div className="flex flex-col gap-2.5">
        <GlassSegmentedTabs
          id="admin-inbox-mailbox-tabs"
          ariaLabel="Cuentas de correo"
          value={mailbox}
          onChange={(val) => {
            setMailbox(val);
            setPage(1);
            setSelectedSummary(null);
            setDetail(null);
            setMobileDetailOpen(false);
          }}
          items={mailboxTabs}
          size="md"
          scrollable
          fullWidth
        />

        {/* Deslizante Glisse de carpetas */}
        <GlassSegmentedTabs
          id="admin-inbox-folder-tabs"
          ariaLabel="Carpetas de correo"
          value={folder}
          onChange={(val) => {
            setFolder(val);
            setPage(1);
            setSelectedSummary(null);
            setDetail(null);
            setMobileDetailOpen(false);
          }}
          items={FOLDER_TABS}
          size="sm"
          scrollable
        />
      </div>

      {/* Aviso si la cuenta aún no tiene credenciales IMAP en el servidor */}
      {activeAccount && !activeAccount.imapConfigured && (
        <div className="p-4 sm:p-5 rounded-3xl bg-bg-secondary border border-amber-500/30 space-y-2">
          <div className="flex items-start gap-3">
            <ShieldAlert size={20} className="text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-xs sm:text-sm min-w-0">
              <p className="font-black text-text-primary">
                Falta conectar la cuenta {activeAccount.email}
              </p>
              <p className="text-text-secondary leading-relaxed">
                Añade la contraseña del buzón en <code className="px-1.5 py-0.5 rounded bg-bg-primary border border-glass-border text-text-primary">backend/.env</code> del servidor y reinicia la API:
              </p>
              <pre className="p-3 rounded-xl bg-bg-primary border border-glass-border text-[11px] sm:text-xs text-text-primary overflow-x-auto">
{`${activeAccount.missingEnvHint.split(' ')[0]}=tu_contraseña_de_dondominio
EMAIL_IMAP_HOST=${activeAccount.imapHost || 'imap.dondominio.com'}
EMAIL_IMAP_PORT=${activeAccount.imapPort || 993}`}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Barra de filtros + orden por fecha */}
      <div className="p-3 sm:p-4 rounded-3xl bg-bg-secondary border border-glass-border space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
          <form onSubmit={handleSearchSubmit} className="lg:col-span-5 relative flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar asunto, remitente o nota..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-bg-primary border border-glass-border text-xs sm:text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
              />
            </div>
            <Button
              type="submit"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              className="!rounded-xl !px-3.5 !h-10 !text-xs !font-bold shrink-0"
            >
              Buscar
            </Button>
          </form>

          <div className="lg:col-span-7 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <div className="flex-1 min-w-0">
              <CustomSelect
                value={priorityFilter}
                onChange={(v) => { setPriorityFilter(v); setPage(1); }}
                options={PRIORITY_FILTER_OPTIONS}
                placeholder="Prioridad"
              />
            </div>
            <div className="flex-1 min-w-0">
              <CustomSelect
                value={categoryFilter}
                onChange={(v) => { setCategoryFilter(v); setPage(1); }}
                options={CATEGORY_FILTER_OPTIONS}
                placeholder="Categoría"
              />
            </div>
            <div className="sm:w-36 shrink-0">
              <CustomSelect
                value={readFilter}
                onChange={(v) => { setReadFilter(v); setPage(1); }}
                options={READ_FILTER_OPTIONS}
                placeholder="Estado"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-glass-border/60">
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span>
              {totalCount} correo{totalCount === 1 ? '' : 's'}
              {activeAccount ? ` · ${activeAccount.email}` : ''}
            </span>
            {partialScan && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
                Últimos 150 analizados
              </span>
            )}
          </div>
          <GlassSegmentedTabs
            id="admin-inbox-sort-tabs"
            ariaLabel="Ordenar por fecha"
            value={sortOrder}
            onChange={(val) => {
              setSortOrder(val);
              setPage(1);
            }}
            items={sortTabs}
            size="sm"
          />
        </div>
      </div>

      {/* Layout Split Responsive: lista + detalle (en móvil el detalle abre en modal bottom sheet) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 rounded-3xl bg-bg-secondary border border-glass-border overflow-hidden">
          {loadingList ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-text-secondary">
              <Spinner size={28} />
              <span className="text-xs">Sincronizando bandeja IMAP…</span>
            </div>
          ) : listError ? (
            <div className="p-6 text-center space-y-2">
              <AlertOctagon size={28} className="mx-auto text-red-500/80" />
              <p className="text-sm font-bold text-text-primary">No se pudo conectar</p>
              <p className="text-xs text-text-secondary">{listError.message}</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="py-14 px-5 text-center text-text-secondary">
              <Inbox size={32} className="mx-auto opacity-35 mb-2" />
              <p className="text-sm font-bold text-text-primary">No hay correos aquí</p>
              <p className="text-xs mt-1">
                {activeAccount && !activeAccount.imapConfigured
                  ? 'Conecta la cuenta para empezar a recibir y gestionar mensajes.'
                  : 'Prueba a cambiar los filtros o la carpeta seleccionada.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-glass-border">
              {messages.map((msg) => {
                const isSelected = selectedSummary?.uid === msg.uid;
                const isAuto = msg.metaSource === 'rule_email' || msg.metaSource === 'rule_domain';
                return (
                  <div
                    key={`${msg.mailbox}-${msg.folder}-${msg.uid}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenMessage(msg)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenMessage(msg);
                      }
                    }}
                    className={`w-full text-left p-3.5 sm:p-4 transition cursor-pointer ${
                      isSelected
                        ? 'bg-accent/10 border-l-[3px] border-l-accent'
                        : !msg.seen
                        ? 'bg-bg-primary/60 hover:bg-bg-primary'
                        : 'hover:bg-bg-primary/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {!msg.seen && (
                          <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-label="No leído" />
                        )}
                        <span className={`text-xs sm:text-sm truncate ${!msg.seen ? 'font-black text-text-primary' : 'font-semibold text-text-primary/90'}`}>
                          {msg.fromName || msg.fromEmail || 'Desconocido'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {msg.hasAttachments && <Paperclip size={12} className="text-text-secondary" />}
                        <button
                          type="button"
                          aria-label={msg.flagged ? 'Quitar destacado' : 'Destacar'}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFlag(msg);
                          }}
                          className={`p-0.5 transition ${msg.flagged ? 'text-amber-500' : 'text-text-secondary/40 hover:text-amber-500'}`}
                        >
                          <Star size={13} fill={msg.flagged ? 'currentColor' : 'none'} />
                        </button>
                        <span className="text-[11px] text-text-secondary whitespace-nowrap">
                          {formatShortDate(msg.date)}
                        </span>
                      </div>
                    </div>

                    <p className={`text-xs sm:text-[13px] mt-1 line-clamp-1 ${!msg.seen ? 'font-bold text-text-primary' : 'text-text-secondary'}`}>
                      {msg.subject}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {renderBadge(PRIORITY_OPTIONS, PRIORITY_STYLES, msg.priority || 'normal')}
                      {renderBadge(CATEGORY_OPTIONS, CATEGORY_STYLES, msg.category || 'none')}
                      {(isAuto || msg.metaSource === 'auto_form') && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-accent/12 text-accent border border-accent/25 inline-flex items-center gap-0.5">
                          <Sparkles size={9} /> Auto
                        </span>
                      )}
                      {msg.answered && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-glass-border text-text-secondary">
                          Respondido
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-glass-border bg-bg-primary/40">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-glass-border text-xs font-bold text-text-primary disabled:opacity-40"
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <span className="text-xs text-text-secondary font-semibold">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-glass-border text-xs font-bold text-text-primary disabled:opacity-40"
              >
                Siguiente <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Panel de lectura escritorio */}
        <div className="hidden lg:flex lg:col-span-7 flex-col rounded-3xl bg-bg-secondary border border-glass-border overflow-hidden min-h-[540px] max-h-[82vh]">
          {renderMessageDetail(false)}
        </div>
      </div>

      {/* Bottom sheet móvil */}
      {mobileDetailOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[210] lg:hidden flex items-end bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]"
            onClick={() => setMobileDetailOpen(false)}
          >
            <div
              className="w-full max-h-[92vh] h-[90vh] flex flex-col bg-bg-primary border-t border-glass-border rounded-t-[32px] overflow-hidden pb-[var(--safe-bottom)] animate-[slide-up_0.25s_ease-out]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                aria-label="Cerrar correo"
                className="w-full py-2.5 flex justify-center shrink-0"
              >
                <span className="w-12 h-1.5 bg-black/20 dark:bg-white/25 rounded-full block" />
              </button>
              <div className="flex-1 min-h-0 flex flex-col">
                {renderMessageDetail(true)}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal de confirmación de borrado */}
      {confirmDelete && (
        <ConfirmationModal
          title={folder === 'TRASH' ? 'Eliminar definitivamente' : 'Mover a la Papelera'}
          message={
            folder === 'TRASH'
              ? `¿Seguro que quieres borrar para siempre "${confirmDelete.subject}"? Esta acción no se puede deshacer.`
              : `¿Quieres mover "${confirmDelete.subject}" a la Papelera?`
          }
          confirmText={folder === 'TRASH' ? 'Eliminar para siempre' : 'Mover a Papelera'}
          isLoading={deletingMsg}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      {/* Modal de confirmación de Spam */}
      {confirmSpam && (
        <ConfirmationModal
          title={folder === 'SPAM' ? 'Sacar de Spam' : 'Marcar como Spam'}
          message={
            folder === 'SPAM'
              ? `¿Devolver "${confirmSpam.subject}" a la bandeja de entrada?`
              : `¿Mover "${confirmSpam.subject}" a la carpeta Spam?`
          }
          confirmText={folder === 'SPAM' ? 'No es spam' : 'Marcar como Spam'}
          confirmVariant={folder === 'SPAM' ? 'accent' : 'danger'}
          isLoading={movingSpam}
          onConfirm={handleConfirmMoveSpam}
          onCancel={() => setConfirmSpam(null)}
        >
          {folder !== 'SPAM' && confirmSpam.fromEmail && (
            <label className="mb-5 flex items-center justify-center gap-2.5 cursor-pointer select-none text-left">
              <button
                type="button"
                role="checkbox"
                aria-checked={markSenderSpam}
                onClick={() => setMarkSenderSpam((v) => !v)}
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                  markSenderSpam
                    ? 'bg-accent border-accent text-accent-contrast'
                    : 'bg-bg-secondary border-glass-border text-transparent'
                }`}
              >
                <Check size={12} strokeWidth={3} />
              </button>
              <span className="text-xs text-text-secondary">
                Recordar <strong className="text-text-primary">{confirmSpam.fromEmail}</strong> como Spam para futuros correos
              </span>
            </label>
          )}
        </ConfirmationModal>
      )}

      {/* Modal de reglas guardadas */}
      <RulesModal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        rules={rules}
        onRefresh={loadRules}
        addToast={addToast}
      />

      {/* Visor responsive de PDF, imágenes y adjuntos */}
      <InboxAttachmentViewerModal
        open={Boolean(activeAttachment)}
        attachment={activeAttachment}
        mailbox={mailbox}
        folder={folder}
        uid={detail?.uid}
        onClose={() => setActiveAttachment(null)}
      />
    </div>
  );
}
