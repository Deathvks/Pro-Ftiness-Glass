import { TrainerWorkspaceContent } from '@/app/trainerPanel/index';
import { RoleTabGuard } from '@/components/RoleTabGuard';

export default function TrainerClientsTab() {
  return (
    <RoleTabGuard allowedRoles={['admin', 'trainer']}>
      <TrainerWorkspaceContent lockedSection="clients" embedded />
    </RoleTabGuard>
  );
}
