/* mobile/src/components/admin/AdminInbox.tsx */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { File as ExpoFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  AlertOctagon,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Eye,
  Inbox,
  Mail,
  MailOpen,
  Paperclip,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Settings2,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import { getContrastTextColor } from '@/utils/colorUtils';
import { LiquidCloseButton } from '@/components/ui/GlassButton';
import { LiquidGlassSlidingTabs } from '@/components/ui/LiquidGlassSlidingTabs';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import ConfirmBottomSheet from '@/components/modals/ConfirmBottomSheet';
import { AdminCard } from '@/components/admin/AdminUI';
import { API_BASE_URL } from '@/services/apiClient';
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
} from '@/services/adminService';

interface PickerOption {
  value: string;
  label: string;
  icon: string;
  color: string;
}

const PRIORITY_OPTIONS: PickerOption[] = [
  { value: 'none', label: 'Sin prioridad', icon: 'minus', color: '#94a3b8' },
  { value: 'urgent', label: 'Urgente', icon: 'fire', color: '#ef4444' },
  { value: 'high', label: 'Alta', icon: 'arrow-up', color: '#f59e0b' },
  { value: 'normal', label: 'Normal', icon: 'equals', color: '#0ea5e9' },
  { value: 'low', label: 'Baja', icon: 'arrow-down', color: '#94a3b8' },
];

const PRIORITY_FILTER_OPTIONS: PickerOption[] = [
  { value: 'all', label: 'Todas las prioridades', icon: 'layer-group', color: '#94a3b8' },
  ...PRIORITY_OPTIONS,
];

const CATEGORY_OPTIONS: PickerOption[] = [
  { value: 'none', label: 'Sin categoría', icon: 'tag', color: '#94a3b8' },
  { value: 'support', label: 'Soporte', icon: 'life-ring', color: '#0ea5e9' },
  { value: 'partner', label: 'Colaboración', icon: 'handshake', color: '#10b981' },
  { value: 'privacy', label: 'Privacidad / RGPD', icon: 'shield-alt', color: '#8b5cf6' },
  { value: 'billing', label: 'Facturación', icon: 'receipt', color: '#f59e0b' },
  { value: 'spam', label: 'Spam', icon: 'ban', color: '#ef4444' },
  { value: 'other', label: 'Otros', icon: 'folder', color: '#94a3b8' },
];

const CATEGORY_FILTER_OPTIONS: PickerOption[] = [
  { value: 'all', label: 'Todas las categorías', icon: 'tags', color: '#94a3b8' },
  ...CATEGORY_OPTIONS,
];

const READ_OPTIONS: PickerOption[] = [
  { value: 'all', label: 'Todos', icon: 'inbox', color: '#94a3b8' },
  { value: 'unread', label: 'No leídos', icon: 'envelope', color: '#38bdf8' },
];

const RULE_MATCH_OPTIONS: PickerOption[] = [
  { value: 'email', label: 'Solo este remitente', icon: 'at', color: '#38bdf8' },
  { value: 'domain', label: 'Todo el dominio', icon: 'globe', color: '#0ea5e9' },
];

const RULE_MAILBOX_OPTIONS: PickerOption[] = [
  { value: 'all', label: 'Las 3 cuentas', icon: 'layer-group', color: '#38bdf8' },
  { value: 'support', label: 'Solo Soporte', icon: 'life-ring', color: '#0ea5e9' },
  { value: 'notifications', label: 'Solo Notificaciones', icon: 'bell', color: '#f59e0b' },
  { value: 'privacy', label: 'Solo Privacidad', icon: 'shield-alt', color: '#8b5cf6' },
];

const FOLDER_TABS = [
  { key: 'INBOX', label: 'Recibidos' },
  { key: 'SENT', label: 'Enviados' },
  { key: 'SPAM', label: 'Spam' },
  { key: 'TRASH', label: 'Papelera' },
];

const SORT_TABS = [
  { key: 'desc', label: 'Recientes' },
  { key: 'asc', label: 'Antiguos' },
];

const formatShortDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
};

const formatFullDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatBytes = (bytes?: number) => {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

const optionOf = (options: PickerOption[], val: string) =>
  options.find((o) => o.value === val) || options[0];

const buildHtmlDoc = (bodyHtml: string) => `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      html, body {
        margin: 0; padding: 14px;
        background: #ffffff; color: #0f172a;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
        font-size: 14px; line-height: 1.55; word-break: break-word;
      }
      img { max-width: 100%; height: auto; }
      table { max-width: 100%; }
      a { color: #0284c7; }
    </style>
  </head>
  <body>${bodyHtml || ''}</body>
</html>`;

export default function AdminInbox() {
  const theme = useAppStore((s: any) => s.theme) || 'oled';
  const token = useAppStore((s: any) => s.token);
  const colors = useAppColors();
  const toast = useToast();
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const contrastText = getContrastTextColor(colors.tint);
  const surfaceSubtle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)';
  const borderColor = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.10)';

  const [accounts, setAccounts] = useState<any[]>([]);
  const [mailbox, setMailbox] = useState('support');
  const [folder, setFolder] = useState('INBOX');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [readFilter, setReadFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [messages, setMessages] = useState<any[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [selectedSummary, setSelectedSummary] = useState<any>(null);
  const [detail, setDetail] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [bodyMode, setBodyMode] = useState<'html' | 'text'>('html');

  const [metaPriority, setMetaPriority] = useState('none');
  const [metaCategory, setMetaCategory] = useState('none');
  const [metaNotes, setMetaNotes] = useState('');
  const [saveAsRule, setSaveAsRule] = useState(true);
  const [ruleMatchType, setRuleMatchType] = useState('email');
  const [savingMeta, setSavingMeta] = useState(false);

  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [openingAttIdx, setOpeningAttIdx] = useState<number | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<any>(null);
  const [deletingMsg, setDeletingMsg] = useState(false);
  const [confirmSpam, setConfirmSpam] = useState<any>(null);
  const [markSenderSpam, setMarkSenderSpam] = useState(true);
  const [movingSpam, setMovingSpam] = useState(false);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [rules, setRules] = useState<any[]>([]);
  const [newRuleType, setNewRuleType] = useState('email');
  const [newRuleValue, setNewRuleValue] = useState('');
  const [newRulePriority, setNewRulePriority] = useState('urgent');
  const [newRuleCategory, setNewRuleCategory] = useState('support');
  const [newRuleScope, setNewRuleScope] = useState('all');
  const [savingRule, setSavingRule] = useState(false);
  const [ruleToDelete, setRuleToDelete] = useState<any>(null);

  const [pickerState, setPickerState] = useState<{
    title: string;
    options: PickerOption[];
    value: string;
    onSelect: (val: string) => void;
  } | null>(null);

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    toast?.showToast?.(msg, type);
  };

  const loadAccounts = useCallback(async () => {
    try {
      const res: any = await getInboxAccounts();
      setAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
    } catch {
      setAccounts([]);
    }
  }, []);

  const loadRules = useCallback(async () => {
    try {
      const res: any = await getInboxRules();
      setRules(Array.isArray(res?.rules) ? res.rules : []);
    } catch {
      setRules([]);
    }
  }, []);

  const loadMessages = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingList(true);
      if (!silent) setListError(null);
      try {
        const res: any = await getInboxMessages({
          mailbox,
          folder,
          page,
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
        if (folder === 'INBOX' && typeof res?.unreadCount === 'number') {
          setAccounts((prev) =>
            prev.map((a) => (a.key === mailbox ? { ...a, unreadCount: res.unreadCount } : a))
          );
        }
      } catch (err: any) {
        if (!silent) {
          setMessages([]);
          setListError(err?.message || 'No se pudo cargar la bandeja.');
        }
      } finally {
        if (!silent) setLoadingList(false);
      }
    },
    [mailbox, folder, page, sortOrder, searchQuery, priorityFilter, categoryFilter, readFilter]
  );

  useEffect(() => {
    loadAccounts();
    loadRules();
  }, [loadAccounts, loadRules]);

  useEffect(() => {
    loadMessages(false);
  }, [loadMessages]);

  // Refresco suave cada 90 s (solo con app activa y sin modales abiertos)
  const busyRef = useRef(false);
  busyRef.current = Boolean(detailOpen || rulesOpen || confirmDelete || confirmSpam || pickerState || replyOpen || loadingList);
  useEffect(() => {
    const id = setInterval(() => {
      if (AppState.currentState === 'active' && !busyRef.current) {
        loadMessages(true);
      }
    }, 90000);
    return () => clearInterval(id);
  }, [loadMessages]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.key === mailbox) || null,
    [accounts, mailbox]
  );

  const mailboxTabs = useMemo(() => {
    const defs = [
      { key: 'support', label: 'Soporte' },
      { key: 'notifications', label: 'Notif.' },
      { key: 'privacy', label: 'Privacidad' },
    ];
    return defs.map((d) => {
      const acc = accounts.find((a) => a.key === d.key);
      return {
        key: d.key,
        label: acc?.unreadCount > 0 ? `${d.label} (${acc.unreadCount})` : d.label,
      };
    });
  }, [accounts]);

  const openPicker = (
    title: string,
    options: PickerOption[],
    value: string,
    onSelect: (val: string) => void
  ) => setPickerState({ title, options, value, onSelect });

  const handleOpenMessage = async (msg: any) => {
    setSelectedSummary(msg);
    setDetail(null);
    setReplyOpen(false);
    setReplyText('');
    setMetaPriority(msg.priority || 'none');
    setMetaCategory(msg.category || 'none');
    setMetaNotes(msg.notes || '');
    setSaveAsRule(true);
    setRuleMatchType('email');
    setBodyMode('html');
    setDetailOpen(true);
    setLoadingDetail(true);
    try {
      const res: any = await getInboxMessageDetail(msg.uid, {
        mailbox,
        folder,
        markRead: !msg.seen,
      });
      const full = res?.message || null;
      setDetail(full);
      if (full) {
        setMetaPriority(full.priority || 'none');
        setMetaCategory(full.category || 'none');
        setMetaNotes(full.notes || '');
        setBodyMode(full.html ? 'html' : 'text');
        setMessages((prev) => prev.map((m) => (m.uid === msg.uid ? { ...m, seen: true } : m)));
        setAccounts((prev) =>
          prev.map((a) =>
            a.key === mailbox && !msg.seen && a.unreadCount > 0 && folder === 'INBOX'
              ? { ...a, unreadCount: a.unreadCount - 1 }
              : a
          )
        );
      }
    } catch (err: any) {
      notify(err?.message || 'Error al abrir el correo.', 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleToggleSeen = async (msg: any) => {
    const nextSeen = !msg.seen;
    try {
      await updateInboxMessageFlags(msg.uid, { mailbox, folder, seen: nextSeen });
      setMessages((prev) => prev.map((m) => (m.uid === msg.uid ? { ...m, seen: nextSeen } : m)));
      if (detail?.uid === msg.uid) setDetail((d: any) => (d ? { ...d, seen: nextSeen } : d));
      if (selectedSummary?.uid === msg.uid) setSelectedSummary((s: any) => (s ? { ...s, seen: nextSeen } : s));
      loadAccounts();
    } catch (err: any) {
      notify(err?.message || 'No se pudo cambiar el estado.', 'error');
    }
  };

  const handleToggleFlag = async (msg: any) => {
    const nextFlag = !msg.flagged;
    try {
      await updateInboxMessageFlags(msg.uid, { mailbox, folder, flagged: nextFlag });
      setMessages((prev) => prev.map((m) => (m.uid === msg.uid ? { ...m, flagged: nextFlag } : m)));
      if (detail?.uid === msg.uid) setDetail((d: any) => (d ? { ...d, flagged: nextFlag } : d));
    } catch (err: any) {
      notify(err?.message || 'No se pudo destacar.', 'error');
    }
  };

  const handleSaveMeta = async () => {
    const target = detail || selectedSummary;
    if (!target) return;
    setSavingMeta(true);
    try {
      const res: any = await updateInboxMessageMeta(target.uid, {
        mailbox,
        folder,
        messageKey: target.messageKey,
        senderEmail: target.fromEmail,
        priority: metaPriority,
        category: metaCategory,
        isSpam: metaCategory === 'spam',
        notes: metaNotes,
        saveRule: saveAsRule,
        ruleMatchType,
        ruleScopeAll: true,
      });
      setMessages((prev) =>
        prev.map((m) =>
          m.uid === target.uid
            ? { ...m, priority: metaPriority, category: metaCategory, notes: metaNotes, metaSource: 'message' }
            : saveAsRule && m.fromEmail && target.fromEmail && m.fromEmail === target.fromEmail && m.metaSource !== 'message'
            ? { ...m, priority: metaPriority, category: metaCategory, metaSource: 'rule_email' }
            : m
        )
      );
      if (res?.savedRule) {
        loadRules();
        notify('Categoría y regla automática guardadas.');
      } else {
        notify('Categorización guardada.');
      }
    } catch (err: any) {
      notify(err?.message || 'Error al guardar categorización.', 'error');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleConfirmSpam = async () => {
    if (!confirmSpam) return;
    setMovingSpam(true);
    const targetFolder = folder === 'SPAM' ? 'INBOX' : 'SPAM';
    try {
      await moveInboxMessage(confirmSpam.uid, {
        mailbox,
        folder,
        targetFolder,
        messageKey: confirmSpam.messageKey,
        senderEmail: confirmSpam.fromEmail,
        markSenderSpam: targetFolder === 'SPAM' && markSenderSpam,
      });
      notify(targetFolder === 'SPAM' ? 'Correo movido a Spam.' : 'Correo devuelto a Recibidos.');
      setConfirmSpam(null);
      setDetailOpen(false);
      setDetail(null);
      loadMessages(false);
      loadAccounts();
      loadRules();
    } catch (err: any) {
      notify(err?.message || 'No se pudo mover el correo.', 'error');
    } finally {
      setMovingSpam(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeletingMsg(true);
    try {
      const permanent = folder === 'TRASH';
      const res: any = await deleteInboxMessage(confirmDelete.uid, {
        mailbox,
        folder,
        permanent,
      });
      notify(res?.deletedPermanently ? 'Eliminado definitivamente.' : 'Movido a la Papelera.');
      setConfirmDelete(null);
      setDetailOpen(false);
      setDetail(null);
      loadMessages(false);
      loadAccounts();
    } catch (err: any) {
      notify(err?.message || 'No se pudo borrar el correo.', 'error');
    } finally {
      setDeletingMsg(false);
    }
  };

  const handleSendReply = async () => {
    if (!detail) return;
    const recipient = detail.replyTo?.[0]?.email || detail.fromEmail;
    if (!recipient || replyText.trim().length < 2) return;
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
      notify(`Respuesta enviada desde ${activeAccount?.email || mailbox}.`);
      setReplyText('');
      setReplyOpen(false);
      setMessages((prev) => prev.map((m) => (m.uid === detail.uid ? { ...m, answered: true } : m)));
    } catch (err: any) {
      notify(err?.message || 'Error al enviar respuesta.', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleOpenAttachment = async (att: any, idx: number) => {
    if (!detail?.uid) return;
    const attIndex = typeof att.index === 'number' ? att.index : idx;
    setOpeningAttIdx(attIndex);
    try {
      const safeName = String(att.filename || `adjunto-${attIndex + 1}`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const target = new ExpoFile(Paths.cache, `pfg_mail_${detail.uid}_${attIndex}_${safeName}`);
      const url = `${API_BASE_URL}/admin/inbox/messages/${detail.uid}/attachments/${attIndex}?mailbox=${encodeURIComponent(mailbox)}&folder=${encodeURIComponent(folder)}&download=true`;
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const downloaded = await ExpoFile.downloadFileAsync(url, target, { headers });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(downloaded.uri, {
          mimeType: att.isPdf ? 'application/pdf' : att.contentType || undefined,
          dialogTitle: att.filename || 'Abrir adjunto',
        });
      } else {
        notify('Archivo descargado en caché.');
      }
    } catch (err: any) {
      notify(err?.message || 'No se pudo abrir el adjunto.', 'error');
    } finally {
      setOpeningAttIdx(null);
    }
  };

  const handleAddRule = async () => {
    if (!newRuleValue.trim()) {
      notify('Introduce un correo o dominio.', 'error');
      return;
    }
    setSavingRule(true);
    try {
      await upsertInboxRule({
        match_type: newRuleType,
        match_value: newRuleValue.trim().toLowerCase(),
        priority: newRulePriority,
        category: newRuleCategory,
        is_spam: newRuleCategory === 'spam',
        mailbox: newRuleScope === 'all' ? null : newRuleScope,
      });
      setNewRuleValue('');
      notify('Regla automática guardada.');
      loadRules();
    } catch (err: any) {
      notify(err?.message || 'No se pudo guardar la regla.', 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const renderPickerChip = (label: string, opt: PickerOption, onPress: () => void) => (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.selectChip, { backgroundColor: surfaceSubtle, borderColor }]}
    >
      <FontAwesome5 name={opt.icon} size={12} color={opt.color} />
      <Text style={[styles.selectChipText, { color: colors.text }]} numberOfLines={1}>
        {label || opt.label}
      </Text>
      <ChevronDown size={14} color={colors.textSecondary} />
    </TouchableOpacity>
  );

  const renderBadge = (options: PickerOption[], val: string) => {
    const opt = optionOf(options, val);
    return (
      <View
        style={[
          styles.badge,
          {
            backgroundColor: `${opt.color}1F`,
            borderColor: `${opt.color}48`,
          },
        ]}
      >
        <FontAwesome5 name={opt.icon} size={9} color={opt.color} />
        <Text style={[styles.badgeText, { color: opt.color }]}>{opt.label}</Text>
      </View>
    );
  };

  const current = detail || selectedSummary;

  return (
    <View style={{ gap: 12 }}>
      {/* Acciones rápidas */}
      <View style={styles.topActions}>
        <TouchableOpacity
          onPress={() => setRulesOpen(true)}
          style={[styles.actionPill, { backgroundColor: colors.card, borderColor }]}
        >
          <Settings2 size={14} color={colors.text} />
          <Text style={[styles.actionPillText, { color: colors.text }]}>Reglas ({rules.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            loadAccounts();
            loadMessages(false);
          }}
          style={[styles.actionPill, { backgroundColor: colors.card, borderColor }]}
        >
          <RefreshCw size={14} color={colors.tint} />
          <Text style={[styles.actionPillText, { color: colors.text }]}>Actualizar</Text>
        </TouchableOpacity>
      </View>

      {/* Deslizante Glisse de cuentas */}
      <LiquidGlassSlidingTabs
        items={mailboxTabs}
        selectedKey={mailbox}
        onSelect={(k) => {
          setMailbox(k);
          setPage(1);
          setDetail(null);
          setSelectedSummary(null);
        }}
        height={40}
      />

      {/* Deslizante Glisse de carpetas */}
      <LiquidGlassSlidingTabs
        items={FOLDER_TABS}
        selectedKey={folder}
        onSelect={(k) => {
          setFolder(k);
          setPage(1);
          setDetail(null);
          setSelectedSummary(null);
        }}
        height={36}
      />

      {/* Filtros y orden */}
      <AdminCard style={{ gap: 10 }}>
        <View style={styles.searchRow}>
          <View style={[styles.searchBox, { backgroundColor: surfaceSubtle, borderColor }]}>
            <Search size={15} color={colors.textSecondary} />
            <TextInput
              value={searchInput}
              onChangeText={setSearchInput}
              onSubmitEditing={() => {
                setPage(1);
                setSearchQuery(searchInput.trim());
              }}
              placeholder="Buscar asunto o remitente..."
              placeholderTextColor={colors.textSecondary}
              style={[styles.searchInput, { color: colors.text }]}
              returnKeyType="search"
            />
          </View>
          <TouchableOpacity
            onPress={() => {
              setPage(1);
              setSearchQuery(searchInput.trim());
            }}
            style={[styles.searchBtn, { backgroundColor: colors.tint }]}
          >
            <Text style={{ color: contrastText, fontWeight: '800', fontSize: 12 }}>Buscar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterGrid}>
          {renderPickerChip(
            optionOf(PRIORITY_FILTER_OPTIONS, priorityFilter).label,
            optionOf(PRIORITY_FILTER_OPTIONS, priorityFilter),
            () =>
              openPicker('Filtrar por prioridad', PRIORITY_FILTER_OPTIONS, priorityFilter, (v) => {
                setPriorityFilter(v);
                setPage(1);
              })
          )}
          {renderPickerChip(
            optionOf(CATEGORY_FILTER_OPTIONS, categoryFilter).label,
            optionOf(CATEGORY_FILTER_OPTIONS, categoryFilter),
            () =>
              openPicker('Filtrar por categoría', CATEGORY_FILTER_OPTIONS, categoryFilter, (v) => {
                setCategoryFilter(v);
                setPage(1);
              })
          )}
          {renderPickerChip(
            optionOf(READ_OPTIONS, readFilter).label,
            optionOf(READ_OPTIONS, readFilter),
            () =>
              openPicker('Estado de lectura', READ_OPTIONS, readFilter, (v) => {
                setReadFilter(v);
                setPage(1);
              })
          )}
        </View>

        <View style={styles.sortRow}>
          <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }}>
            {totalCount} correo{totalCount === 1 ? '' : 's'}
            {activeAccount ? ` · ${activeAccount.label}` : ''}
          </Text>
          <View style={{ width: 190 }}>
            <LiquidGlassSlidingTabs
              items={SORT_TABS}
              selectedKey={sortOrder}
              onSelect={(k) => {
                setSortOrder(k as 'desc' | 'asc');
                setPage(1);
              }}
              height={32}
            />
          </View>
        </View>
      </AdminCard>

      {/* Lista de correos */}
      <AdminCard style={{ padding: 0, overflow: 'hidden' }}>
        {loadingList ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.tint} />
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>Sincronizando bandeja IMAP…</Text>
          </View>
        ) : listError ? (
          <View style={styles.centerBox}>
            <AlertOctagon size={26} color="#ef4444" />
            <Text style={{ fontSize: 13, color: colors.text, fontWeight: '700', textAlign: 'center' }}>{listError}</Text>
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.centerBox}>
            <Inbox size={30} color={colors.textSecondary} style={{ opacity: 0.45 }} />
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>No hay correos aquí</Text>
          </View>
        ) : (
          <View>
            {messages.map((msg, i) => {
              const isAuto = msg.metaSource === 'rule_email' || msg.metaSource === 'rule_domain';
              return (
                <Pressable
                  key={`${msg.mailbox}-${msg.folder}-${msg.uid}`}
                  onPress={() => handleOpenMessage(msg)}
                  style={[
                    styles.msgRow,
                    {
                      borderTopWidth: i > 0 ? StyleSheet.hairlineWidth : 0,
                      borderTopColor: borderColor,
                      backgroundColor: !msg.seen ? `${colors.tint}0F` : 'transparent',
                    },
                  ]}
                >
                  <View style={styles.msgTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      {!msg.seen && <View style={[styles.unreadDot, { backgroundColor: colors.tint }]} />}
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 13,
                          fontWeight: msg.seen ? '600' : '800',
                          color: colors.text,
                          flex: 1,
                        }}
                      >
                        {msg.fromName || msg.fromEmail || 'Desconocido'}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {msg.hasAttachments && <Paperclip size={12} color={colors.textSecondary} />}
                      <TouchableOpacity
                        hitSlop={8}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          handleToggleFlag(msg);
                        }}
                      >
                        <Star
                          size={14}
                          color={msg.flagged ? '#f59e0b' : colors.textSecondary}
                          fill={msg.flagged ? '#f59e0b' : 'none'}
                        />
                      </TouchableOpacity>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                        {formatShortDate(msg.date)}
                      </Text>
                    </View>
                  </View>

                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 13,
                      color: msg.seen ? colors.textSecondary : colors.text,
                      fontWeight: msg.seen ? '400' : '700',
                    }}
                  >
                    {msg.subject}
                  </Text>

                  {(msg.priority !== 'none' || msg.category !== 'none' || isAuto || msg.answered) && (
                    <View style={styles.badgeRow}>
                      {msg.priority && msg.priority !== 'none' && renderBadge(PRIORITY_OPTIONS, msg.priority)}
                      {msg.category && msg.category !== 'none' && renderBadge(CATEGORY_OPTIONS, msg.category)}
                      {isAuto && (
                        <View style={[styles.badge, { backgroundColor: `${colors.tint}1F`, borderColor: `${colors.tint}48` }]}>
                          <FontAwesome5 name="magic" size={9} color={colors.tint} />
                          <Text style={[styles.badgeText, { color: colors.tint }]}>Auto</Text>
                        </View>
                      )}
                      {msg.answered && (
                        <View style={[styles.badge, { backgroundColor: surfaceSubtle, borderColor }]}>
                          <Text style={[styles.badgeText, { color: colors.textSecondary }]}>Respondido</Text>
                        </View>
                      )}
                    </View>
                  )}
                </Pressable>
              );
            })}

            {totalPages > 1 && (
              <View style={[styles.pager, { borderTopColor: borderColor }]}>
                <TouchableOpacity
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  style={[styles.pageBtn, { borderColor, opacity: page <= 1 ? 0.4 : 1 }]}
                >
                  <ChevronLeft size={14} color={colors.text} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>Anterior</Text>
                </TouchableOpacity>
                <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '700' }}>
                  {page} / {totalPages}
                </Text>
                <TouchableOpacity
                  disabled={page >= totalPages}
                  onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                  style={[styles.pageBtn, { borderColor, opacity: page >= totalPages ? 0.4 : 1 }]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>Siguiente</Text>
                  <ChevronRight size={14} color={colors.text} />
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </AdminCard>

      {/* Sheet Detalle del Correo */}
      <SwipeableBottomSheet
        scrollable
        visible={detailOpen && Boolean(current)}
        onClose={() => setDetailOpen(false)}
        isDark={isDark}
        backgroundColor={colors.card}
        maxHeight="92%"
        avoidKeyboard
      >
        <View style={[styles.sheetHeader, { borderBottomColor: borderColor }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }} numberOfLines={2}>
              {current?.subject || '(Sin asunto)'}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
              {current?.fromName || current?.fromEmail} · {formatFullDate(current?.date)}
            </Text>
          </View>
          <LiquidCloseButton onPress={() => setDetailOpen(false)} />
        </View>

        <View style={[styles.detailToolbar, { borderBottomColor: borderColor }]}>
          <TouchableOpacity
            onPress={() => current && handleToggleSeen(current)}
            style={[styles.toolChip, { backgroundColor: surfaceSubtle, borderColor }]}
          >
            {current?.seen ? <Mail size={13} color={colors.text} /> : <MailOpen size={13} color={colors.text} />}
            <Text style={[styles.toolChipText, { color: colors.text }]}>{current?.seen ? 'No leído' : 'Leído'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setConfirmSpam(current)}
            style={[styles.toolChip, { backgroundColor: surfaceSubtle, borderColor }]}
          >
            <AlertOctagon size={13} color="#f59e0b" />
            <Text style={[styles.toolChipText, { color: '#f59e0b' }]}>
              {folder === 'SPAM' ? 'No es spam' : 'Spam'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setConfirmDelete(current)}
            style={[styles.toolChip, { backgroundColor: surfaceSubtle, borderColor }]}
          >
            <Trash2 size={13} color="#ef4444" />
            <Text style={[styles.toolChipText, { color: '#ef4444' }]}>
              {folder === 'TRASH' ? 'Eliminar' : 'Borrar'}
            </Text>
          </TouchableOpacity>
          {folder !== 'SENT' && detail && (
            <TouchableOpacity
              onPress={() => setReplyOpen((v) => !v)}
              style={[styles.toolChip, { backgroundColor: colors.tint, borderColor: colors.tint }]}
            >
              <Reply size={13} color={contrastText} />
              <Text style={[styles.toolChipText, { color: contrastText }]}>Responder</Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: Platform.OS === 'ios' ? 36 : 24 }}
        >
          {/* Clasificación y regla automática */}
          <View style={[styles.box, { backgroundColor: surfaceSubtle, borderColor }]}>
            <Text style={[styles.boxTitle, { color: colors.textSecondary }]}>CLASIFICACIÓN Y REGLA AUTOMÁTICA</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                {renderPickerChip(
                  optionOf(PRIORITY_OPTIONS, metaPriority).label,
                  optionOf(PRIORITY_OPTIONS, metaPriority),
                  () => openPicker('Prioridad', PRIORITY_OPTIONS, metaPriority, setMetaPriority)
                )}
              </View>
              <View style={{ flex: 1 }}>
                {renderPickerChip(
                  optionOf(CATEGORY_OPTIONS, metaCategory).label,
                  optionOf(CATEGORY_OPTIONS, metaCategory),
                  () => openPicker('Categoría', CATEGORY_OPTIONS, metaCategory, setMetaCategory)
                )}
              </View>
            </View>

            <TextInput
              multiline
              value={metaNotes}
              onChangeText={setMetaNotes}
              placeholder="Nota interna (opcional)..."
              placeholderTextColor={colors.textSecondary}
              style={[styles.noteInput, { backgroundColor: colors.background, borderColor, color: colors.text }]}
            />

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <Pressable onPress={() => setSaveAsRule((v) => !v)} style={styles.checkRow}>
                <View
                  style={[
                    styles.checkBox,
                    {
                      backgroundColor: saveAsRule ? colors.tint : 'transparent',
                      borderColor: saveAsRule ? colors.tint : borderColor,
                    },
                  ]}
                >
                  {saveAsRule && <Check size={12} color={contrastText} strokeWidth={3} />}
                </View>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Recordar futuros correos</Text>
              </Pressable>

              {saveAsRule &&
                renderPickerChip(
                  optionOf(RULE_MATCH_OPTIONS, ruleMatchType).label,
                  optionOf(RULE_MATCH_OPTIONS, ruleMatchType),
                  () => openPicker('Alcance de regla', RULE_MATCH_OPTIONS, ruleMatchType, setRuleMatchType)
                )}
            </View>

            <TouchableOpacity
              disabled={savingMeta}
              onPress={handleSaveMeta}
              style={[styles.saveMetaBtn, { backgroundColor: colors.tint }]}
            >
              <Text style={{ color: contrastText, fontWeight: '800', fontSize: 13 }}>
                {savingMeta ? 'Guardando…' : 'Guardar categoría'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Respuesta */}
          {replyOpen && detail && (
            <View style={[styles.box, { backgroundColor: surfaceSubtle, borderColor: `${colors.tint}66` }]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                Responder a {detail.replyTo?.[0]?.email || detail.fromEmail}
              </Text>
              <TextInput
                multiline
                value={replyText}
                onChangeText={setReplyText}
                placeholder="Escribe tu respuesta..."
                placeholderTextColor={colors.textSecondary}
                style={[styles.replyInput, { backgroundColor: colors.background, borderColor, color: colors.text }]}
              />
              <TouchableOpacity
                disabled={sendingReply || !replyText.trim()}
                onPress={handleSendReply}
                style={[styles.saveMetaBtn, { backgroundColor: colors.tint, opacity: replyText.trim() ? 1 : 0.5 }]}
              >
                <Send size={13} color={contrastText} />
                <Text style={{ color: contrastText, fontWeight: '800', fontSize: 13 }}>
                  {sendingReply ? 'Enviando…' : 'Enviar respuesta'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Cuerpo */}
          {loadingDetail ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.tint} />
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>Cargando mensaje…</Text>
            </View>
          ) : detail ? (
            <View style={{ gap: 10 }}>
              {detail.html && (
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => setBodyMode('html')}
                    style={[styles.modePill, { backgroundColor: bodyMode === 'html' ? `${colors.tint}22` : surfaceSubtle, borderColor: bodyMode === 'html' ? colors.tint : borderColor }]}
                  >
                    <Eye size={12} color={bodyMode === 'html' ? colors.tint : colors.textSecondary} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: bodyMode === 'html' ? colors.tint : colors.textSecondary }}>HTML</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setBodyMode('text')}
                    style={[styles.modePill, { backgroundColor: bodyMode === 'text' ? `${colors.tint}22` : surfaceSubtle, borderColor: bodyMode === 'text' ? colors.tint : borderColor }]}
                  >
                    <Code2 size={12} color={bodyMode === 'text' ? colors.tint : colors.textSecondary} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: bodyMode === 'text' ? colors.tint : colors.textSecondary }}>Texto</Text>
                  </TouchableOpacity>
                </View>
              )}

              {detail.html && bodyMode === 'html' ? (
                <View style={[styles.webWrap, { borderColor }]}>
                  <WebView
                    source={{ html: buildHtmlDoc(detail.html) }}
                    javaScriptEnabled={false}
                    originWhitelist={['https://*', 'http://*', 'about:blank']}
                    style={{ height: 340, backgroundColor: '#ffffff' }}
                  />
                </View>
              ) : (
                <View style={[styles.box, { backgroundColor: surfaceSubtle, borderColor }]}>
                  <Text style={{ fontSize: 13, color: colors.text, lineHeight: 20 }}>
                    {detail.text || '(Mensaje sin texto)'}
                  </Text>
                </View>
              )}

              {Array.isArray(detail.attachments) && detail.attachments.length > 0 && (
                <View style={[styles.box, { backgroundColor: surfaceSubtle, borderColor }]}>
                  <Text style={[styles.boxTitle, { color: colors.textSecondary }]}>
                    ADJUNTOS ({detail.attachments.length})
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {detail.attachments.map((att: any, idx: number) => {
                      const attIndex = typeof att.index === 'number' ? att.index : idx;
                      const isPdf = Boolean(att.isPdf || String(att.filename || '').toLowerCase().endsWith('.pdf'));
                      const isBusy = openingAttIdx === attIndex;
                      return (
                        <TouchableOpacity
                          key={`${att.filename}-${attIndex}`}
                          disabled={isBusy}
                          onPress={() => handleOpenAttachment(att, idx)}
                          style={[styles.attChip, { backgroundColor: colors.background, borderColor }]}
                        >
                          {isBusy ? (
                            <ActivityIndicator size="small" color={colors.tint} />
                          ) : (
                            <FontAwesome5
                              name={isPdf ? 'file-pdf' : att.isImage ? 'file-image' : 'paperclip'}
                              size={13}
                              color={isPdf ? '#ef4444' : att.isImage ? '#0ea5e9' : colors.tint}
                            />
                          )}
                          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, maxWidth: 180 }} numberOfLines={1}>
                            {att.filename}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.textSecondary }}>{formatBytes(att.size)}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>
          ) : null}
        </ScrollView>
      </SwipeableBottomSheet>

      {/* Sheet de Reglas Automáticas */}
      <SwipeableBottomSheet
        scrollable
        visible={rulesOpen}
        onClose={() => setRulesOpen(false)}
        isDark={isDark}
        backgroundColor={colors.card}
        maxHeight="88%"
        avoidKeyboard
      >
        <View style={[styles.sheetHeader, { borderBottomColor: borderColor }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>Reglas automáticas</Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              Los próximos correos de estos remitentes se clasificarán solos.
            </Text>
          </View>
          <LiquidCloseButton onPress={() => setRulesOpen(false)} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
          <View style={[styles.box, { backgroundColor: surfaceSubtle, borderColor }]}>
            <Text style={[styles.boxTitle, { color: colors.textSecondary }]}>AÑADIR REGLA MANUAL</Text>
            {renderPickerChip(
              optionOf(RULE_MATCH_OPTIONS, newRuleType).label,
              optionOf(RULE_MATCH_OPTIONS, newRuleType),
              () => openPicker('Tipo de regla', RULE_MATCH_OPTIONS, newRuleType, setNewRuleType)
            )}
            <TextInput
              value={newRuleValue}
              onChangeText={setNewRuleValue}
              placeholder={newRuleType === 'domain' ? 'ejemplo.com' : 'remitente@ejemplo.com'}
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              style={[styles.ruleInput, { backgroundColor: colors.background, borderColor, color: colors.text }]}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                {renderPickerChip(
                  optionOf(PRIORITY_OPTIONS, newRulePriority).label,
                  optionOf(PRIORITY_OPTIONS, newRulePriority),
                  () => openPicker('Prioridad', PRIORITY_OPTIONS, newRulePriority, setNewRulePriority)
                )}
              </View>
              <View style={{ flex: 1 }}>
                {renderPickerChip(
                  optionOf(CATEGORY_OPTIONS, newRuleCategory).label,
                  optionOf(CATEGORY_OPTIONS, newRuleCategory),
                  () => openPicker('Categoría', CATEGORY_OPTIONS, newRuleCategory, setNewRuleCategory)
                )}
              </View>
            </View>
            {renderPickerChip(
              optionOf(RULE_MAILBOX_OPTIONS, newRuleScope).label,
              optionOf(RULE_MAILBOX_OPTIONS, newRuleScope),
              () => openPicker('Aplicar a', RULE_MAILBOX_OPTIONS, newRuleScope, setNewRuleScope)
            )}
            <TouchableOpacity
              disabled={savingRule}
              onPress={handleAddRule}
              style={[styles.saveMetaBtn, { backgroundColor: colors.tint }]}
            >
              <Plus size={14} color={contrastText} />
              <Text style={{ color: contrastText, fontWeight: '800', fontSize: 13 }}>
                {savingRule ? 'Guardando…' : 'Guardar regla'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.boxTitle, { color: colors.textSecondary }]}>
            REGLAS GUARDADAS ({rules.length})
          </Text>
          {rules.map((r) => (
            <View key={r.id} style={[styles.ruleRow, { backgroundColor: surfaceSubtle, borderColor }]}>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                  {r.match_type === 'domain' ? `@${r.match_value}` : r.match_value}
                </Text>
                <View style={styles.badgeRow}>
                  {r.priority && r.priority !== 'none' && renderBadge(PRIORITY_OPTIONS, r.priority)}
                  {r.category && r.category !== 'none' && renderBadge(CATEGORY_OPTIONS, r.category)}
                  {r.is_spam && (
                    <View style={[styles.badge, { backgroundColor: 'rgba(239,68,68,0.16)', borderColor: 'rgba(239,68,68,0.35)' }]}>
                      <FontAwesome5 name="ban" size={9} color="#ef4444" />
                      <Text style={[styles.badgeText, { color: '#ef4444' }]}>Auto-Spam</Text>
                    </View>
                  )}
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setRuleToDelete(r)}
                style={[styles.deleteRuleBtn, { borderColor, backgroundColor: colors.background }]}
              >
                <Trash2 size={14} color="#ef4444" />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </SwipeableBottomSheet>

      {/* Selector Custom (con iconos y colores) */}
      <SwipeableBottomSheet
        scrollable
        visible={Boolean(pickerState)}
        onClose={() => setPickerState(null)}
        isDark={isDark}
        backgroundColor={colors.card}
        maxHeight="70%"
      >
        <View style={[styles.sheetHeader, { borderBottomColor: borderColor }]}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{pickerState?.title || ''}</Text>
          <TouchableOpacity onPress={() => setPickerState(null)}>
            <X size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ padding: 14, gap: 8, paddingBottom: 32 }}>
          {(pickerState?.options || []).map((opt) => {
            const active = pickerState?.value === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => {
                  pickerState?.onSelect(opt.value);
                  setPickerState(null);
                }}
                style={[
                  styles.pickerRow,
                  {
                    backgroundColor: active ? `${colors.tint}1C` : surfaceSubtle,
                    borderColor: active ? `${colors.tint}55` : borderColor,
                  },
                ]}
              >
                <View style={[styles.pickerIcon, { backgroundColor: `${opt.color}22` }]}>
                  <FontAwesome5 name={opt.icon} size={14} color={opt.color} />
                </View>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: active ? '800' : '600', color: colors.text }}>
                  {opt.label}
                </Text>
                {active && <Check size={16} color={colors.tint} strokeWidth={3} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </SwipeableBottomSheet>

      {/* Confirmación de Borrado */}
      <ConfirmBottomSheet
        visible={Boolean(confirmDelete)}
        title={folder === 'TRASH' ? 'Eliminar definitivamente' : 'Mover a la Papelera'}
        message={
          folder === 'TRASH'
            ? `¿Borrar para siempre "${confirmDelete?.subject}"? No se puede deshacer.`
            : `¿Mover "${confirmDelete?.subject}" a la Papelera?`
        }
        confirmText={folder === 'TRASH' ? 'Eliminar' : 'Mover a Papelera'}
        cancelText="Cancelar"
        confirmVariant="danger"
        isLoading={deletingMsg}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      {/* Confirmación de Spam */}
      <ConfirmBottomSheet
        visible={Boolean(confirmSpam)}
        title={folder === 'SPAM' ? 'Sacar de Spam' : 'Marcar como Spam'}
        message={
          folder === 'SPAM'
            ? `¿Devolver "${confirmSpam?.subject}" a Recibidos?`
            : `¿Mover "${confirmSpam?.subject}" a Spam y recordar al remitente?`
        }
        confirmText={folder === 'SPAM' ? 'No es spam' : 'Marcar Spam'}
        cancelText="Cancelar"
        confirmVariant={folder === 'SPAM' ? 'accent' : 'danger'}
        isLoading={movingSpam}
        onConfirm={handleConfirmSpam}
        onCancel={() => setConfirmSpam(null)}
      />

      {/* Confirmación eliminar regla */}
      <ConfirmBottomSheet
        visible={Boolean(ruleToDelete)}
        title="Eliminar regla"
        message={`Los futuros correos de "${ruleToDelete?.match_value}" dejarán de clasificarse solos.`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        confirmVariant="danger"
        onConfirm={async () => {
          if (!ruleToDelete) return;
          try {
            await deleteInboxRule(ruleToDelete.id);
            notify('Regla eliminada.');
            setRuleToDelete(null);
            loadRules();
          } catch (err: any) {
            notify(err?.message || 'Error al eliminar regla.', 'error');
          }
        }}
        onCancel={() => setRuleToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
  },
  searchBtn: {
    paddingHorizontal: 14,
    borderRadius: 12,
    justifyContent: 'center',
    height: 40,
  },
  filterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: '100%',
  },
  selectChipText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  centerBox: {
    paddingVertical: 32,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 10,
  },
  msgRow: {
    padding: 14,
    gap: 5,
  },
  msgTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  sheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  detailToolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  toolChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  box: {
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  boxTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  noteInput: {
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12,
    textAlignVertical: 'top',
  },
  replyInput: {
    minHeight: 90,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  ruleInput: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveMetaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  webWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: '#ffffff',
  },
  attChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  deleteRuleBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  pickerIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
