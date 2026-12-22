import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const ModalPortal = ({ children, onClose, disableSwipeToClose = false }) => {
  const touchStartY = useRef(null);
  const touchCurrentY = useRef(null);
  const touchStartTime = useRef(null);
  const isValidSwipe = useRef(false);
  const cardElementRef = useRef(null);

  const overlayRef = useRef(null);

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;
    
    const onNativeTouchMove = (e) => {
      if (isValidSwipe.current && touchStartY.current !== null) {
        const currentY = e.touches[0].clientY;
        if (currentY - touchStartY.current > 5 && e.cancelable) {
          e.preventDefault();
        }
      }
    };
    
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    return () => el.removeEventListener('touchmove', onNativeTouchMove);
  }, []);

  if (typeof document === 'undefined' || !children) return null;

  // Filtrar elementos válidos (eliminar false, null, undefined)
  const validChildren = React.Children.toArray(children).filter(Boolean);
  if (validChildren.length === 0) return null;

  // Si hay exactamente un elemento React válido, lo usamos; si hay más o es fragmento, lo envolvemos en un contenedor seguro
  const child = validChildren.length === 1 && React.isValidElement(validChildren[0])
    ? validChildren[0]
    : <div className="modal-portal-wrapper contents">{validChildren}</div>;

  const handleTouchStart = (e) => {
    let canSwipe = !disableSwipeToClose && window.innerWidth < 640;
    
    if (canSwipe) {
      let el = e.target;
      while (el && el !== document.body) {
        if (
          el.matches?.(
            'input, textarea, select, [contenteditable="true"], [role="tablist"], [role="tab"], [role="slider"], .app-glisse-segmented, .app-glisse-scroll-shell, .lg-tab-bar, .lg-tab, .lg-segmented, [data-no-modal-swipe]'
          )
        ) {
          canSwipe = false;
          break;
        }
        const isScrollableClass = el.classList && (
                                  el.classList.contains('overflow-y-auto') || 
                                  el.classList.contains('overflow-auto') ||
                                  el.classList.contains('scrollable') ||
                                  el.classList.contains('no-scrollbar')
                                );
        
        const hasScroll = isScrollableClass;
        
        if (hasScroll) {
            // Si el elemento es realmente scrolleable (vertical u horizontal), 
            // deshabilitamos el swipe-to-close si se inicia el toque sobre l.
            // As obligamos a que deslicen desde el header para cerrar, evitando cierres accidentales.
            if (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth) {
              canSwipe = false;
              break;
            }
          }
        if (el === e.currentTarget) break;
        el = el.parentElement;
      }
    }

    isValidSwipe.current = canSwipe;

    if (canSwipe) {
      const touch = e.touches[0];
      touchStartY.current = touch.clientY;
      touchCurrentY.current = touch.clientY;
      touchStartTime.current = Date.now();
      
      const overlay = e.currentTarget;
      cardElementRef.current = Array.from(overlay.children).find(el => el.classList.contains('mt-auto')) || overlay.lastElementChild;
      // IMPORTANTE: NO mutar cardElementRef.current.style aquí. Mutar el DOM en touchstart 
      // invalida la capa de composición en Chrome Android y destruye el gesto de scroll nativo.
    }
    
    if (child?.props?.onTouchStart) {
      child.props.onTouchStart(e);
    }
  };

  const handleTouchMove = (e) => {
    if (isValidSwipe.current && touchStartY.current !== null) {
      touchCurrentY.current = e.touches[0].clientY;
      const rawDeltaY = touchCurrentY.current - touchStartY.current;
      
      if (rawDeltaY < -10) {
        // Si el usuario hace scroll hacia arriba de forma clara, cancelamos el gesto de cierre
        isValidSwipe.current = false;
        // IMPORTANTE: No tocar style.transform aquí para no ensuciar el DOM y romper el scroll
      } else if (rawDeltaY > 10) {
        // Solo empezamos a mutar el DOM si hay un drag claro hacia abajo
        const deltaY = rawDeltaY - 10;
        
        if (cardElementRef.current) {
          cardElementRef.current.style.transition = 'none'; // Ahora sí desactivamos la animación
          cardElementRef.current.style.transform = `translateY(${deltaY}px)`;
        }
      }
    }
    
    if (child?.props?.onTouchMove) {
      child.props.onTouchMove(e);
    }
  };

  const handleTouchEnd = (e) => {
    if (isValidSwipe.current && touchStartY.current !== null && touchCurrentY.current !== null) {
      const deltaY = touchCurrentY.current - touchStartY.current;
      const deltaTime = Date.now() - touchStartTime.current;
      const velocity = deltaY / deltaTime;
      
      if ((deltaY > 120) || (deltaY > 40 && velocity > 0.5)) {
        // Swipe exitoso, animamos la salida completa antes de desmontar
        if (cardElementRef.current) {
          cardElementRef.current.style.transition = 'transform 0.2s ease-out';
          cardElementRef.current.style.transform = `translateY(100%)`;
        }
        
        // Guardar referencias del DOM antes del setTimeout porque e.currentTarget se vuelve null
        const currentTarget = e.currentTarget;
        
        // Damos un pequeño retraso para que se vea la animación
        setTimeout(() => {
          let closed = false;
          
          if (onClose) {
            onClose();
            closed = true;
          } else if (child.props.onClick) {
            child.props.onClick({ 
              target: currentTarget, 
              currentTarget: currentTarget, 
              preventDefault: () => {}, 
              stopPropagation: () => {} 
            });
            closed = true;
          } else {
            // Fallback: Si el overlay no tiene onClick (ej: BugReportModal), buscamos un botón de cierre
            const buttons = currentTarget.querySelectorAll('button');
            for (const btn of buttons) {
              if (
                btn.querySelector('svg.lucide-x') || 
                btn.getAttribute('aria-label') === 'Cerrar' ||
                btn.textContent.toLowerCase().includes('cancelar') || 
                btn.textContent.toLowerCase().includes('cerrar')
              ) {
                btn.click();
                closed = true;
                break;
              }
            }
          }

          // Si por algún motivo no logramos cerrarlo, revertimos la animación para no dejar la pantalla oscura
          if (!closed && cardElementRef.current) {
            cardElementRef.current.style.transition = 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)';
            cardElementRef.current.style.transform = `translateY(0px)`;
          }
        }, 150);
      } else {
        // Cancelar swipe, volver a la posición original
        if (cardElementRef.current) {
          cardElementRef.current.style.transition = 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)';
          cardElementRef.current.style.transform = `translateY(0px)`;
          
          // Limpiar el estilo inline después de la animación
          setTimeout(() => {
            if (cardElementRef.current) {
              cardElementRef.current.style.transform = '';
              cardElementRef.current.style.transition = '';
            }
          }, 300);
        }
      }
    }
    
    touchStartY.current = null;
    touchCurrentY.current = null;
    touchStartTime.current = null;
    isValidSwipe.current = false;
    
    if (child?.props?.onTouchEnd) {
      child.props.onTouchEnd(e);
    }
  };

  const clonedChild = React.cloneElement(child, {
    ref: (node) => {
      overlayRef.current = node;
      if (child.ref) {
        if (typeof child.ref === 'function') child.ref(node);
        else child.ref.current = node;
      }
    },
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd
  });

  return createPortal(clonedChild, document.body);
};

export default ModalPortal;
