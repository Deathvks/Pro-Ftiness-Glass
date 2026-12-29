/* frontend/src/components/TiltStatCard.jsx */
import React, { useRef } from 'react';
import './TiltStatCard.css';

/**
 * Tarjeta KPI de cristal con inclinación 3D interactiva, reflejo especular
 * y relieve por capas (parallax Z) impulsado por variables CSS (sin re-renders).
 * Se desactiva automáticamente en pantallas táctiles y con prefers-reduced-motion.
 */
export default function TiltStatCard({
  children,
  className = '',
  accentColor,
  maxTilt = 9,
  onClick,
  style,
  ...props
}) {
  const cardRef = useRef(null);

  const handlePointerMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 2 * maxTilt;
    const ry = (px - 0.5) * 2 * maxTilt;

    el.dataset.tilting = 'true';
    el.style.setProperty('--srx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--sry', `${ry.toFixed(2)}deg`);
    el.style.setProperty('--sgx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--sgy', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--sg-opacity', '1');
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    delete el.dataset.tilting;
    el.style.setProperty('--srx', '0deg');
    el.style.setProperty('--sry', '0deg');
    el.style.setProperty('--sg-opacity', '0');
  };

  const mergedStyle = accentColor
    ? { ...style, '--pfg-stat-accent': accentColor }
    : style;

  return (
    <div className="pfg-stat-perspective">
      <div
        ref={cardRef}
        onClick={onClick}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        className={`pfg-stat-card glass group ${onClick ? 'cursor-pointer' : ''} ${className}`.trim()}
        style={mergedStyle}
        {...props}
      >
        <div className="pfg-stat-glare-wrap" aria-hidden="true">
          <div className="pfg-stat-ambient" />
          <div className="pfg-stat-glare" />
        </div>
        <div className="pfg-stat-inner">{children}</div>
      </div>
    </div>
  );
}
