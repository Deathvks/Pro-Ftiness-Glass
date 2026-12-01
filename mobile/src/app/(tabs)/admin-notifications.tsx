import { AdminScreen } from '@/components/admin/AdminUI';
import { AdminNotifications } from '@/components/admin/AdminDelivery';

export default function AdminNotificationsTab() {
  return (
    <AdminScreen title="Notificaciones" embedded>
      <AdminNotifications />
    </AdminScreen>
  );
}
