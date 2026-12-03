import { TrainerWorkspaceContent } from '@/app/trainerPanel/index';
import { RoleTabGuard } from '@/components/RoleTabGuard';

export default function TrainerRoutinesTab() {
  return (
    <RoleTabGuard allowedRoles={['admin', 'trainer']}>
      <TrainerWorkspaceContent lockedSection="routines" embedded />
    </RoleTabGuard>
  );
}
