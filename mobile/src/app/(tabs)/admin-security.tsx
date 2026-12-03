import { AdminScreen } from '@/components/admin/AdminUI';
import AdminSecurity from '@/components/admin/AdminSecurity';
import { RoleTabGuard } from '@/components/RoleTabGuard';

export default function AdminSecurityTab() {
  return (
    <RoleTabGuard allowedRoles={['admin']}>
      <AdminScreen title="Ciberseguridad" embedded>
        <AdminSecurity />
      </AdminScreen>
    </RoleTabGuard>
  );
}
