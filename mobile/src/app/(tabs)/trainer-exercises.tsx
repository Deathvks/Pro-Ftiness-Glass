import { TrainerWorkspaceContent } from '@/app/trainerPanel/index';
import { RoleTabGuard } from '@/components/RoleTabGuard';

export default function TrainerExercisesTab() {
  return (
    <RoleTabGuard allowedRoles={['admin', 'trainer']}>
      <TrainerWorkspaceContent lockedSection="exercises" embedded />
    </RoleTabGuard>
  );
}
