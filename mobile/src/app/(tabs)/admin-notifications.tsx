import { AdminScreen } from '@/components/admin/AdminUI';
import { AdminNotifications } from '@/components/admin/AdminDelivery';
import { RoleTabGuard } from '@/components/RoleTabGuard';

export default function AdminNotificationsTab() {
  return (
    <RoleTabGuard allowedRoles={['admin']}>
      <AdminScreen title="Notificaciones" embedded>
        <AdminNotifications />
      </AdminScreen>
    </RoleTabGuard>
  );
}
