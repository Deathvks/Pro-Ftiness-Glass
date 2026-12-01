import { AdminScreen } from '@/components/admin/AdminUI';
import AdminSecurity from '@/components/admin/AdminSecurity';

export default function AdminSecurityTab() {
  return (
    <AdminScreen title="Ciberseguridad" embedded>
      <AdminSecurity />
    </AdminScreen>
  );
}
