/* mobile/src/store/notificationSlice.js */
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications
} from '../services/notificationService';
import apiClient from '../services/apiClient';

const readStoredInt = (key) => {
  try {
    const val = parseInt(localStorage.getItem(key) || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
};

const writeStoredInt = (key, val) => {
  try {
    localStorage.setItem(key, String(Math.max(0, Number(val) || 0)));
  } catch {}
};

const ADMIN_REPORTS_COUNT_KEY = 'admin_reports_count_v1';
const ADMIN_SECURITY_ALERTS_KEY = 'admin_security_unread_v1';

export const createNotificationSlice = (set, get) => ({
  notifications: [],
  unreadCount: 0,
  unreadChats: 0,
  adminReportsCount: readStoredInt(ADMIN_REPORTS_COUNT_KEY),
  adminSecurityAlertCount: readStoredInt(ADMIN_SECURITY_ALERTS_KEY),
  notificationsLoading: false,
  notificationsError: null,
  notificationPage: 1,
  notificationTotalPages: 1,

  setAdminReportsCount: (count) => {
    const safe = Math.max(0, Number(count) || 0);
    writeStoredInt(ADMIN_REPORTS_COUNT_KEY, safe);
    set({ adminReportsCount: safe });
  },

  fetchAdminReportsCount: async () => {
    try {
      const res = await apiClient('/admin/reports/count');
      const count = Number(res?.count);
      if (Number.isFinite(count)) {
        const safe = Math.max(0, count);
        writeStoredInt(ADMIN_REPORTS_COUNT_KEY, safe);
        set({ adminReportsCount: safe });
      }
    } catch {
      try {
        const list = await apiClient('/admin/reports');
        if (Array.isArray(list)) {
          const pending = list.filter(r => !r?.status || ['open', 'in_progress'].includes(r.status)).length;
          const safe = Math.max(0, pending);
          writeStoredInt(ADMIN_REPORTS_COUNT_KEY, safe);
          set({ adminReportsCount: safe });
        }
      } catch {}
    }
  },

  bumpAdminSecurityAlert: (delta = 1) => {
    set(state => {
      const next = Math.max(0, (Number(state.adminSecurityAlertCount) || 0) + delta);
      writeStoredInt(ADMIN_SECURITY_ALERTS_KEY, next);
      return { adminSecurityAlertCount: next };
    });
  },

  clearAdminSecurityAlerts: () => {
    writeStoredInt(ADMIN_SECURITY_ALERTS_KEY, 0);
    const { notifications, unreadCount } = get();
    const unreadSecurity = (notifications || []).filter(n => !n.is_read && n.type === 'security');
    if (unreadSecurity.length > 0) {
      const nextNotifications = notifications.map(n =>
        n.type === 'security' ? { ...n, is_read: true } : n
      );
      set({
        adminSecurityAlertCount: 0,
        notifications: nextNotifications,
        unreadCount: Math.max(0, unreadCount - unreadSecurity.length),
      });
      unreadSecurity.forEach(n => {
        void markAsRead(n.id).catch(() => {});
      });
    } else {
      set({ adminSecurityAlertCount: 0 });
    }
  },

  fetchUnreadChats: async () => {
    try {
      const res = await apiClient('/chat/unread-count');
      set({ unreadChats: res?.unreadCount || 0 });
    } catch (error) {
      console.error('Error fetching unread chats:', error);
    }
  },

  fetchNotifications: async (page = 1) => {
    if (page === 1) set({ notificationsLoading: true, notificationsError: null });

    try {
      const { notifications, unreadCount, currentPage, totalPages } = await getNotifications({ page, limit: 10 });

      set(state => ({
        notifications: page === 1 ? notifications : [...state.notifications, ...notifications],
        unreadCount,
        notificationPage: currentPage,
        notificationTotalPages: totalPages,
        notificationsLoading: false
      }));
    } catch (error) {
      set({ notificationsLoading: false, notificationsError: error.message || 'Error al cargar notificaciones' });
    }
  },

  markNotificationAsRead: async (id) => {
    const { notifications, unreadCount } = get();
    const index = notifications.findIndex(n => n.id === id);

    if (index === -1 || notifications[index].is_read) return;

    const updatedList = [...notifications];
    updatedList[index] = { ...updatedList[index], is_read: true };

    set({ notifications: updatedList, unreadCount: Math.max(0, unreadCount - 1) });

    try {
      await markAsRead(id);
    } catch (e) {
      console.error(e);
    }
  },

  markAllNotificationsAsRead: async () => {
    const { notifications } = get();
    set({ notifications: notifications.map(n => ({ ...n, is_read: true })), unreadCount: 0 });

    try {
      await markAllAsRead();
    } catch (e) {
      console.error(e);
    }
  },

  removeNotification: async (id) => {
    const { notifications, unreadCount } = get();
    const target = notifications.find(n => n.id === id);
    if (!target) return;

    set({
      notifications: notifications.filter(n => n.id !== id),
      unreadCount: !target.is_read ? Math.max(0, unreadCount - 1) : unreadCount
    });

    try {
      await deleteNotification(id);
    } catch (e) {
      console.error(e);
    }
  },

  deleteNotification: async (id) => {
    return get().removeNotification(id);
  },

  clearAllNotifications: async () => {
    set({ notifications: [], unreadCount: 0 });
    try {
      await deleteAllNotifications();
    } catch (e) {
      console.error(e);
    }
  },

  incrementUnreadCount: () => set(state => ({ unreadCount: state.unreadCount + 1 }))
});
