import { Redirect, useLocalSearchParams } from 'expo-router';
import { ADMIN_SECTIONS, type AdminSectionId } from '@/config/adminSections';
import { AdminScreen } from '@/components/admin/AdminUI';
import useAppStore from '@/store/useAppStore';
import AdminUsers from '@/components/admin/AdminUsers';
import { AdminRatings, AdminReports, AdminServer, AdminUploads } from '@/components/admin/AdminRecordsSections';
import { AdminRetention } from '@/components/admin/AdminRetention';
import { AdminEmails, AdminNotifications, AdminNotificationTests } from '@/components/admin/AdminDelivery';
import AdminInbox from '@/components/admin/AdminInbox';
import AdminExercises from '@/components/admin/AdminExercises';
import AdminNews from '@/components/admin/AdminNews';
import AdminSecurity from '@/components/admin/AdminSecurity';
import AdminTrainers from '@/components/admin/AdminTrainers';

const screens = {
  users: AdminUsers,
  trainers: AdminTrainers,
  server: AdminServer,
  retention: AdminRetention,
  reports: AdminReports,
  exercises: AdminExercises,
  ratings: AdminRatings,
  notifications: AdminNotifications,
  emails: AdminEmails,
  inbox: AdminInbox,
  notificationTests: AdminNotificationTests,
  uploads: AdminUploads,
  news: AdminNews,
  security: AdminSecurity,
} satisfies Record<AdminSectionId, React.ComponentType>;

export default function AdminSection() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const userProfile = useAppStore(state => state.userProfile);
  if (userProfile?.role === 'admin' && !userProfile?.two_factor_enabled) {
    return <Redirect href="/admin" />;
  }
  const config = ADMIN_SECTIONS.find(item => item.id === section);
  if (!config) return <Redirect href="/admin" />;

  const Screen = screens[config.id];
  return <AdminScreen key={config.id} title={config.label}><Screen /></AdminScreen>;
}
