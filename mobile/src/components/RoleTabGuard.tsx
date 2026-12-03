import React from 'react';
import { Redirect } from 'expo-router';
import useAppStore from '@/store/useAppStore';
import { getInitialTabRouteForMode, getNormalizedUserRole, readStoredAppMode } from '@/utils/appMode';

/**
 * Impide que un usuario sin permisos acceda a una pestaña restringida por rol (admin / trainer).
 */
export function RoleTabGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly string[];
  children: React.ReactNode;
}) {
  const userProfile = useAppStore(state => state.userProfile);
  const role = getNormalizedUserRole(userProfile);

  if (!allowedRoles.includes(role)) {
    const safeMode = readStoredAppMode(userProfile);
    return <Redirect href={getInitialTabRouteForMode(safeMode, userProfile) as any} />;
  }

  return <>{children}</>;
}
