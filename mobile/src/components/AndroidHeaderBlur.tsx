import type { ComponentRef, ReactNode, RefObject } from 'react';
import type { View } from 'react-native';

export type HeaderBlurRef = RefObject<ComponentRef<typeof View> | null>;

// En Android desactivamos BlurTargetView/dimezisBlurViewSdk31Plus porque monta un buffer GPU
// a pantalla completa por cada pestaña (alto coste de RAM/RenderThread al cambiar de tab)
// para un desenfoque casi oculto bajo el gradiente de GlobalHeader.
export const androidHeaderBlurAvailable = false;

export function AndroidHeaderBlurTarget({ children }: { target: HeaderBlurRef; children: ReactNode }) {
    return <>{children}</>;
}
