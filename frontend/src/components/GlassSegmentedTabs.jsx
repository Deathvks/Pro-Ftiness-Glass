import React, { startTransition, useCallback, useEffect, useRef } from 'react';
import { TabBar } from 'glisse';

/**
 * Selector deslizable Apple Liquid Glass basado en Glisse TabBar (mismo motor óptico
 * de cristal real, refracción live y gota a 120 FPS que el navbar principal).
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
    rect: null,
  });

  // Medir ancho disponible en barras fullWidth sin usar container-type: inline-size
  // (que en Safari WebKit introduce contención de layout y puede cortar backdrop-filter / SVG)
  useEffect(() => {
    if (!fullWidth || !scrollContainerRef.current) return undefined;
    const el = scrollContainerRef.current;
    const syncWidth = () => {
      const w = Math.round(el.clientWidth);
      if (w > 0) el.style.setProperty('--lg-seg-w', `${w}px`);
    };
    syncWidth();
    const ro = new ResizeObserver(syncWidth);
    ro.observe(el);
    return () => {
      ro.disconnect();
      el.style.removeProperty('--lg-seg-w');
    };
  }, [fullWidth]);

  // Centrar automáticamente la pestaña activa cuando el deslizable supera el ancho de pantalla
  // (diferido 260ms para no competir con el vuelo GPU de la gota en Safari)
  useEffect(() => {
    if (!scrollable || !scrollContainerRef.current) return undefined;
    const timer = setTimeout(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const activeTab = container.querySelector('.lg-tab[data-selected]');
      if (!activeTab) return;

      const targetLeft =
        activeTab.offsetLeft - container.clientWidth / 2 + activeTab.offsetWidth / 2;
      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      const clampedLeft = Math.max(0, Math.min(maxScroll, targetLeft));
      if (Math.abs(container.scrollLeft - clampedLeft) < 2) return;

      container.scrollTo({ left: clampedLeft, behavior: 'smooth' });
    }, 260);

    return () => clearTimeout(timer);
  }, [value, scrollable, items.length]);

  useEffect(() => {
    if (!scrollable) return undefined;

    const stopAutoPan = () => {
      const state = dragStateRef.current;
      state.active = false;
      state.pointerId = null;
      state.rect = null;
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
    };

    const computeEdgeDelta = (rect, clientX) => {
      const edgeZone = Math.min(58, rect.width * 0.18);
      if (clientX > rect.right - edgeZone) {
        const ratio = Math.min(1, (clientX - (rect.right - edgeZone)) / edgeZone);
        return 4 + ratio * 10;
      }
      if (clientX < rect.left + edgeZone) {
        const ratio = Math.min(1, (rect.left + edgeZone - clientX) / edgeZone);
        return -(4 + ratio * 10);
      }
      return 0;
    };

    const tickAutoPan = () => {
      const state = dragStateRef.current;
      const container = scrollContainerRef.current;
      if (!state.active || !container || !state.rect) {
        state.rafId = 0;
        return;
      }

      const delta = computeEdgeDelta(state.rect, state.clientX);
      if (delta === 0) {
        state.rafId = 0;
        return;
      }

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

      state.rafId = requestAnimationFrame(tickAutoPan);
    };

    const handleMove = (e) => {
      const state = dragStateRef.current;
      if (!state.active || !state.rect) return;
      if (state.pointerId !== null && e.pointerId !== state.pointerId) return;
      state.clientX = e.clientX;
      if (!state.rafId && computeEdgeDelta(state.rect, state.clientX) !== 0) {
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
    dragStateRef.current.rect = scrollContainerRef.current?.getBoundingClientRect() || null;
  };

  const handleValueChange = useCallback(
    (next) => {
      if (!onChange) return;
      startTransition(() => {
        onChange(next);
      });
    },
    [onChange]
  );

  const tabItems = React.useMemo(
    () =>
      items.map((item) => {
        const IconComponent = item.icon;
        const isActive = value === item.value;
        const hasBadgeCount = typeof item.badge === 'number' && item.badge > 0;
        const hasDotBadge = item.badge === true;

        return {
          value: item.value,
          label: (
            <span className="inline-flex items-center justify-center gap-1.5 min-w-0 max-w-full leading-[1.35]">
              {IconComponent && (
                <span className="shrink-0 flex items-center justify-center">
                  {React.isValidElement(IconComponent) ? (
                    IconComponent
                  ) : (
                    <IconComponent size={15} className="shrink-0" />
                  )}
                </span>
              )}
              <span
                className={`${
                  scrollable ? 'whitespace-nowrap' : 'truncate'
                } font-bold leading-[1.4] py-[1.5px]`}
              >
                {item.label}
              </span>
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
      className={`${
        scrollable
          ? 'no-swipe w-full overflow-x-auto no-scrollbar py-3.5 -my-2.5 px-2 flex items-center'
          : 'no-swipe w-full flex items-center justify-center py-2.5 -my-1.5'
      } ${className}`.trim()}
    >
      <TabBar
        items={tabItems}
        value={value}
        onValueChange={handleValueChange}
        data-size={size}
        aria-label={ariaLabel}
        className={`app-glisse-segmented ${fullWidth ? 'app-glisse-segmented--full' : ''} ${
          scrollable ? 'app-glisse-segmented--scroll' : ''
        }`.trim()}
      />
    </div>
  );
}
