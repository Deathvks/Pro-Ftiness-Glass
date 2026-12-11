import React from 'react';
import { Button } from 'glisse';
import { ChevronLeft, X } from 'lucide-react';

/**
 * Botón circular Apple Liquid Glass para acciones de retorno/atrás.
 */
export default function LiquidGlassBackButton({
  onClick,
  ariaLabel = 'Volver',
  title = 'Volver',
  size = 'lg',
  className = '',
  icon,
  disabled = false,
  ...rest
}) {
  return (
    <Button
      type="button"
      variant="glass"
      size={size}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      title={title}
      icon={icon || <ChevronLeft size={size === 'sm' ? 16 : 20} strokeWidth={2.5} />}
      className={`app-lg-back-btn shrink-0 ${className}`.trim()}
      {...rest}
    />
  );
}

/**
 * Botón circular Apple Liquid Glass para cerrar modales, cajones y avisos.
 */
export function LiquidGlassCloseButton({
  onClick,
  ariaLabel = 'Cerrar',
  title = 'Cerrar',
  size = 'lg',
  tone = 'auto',
  iconSize,
  className = '',
  disabled = false,
  ...rest
}) {
  const resolvedIconSize = iconSize ?? (size === 'sm' ? 15 : size === 'md' ? 18 : 20);
  const toneClass = tone === 'dark' ? 'app-lg-back-btn--dark' : '';
  return (
    <Button
      type="button"
      variant="glass"
      size={size}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      title={title}
      data-glisse-refraction="off"
      icon={<X size={resolvedIconSize} strokeWidth={2.5} />}
      className={`app-lg-back-btn app-lg-close-btn ${toneClass} shrink-0 ${className}`.trim()}
      {...rest}
    />
  );
}
