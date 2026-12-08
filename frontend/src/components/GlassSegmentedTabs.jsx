import React, { useEffect, useRef } from 'react';
import { SegmentedControl } from 'glisse';

/**
 * Selector deslizable Apple Liquid Glass basado en Glisse SegmentedControl.
 * En barras anchas (`scrollable`), desplaza automáticamente el contenedor
 * al arrastrar la gota cerca de los bordes y al cambiar la pestaña activa.
 */
export default function GlassSegmentedTabs({
  id,
  items = [],
  value,
  onChange,
  size = 'lg',
  fullWidth = false,
  scrollable = false,
  className = '',
  ariaLabel = 'Pestañas',
}) {
  const scrollContainerRef = useRef(null);
  const dragStateRef = useRef({
    active: false,
    pointerId: null,
    clientX: 0,
    rafId: 0,
  });

  // Centrar automáticamente la pestaña activa cuando el deslizable supera el ancho de pantalla
  useEffect(() => {
    if (!scrollable || !scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const activeTab = container.querySelector('.lg-tab[data-selected]');
    if (!activeTab) return;

    const targetLeft =
      activeTab.offsetLeft - container.clientWidth / 2 + activeTab.offsetWidth / 2;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    const clampedLeft = Math.max(0, Math.min(maxScroll, targetLeft));

    container.scrollTo({ left: clampedLeft, behavior: 'smooth' });
  }, [value, scrollable, items.length]);

  useEffect(() => {
    if (!scrollable) return undefined;

    const stopAutoPan = () => {
      const state = dragStateRef.current;
      state.active = false;
      state.pointerId = null;
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
    };

    const tickAutoPan = () => {
      const state = dragStateRef.current;
      const container = scrollContainerRef.current;
      if (!state.active || !container) {
        state.rafId = 0;
        return;
      }

      const rect = container.getBoundingClientRect();
      const edgeZone = Math.min(58, rect.width * 0.18);
      let delta = 0;

      if (state.clientX > rect.right - edgeZone) {
        const ratio = Math.min(1, (state.clientX - (rect.right - edgeZone)) / edgeZone);
        delta = 4 + ratio * 10;
      } else if (state.clientX < rect.left + edgeZone) {
        const ratio = Math.min(1, (rect.left + edgeZone - state.clientX) / edgeZone);
        delta = -(4 + ratio * 10);
      }

      if (delta !== 0) {
        const prev = container.scrollLeft;
        container.scrollLeft += delta;
        if (container.scrollLeft !== prev) {
          window.dispatchEvent(
            new PointerEvent('pointermove', {
              pointerId: state.pointerId ?? 1,
              clientX: state.clientX,
              bubbles: true,
            })
          );
        }
      }

      state.rafId = requestAnimationFrame(tickAutoPan);
    };

    const handleMove = (e) => {
      const state = dragStateRef.current;
      if (!state.active) return;
      if (state.pointerId !== null && e.pointerId !== state.pointerId) return;
      state.clientX = e.clientX;
      if (!state.rafId) {
        state.rafId = requestAnimationFrame(tickAutoPan);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', stopAutoPan);
    window.addEventListener('pointercancel', stopAutoPan);

    return () => {
      stopAutoPan();
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', stopAutoPan);
      window.removeEventListener('pointercancel', stopAutoPan);
    };
  }, [scrollable]);

  const handlePointerDownCapture = (e) => {
    if (!scrollable) return;
    if (!e.isPrimary || (e.button !== undefined && e.button !== 0)) return;
    dragStateRef.current.active = true;
    dragStateRef.current.pointerId = e.pointerId ?? 1;
    dragStateRef.current.clientX = e.clientX;
  };

  const segmentedItems = React.useMemo(
    () =>
      items.map((item) => {
        const IconComponent = item.icon;
        const isActive = value === item.value;
        const hasBadgeCount = typeof item.badge === 'number' && item.badge > 0;
        const hasDotBadge = item.badge === true;

        return {
          value: item.value,
          label: (
            <span className="inline-flex items-center justify-center gap-1.5 min-w-0 max-w-full leading-none">
              {IconComponent && (
                <span className={`shrink-0 flex items-center justify-center ${isActive ? 'text-accent' : ''}`}>
                  {React.isValidElement(IconComponent) ? (
                    IconComponent
                  ) : (
                    <IconComponent size={15} className="shrink-0" />
                  )}
                </span>
              )}
              <span className="truncate font-bold leading-none">{item.label}</span>
              {hasBadgeCount && (
                <span className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full leading-none shrink-0">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
              {hasDotBadge && !isActive && (
                <span className="w-2 h-2 rounded-full bg-accent shrink-0 animate-pulse" />
              )}
            </span>
          ),
        };
      }),
    [items, value]
  );

  return (
    <div
      id={id}
      ref={scrollContainerRef}
      onPointerDownCapture={handlePointerDownCapture}
      style={fullWidth ? { containerType: 'inline-size' } : undefined}
      className={`${
        scrollable
          ? 'no-swipe w-full overflow-x-auto no-scrollbar py-1.5 px-1 flex'
          : 'no-swipe w-full flex justify-center py-1'
      } ${className}`.trim()}
    >
      <SegmentedControl
        items={segmentedItems}
        value={value}
        onValueChange={onChange}
        size={size}
        aria-label={ariaLabel}
        className={`app-glisse-segmented ${fullWidth ? 'app-glisse-segmented--full' : ''} ${
          scrollable ? 'app-glisse-segmented--scroll' : ''
        }`.trim()}
      />
    </div>
  );
}
