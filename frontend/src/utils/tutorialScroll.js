/* frontend/src/utils/tutorialScroll.js */

export function findVisibleTutorialElement(selectorOrFn) {
  if (typeof document === 'undefined') return null;
  const target = typeof selectorOrFn === 'function' ? selectorOrFn() : selectorOrFn;
  if (!target) return null;
  if (target instanceof Element) {
    return target.getClientRects().length > 0 ? target : null;
  }
  if (typeof target !== 'string') return null;

  const matches = Array.from(document.querySelectorAll(target));
  for (const el of matches) {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    if (
      el.getClientRects().length > 0 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      rect.width > 0 &&
      rect.height > 0
    ) {
      return el;
    }
  }
  return matches[0] || null;
}

export function scrollDriverTarget(element, step, driverRef) {
  if (typeof document === 'undefined') return;
  let node = element instanceof Element ? element : element?.node || null;

  if (!node && step?.element) {
    node = findVisibleTutorialElement(step.element);
  }
  if (!node && typeof element?.element === 'string') {
    node = findVisibleTutorialElement(element.element);
  }
  if (!node || typeof node.scrollIntoView !== 'function') return;

  try {
    node.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  } catch {
    node.scrollIntoView(true);
  }

  // Re-sincronizar el spotlight y popover de driver.js tras finalizar el scroll dentro de contenedores con overflow
  const syncOverlay = () => {
    try {
      if (driverRef?.current?.isActive?.()) {
        driverRef.current.refresh?.();
      }
    } catch {
      // Ignore refresh if driver already destroyed
    }
  };
  window.setTimeout(syncOverlay, 140);
  window.setTimeout(syncOverlay, 360);
}
