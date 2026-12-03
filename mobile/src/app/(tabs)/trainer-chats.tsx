import { TrainerWorkspaceContent } from '@/app/trainerPanel/index';
import { RoleTabGuard } from '@/components/RoleTabGuard';

export default function TrainerChatsTab() {
  return (
    <RoleTabGuard allowedRoles={['admin', 'trainer']}>
      <TrainerWorkspaceContent lockedSection="chats" embedded />
    </RoleTabGuard>
  );
}
