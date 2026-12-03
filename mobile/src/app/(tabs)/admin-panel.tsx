import { AdminIndexContent } from '@/app/admin/index';
import { RoleTabGuard } from '@/components/RoleTabGuard';

export default function AdminPanelTab() {
  return (
    <RoleTabGuard allowedRoles={['admin']}>
      <AdminIndexContent embedded />
    </RoleTabGuard>
  );
}
