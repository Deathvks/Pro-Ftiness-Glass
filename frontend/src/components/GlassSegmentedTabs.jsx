import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Glass, TabBar } from 'glisse';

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
  onReselect,
  size = 'lg',
  fullWidth = false,
  scrollable = false,
  autoFitTabs = false,
  className = '',
  ariaLabel = 'Pestañas',
}) {
  const outerWrapperRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const centerRafRef = useRef(0);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [measuredTabWidth, setMeasuredTabWidth] = useState(null);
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

  // Medición automática opcional (autoFitTabs) para barras donde el ancho debe cubrir 100% de cada texto
  useLayoutEffect(() => {
    if (!autoFitTabs) return undefined;
    const wrapper = outerWrapperRef.current;
    const viewport = scrollContainerRef.current;
    if (!wrapper || !viewport) return undefined;

    const measureAutoFit = () => {
      const tabBar = viewport.querySelector('.lg-tab-bar');
      if (!tabBar) return;

      const labelNodes = tabBar.querySelectorAll('.lg-tab > .lg-tab-face > .lg-tab-text');
      let maxContent = 0;
      labelNodes.forEach((node) => {
        const inner = node.firstElementChild;
        if (!inner) {
          const w = Math.ceil(node.scrollWidth);
          if (w > maxContent) maxContent = w;
          return;
        }
        let extraHidden = 0;
        inner.querySelectorAll('span').forEach((sp) => {
          const hidden = sp.scrollWidth - sp.clientWidth;
          if (hidden > extraHidden) extraHidden = hidden;
        });
        const w = Math.ceil(inner.scrollWidth + extraHidden);
        if (w > maxContent) maxContent = w;
      });

      const styles = window.getComputedStyle(wrapper);
      const padX = (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
      const available = Math.max(0, Math.floor(wrapper.clientWidth - padX));
      const count = Math.max(1, items.length);
      const tabStyle = window.getComputedStyle(tabBar);
      const inset = (parseFloat(tabStyle.paddingLeft) || 4) + (parseFloat(tabStyle.paddingRight) || 4);

      const requiredWidth = maxContent > 0 ? maxContent + 24 : 112;
      const fitWidth = available > 0 ? Math.floor((available - inset) / count) : requiredWidth;

      let nextWidth = requiredWidth;
      let nextOverflow = false;
      if (available > 0 && requiredWidth * count + inset <= available + 2) {
        nextWidth = Math.max(requiredWidth, Math.min(fitWidth, requiredWidth + 24));
        nextOverflow = false;
      } else {
        nextWidth = requiredWidth;
        nextOverflow = available > 0 && requiredWidth * count + inset > available + 2;
      }

      setMeasuredTabWidth((prev) => (prev === nextWidth ? prev : nextWidth));
      setIsOverflowing((prev) => (prev === nextOverflow ? prev : nextOverflow));
      if (!nextOverflow && viewport.scrollLeft !== 0) {
        viewport.scrollLeft = 0;
      }
    };

    measureAutoFit();
    const ro = new ResizeObserver(measureAutoFit);
    ro.observe(wrapper);
    const tabBar = viewport.querySelector('.lg-tab-bar');
    if (tabBar) ro.observe(tabBar);
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measureAutoFit();
      }).catch(() => {});
    }
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [autoFitTabs, items]);

  // Detectar si las pestañas realmente desbordan el ancho disponible.
  // Si caben todas, Glisse usa su cápsula y bisel nativos sin recortes ni doble borde;
  // si desbordan, activamos el encapsulado redondeado 360° con fondo único.
  useEffect(() => {
    if (autoFitTabs) return undefined;
    if (!scrollable) {
      setIsOverflowing(false);
      return undefined;
    }
    const wrapper = outerWrapperRef.current;
    const viewport = scrollContainerRef.current;
    if (!wrapper || !viewport) return undefined;

    const measure = () => {
      const tabBar = viewport.querySelector('.lg-tab-bar');
      if (!tabBar) return;
      const styles = window.getComputedStyle(wrapper);
      const padX = (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
      const available = Math.max(0, wrapper.clientWidth - padX);
      const next = tabBar.offsetWidth > available + 1;
      setIsOverflowing((prev) => (prev !== next ? next : prev));
      if (!next && viewport.scrollLeft !== 0) {
        viewport.scrollLeft = 0;
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrapper);
    const tabBar = viewport.querySelector('.lg-tab-bar');
    if (tabBar) ro.observe(tabBar);
    return () => ro.disconnect();
  }, [scrollable, items.length]);

  // Centrar automáticamente la pestaña activa cuando el deslizable supera el ancho de pantalla
  // (usa tween rAF directo sobre scrollLeft para funcionar de forma fiable con overflow-x-hidden en todos los navegadores)
  useEffect(() => {
    if (!scrollable || !isOverflowing || !scrollContainerRef.current) return undefined;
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

      const tabBar = container.querySelector('.lg-tab-bar');
      const contentWidth = tabBar ? tabBar.offsetWidth : container.scrollWidth;
      const cRect = container.getBoundingClientRect();
      const tRect = activeTab.getBoundingClientRect();
      const tabCenterInScroll = container.scrollLeft + (tRect.left - cRect.left) + tRect.width / 2;
      const targetLeft = tabCenterInScroll - container.clientWidth / 2;
      const maxScroll = Math.max(0, contentWidth - container.clientWidth);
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
  }, [value, scrollable, isOverflowing, items.length]);

  useEffect(() => {
    if (!scrollable || !isOverflowing) return undefined;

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

      const tabBar = container.querySelector('.lg-tab-bar');
      const maxScroll = Math.max(0, (tabBar ? tabBar.offsetWidth : container.scrollWidth) - container.clientWidth);
      const prev = container.scrollLeft;
      const next = Math.max(0, Math.min(maxScroll, prev + delta));
      container.scrollLeft = next;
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
  }, [scrollable, isOverflowing]);

  const handlePointerDownCapture = (e) => {
    if (!scrollable || !isOverflowing) return;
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
      onChange(next);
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

  const pointerDownSelectedRef = useRef(false);

  const handlePointerDownSelectCheck = useCallback((e) => {
    const target = e.target;
    pointerDownSelectedRef.current = Boolean(
      target instanceof Element && target.closest('.lg-tab[data-selected]')
    );
  }, []);

  const handleClickCapture = useCallback(
    (e) => {
      if (!onReselect || !pointerDownSelectedRef.current) return;
      pointerDownSelectedRef.current = false;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const selectedTab = target.closest('.lg-tab[data-selected]');
      if (!selectedTab) return;
      const tabBar = selectedTab.closest('.lg-tab-bar');
      if (tabBar?.hasAttribute('data-dragging')) return;
      if (value !== undefined && value !== null) {
        onReselect(value);
      }
    },
    [onReselect, value]
  );

  const tabBarNode = (
    <TabBar
      items={tabItems}
      value={value}
      onValueChange={handleValueChange}
      onPointerDownCapture={handlePointerDownSelectCheck}
      onClickCapture={handleClickCapture}
      data-size={size}
      aria-label={ariaLabel}
      style={{
        '--lg-tabs': Math.max(1, items.length),
        ...(autoFitTabs && measuredTabWidth ? { '--lg-tab-width': `${measuredTabWidth}px` } : {}),
      }}
      className={`app-glisse-segmented ${fullWidth ? 'app-glisse-segmented--full' : ''} ${
        scrollable ? 'app-glisse-segmented--scroll' : ''
      }`.trim()}
    />
  );

  if (scrollable) {
    return (
      <div
        id={id}
        ref={outerWrapperRef}
        className={`no-swipe w-full touch-pan-y flex items-center justify-center py-2.5 -my-1.5 px-1 ${className}`.trim()}
      >
        <div
          data-scroll-overflow={isOverflowing ? 'true' : 'false'}
          className={
            isOverflowing
              ? (autoFitTabs ? 'app-glisse-workout-scroll-shell' : 'app-glisse-scroll-shell')
              : 'max-w-full flex items-center justify-center'
          }
        >
          <div className={isOverflowing ? 'app-glisse-scroll-clip' : 'contents'}>
            {isOverflowing && (
              autoFitTabs ? (
                <Glass variant="regular" aria-hidden="true" className="app-glisse-workout-scroll-glass" />
              ) : (
                <span aria-hidden="true" className="app-glisse-scroll-bg" />
              )
            )}
            <div
              ref={scrollContainerRef}
              onPointerDownCapture={handlePointerDownCapture}
              className={
                isOverflowing
                  ? 'app-glisse-scroll-viewport no-scrollbar touch-pan-y'
                  : 'flex items-center justify-center'
              }
            >
              {tabBarNode}
            </div>
          </div>
          {isOverflowing && !autoFitTabs && <span aria-hidden="true" className="app-glisse-scroll-rim" />}
        </div>
      </div>
    );
  }

  return (
    <div
      id={id}
      ref={scrollContainerRef}
      className={`no-swipe w-full touch-pan-y flex items-center justify-center py-2.5 -my-1.5 ${className}`.trim()}
    >
      {tabBarNode}
    </div>
  );
}
