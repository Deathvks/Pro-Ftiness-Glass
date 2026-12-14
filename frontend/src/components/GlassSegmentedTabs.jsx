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
  const centerRafRef = useRef(0);
  const dragStateRef = useRef({
    active: false,
    pointerId: null,
    clientX: 0,
    clientY: 0,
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
  // (usa tween rAF directo sobre scrollLeft para funcionar de forma fiable con overflow-x-hidden en todos los navegadores)
  useEffect(() => {
    if (!scrollable || !scrollContainerRef.current) return undefined;
    const cancelCenterTween = () => {
      if (centerRafRef.current) {
        cancelAnimationFrame(centerRafRef.current);
        centerRafRef.current = 0;
      }
    };

    const timer = setTimeout(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      if (container.querySelector('.app-glisse-segmented[data-dragging]')) return;
      const activeTab = container.querySelector('.lg-tab[data-selected]');
      if (!activeTab) return;

      const cRect = container.getBoundingClientRect();
      const tRect = activeTab.getBoundingClientRect();
      const tabCenterInScroll = container.scrollLeft + (tRect.left - cRect.left) + tRect.width / 2;
      const targetLeft = tabCenterInScroll - container.clientWidth / 2;
      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      const clampedLeft = Math.max(0, Math.min(maxScroll, targetLeft));
      const startLeft = container.scrollLeft;
      const delta = clampedLeft - startLeft;
      if (Math.abs(delta) < 2) return;

      cancelCenterTween();
      const startTime = performance.now();
      const duration = 220;
      const step = (now) => {
        if (!scrollContainerRef.current || scrollContainerRef.current.querySelector('.app-glisse-segmented[data-dragging]')) {
          centerRafRef.current = 0;
          return;
        }
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        scrollContainerRef.current.scrollLeft = startLeft + delta * eased;
        if (t < 1) {
          centerRafRef.current = requestAnimationFrame(step);
        } else {
          centerRafRef.current = 0;
        }
      };
      centerRafRef.current = requestAnimationFrame(step);
    }, 180);

    return () => {
      clearTimeout(timer);
      cancelCenterTween();
    };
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
      const edgeZone = Math.min(72, rect.width * 0.22);
      if (clientX > rect.right - edgeZone) {
        const ratio = Math.min(1, (clientX - (rect.right - edgeZone)) / edgeZone);
        return 6 + ratio * 12;
      }
      if (clientX < rect.left + edgeZone) {
        const ratio = Math.min(1, (rect.left + edgeZone - clientX) / edgeZone);
        return -(6 + ratio * 12);
      }
      return 0;
    };

    const tickAutoPan = () => {
      const state = dragStateRef.current;
      const container = scrollContainerRef.current;
      const isDropletDragging = !!container?.querySelector('.app-glisse-segmented[data-dragging]');
      if (!state.active || !container || !state.rect || !isDropletDragging) {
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
            clientY: state.clientY,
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
      state.clientY = e.clientY;
      const isDropletDragging = !!scrollContainerRef.current?.querySelector('.app-glisse-segmented[data-dragging]');
      if (isDropletDragging && !state.rafId && computeEdgeDelta(state.rect, state.clientX) !== 0) {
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
    const target = e.target;
    if (!(target instanceof Element) || !target.closest('.lg-tab[data-selected]')) return;
    if (centerRafRef.current) {
      cancelAnimationFrame(centerRafRef.current);
      centerRafRef.current = 0;
    }
    dragStateRef.current.active = true;
    dragStateRef.current.pointerId = e.pointerId ?? 1;
    dragStateRef.current.clientX = e.clientX;
    dragStateRef.current.clientY = e.clientY;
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
              {Boolean(item.label) && (
                <span
                  className={`${
                    scrollable ? 'whitespace-nowrap' : 'truncate'
                  } font-bold leading-[1.4] py-[1.5px]`}
                >
                  {item.label}
                </span>
              )}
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
          ? 'no-swipe w-full overflow-x-hidden touch-pan-y no-scrollbar py-3.5 -my-2.5 px-3 flex items-center'
          : 'no-swipe w-full touch-pan-y flex items-center justify-center py-2.5 -my-1.5'
      } ${className}`.trim()}
    >
      <TabBar
        items={tabItems}
        value={value}
        onValueChange={handleValueChange}
        data-size={size}
        aria-label={ariaLabel}
        style={{ '--lg-tabs': Math.max(1, items.length) }}
        className={`app-glisse-segmented ${fullWidth ? 'app-glisse-segmented--full' : ''} ${
          scrollable ? 'app-glisse-segmented--scroll' : ''
        }`.trim()}
      />
    </div>
  );
}
