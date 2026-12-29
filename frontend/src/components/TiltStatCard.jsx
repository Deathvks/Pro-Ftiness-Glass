/* frontend/src/components/TiltStatCard.jsx */
import React, { useRef, useEffect } from 'react';
import './TiltStatCard.css';

const GLARE_HALF = 130;

/**
 * Tarjeta de cristal 3D optimizada para 120 fps:
 * - Cachea el rectángulo al entrar/tocar (cero getBoundingClientRect por evento).
 * - Agrupa mutaciones en requestAnimationFrame (1 actualización por refresco).
 * - Mueve solo transform (glare con translate3d + tarjeta con rotateX/Y).
 */
export default function TiltStatCard({
  children,
  className = '',
  accentColor,
  maxTilt = 13,
  variant,
  onClick,
  style,
  ...props
}) {
  const cardRef = useRef(null);
  const rectRef = useRef(null);
  const rafRef = useRef(0);
  const latestRef = useRef(null);

  useEffect(() => {
    const clearRect = () => {
      rectRef.current = null;
    };
    window.addEventListener('resize', clearRect, { passive: true });
    window.addEventListener('scroll', clearRect, { passive: true, capture: true });
    return () => {
      window.removeEventListener('resize', clearRect);
      window.removeEventListener('scroll', clearRect, { capture: true });
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const flushFrame = () => {
    rafRef.current = 0;
    const el = cardRef.current;
    const data = latestRef.current;
    if (!el || !data) return;

    const { px, py, w, h, tiltStrength } = data;
    const rx = (0.5 - py) * 2 * tiltStrength;
    const ry = (px - 0.5) * 2 * tiltStrength;
    const tx = px * w - GLARE_HALF;
    const ty = py * h - GLARE_HALF;

    el.dataset.tilting = 'true';
    el.style.setProperty('--srx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--sry', `${ry.toFixed(2)}deg`);
    el.style.setProperty('--sgtx', `${tx.toFixed(1)}px`);
    el.style.setProperty('--sgty', `${ty.toFixed(1)}px`);
  };

  const scheduleTilt = (e) => {
    const el = cardRef.current;
    if (!el) return;
    if (!rectRef.current) {
      rectRef.current = el.getBoundingClientRect();
    }
    const rect = rectRef.current;
    if (!rect.width || !rect.height) return;

    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const tiltStrength = e.pointerType === 'touch' ? maxTilt * 1.1 : maxTilt;

    latestRef.current = { px, py, w: rect.width, h: rect.height, tiltStrength };
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(flushFrame);
    }
  };

  const handlePointerEnter = (e) => {
    const el = cardRef.current;
    if (el) rectRef.current = el.getBoundingClientRect();
    if (e.pointerType === 'mouse') scheduleTilt(e);
  };

  const handlePointerDown = (e) => {
    const el = cardRef.current;
    if (el) rectRef.current = el.getBoundingClientRect();
    if (e.pointerType === 'touch') scheduleTilt(e);
  };

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch' && !cardRef.current?.dataset.tilting) return;
    scheduleTilt(e);
  };

  const handlePointerLeave = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    latestRef.current = null;
    rectRef.current = null;
    const el = cardRef.current;
    if (!el) return;
    delete el.dataset.tilting;
    el.style.setProperty('--srx', variant === 'wide' ? '1.8deg' : '3.5deg');
    el.style.setProperty('--sry', '0deg');
    el.style.setProperty('--sgtx', '-20px');
    el.style.setProperty('--sgty', '-30px');
  };

  const mergedStyle = accentColor
    ? { ...style, '--pfg-stat-accent': accentColor }
    : style;

  const variantClass = variant === 'wide' ? 'pfg-stat-card--wide' : '';

  return (
    <div className="pfg-stat-perspective">
      <div
        ref={cardRef}
        onClick={onClick}
        onPointerEnter={handlePointerEnter}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerLeave}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        className={`pfg-stat-card ${variantClass} group ${onClick ? 'cursor-pointer' : ''} ${className}`.trim()}
        style={{ touchAction: 'pan-y', ...mergedStyle }}
        {...props}
      >
        <div className="pfg-stat-slab" aria-hidden="true" />
        <div className="pfg-stat-glare-wrap" aria-hidden="true">
          <div className="pfg-stat-ambient" />
          <div className="pfg-stat-glare" />
          <div className="pfg-stat-sheen" />
        </div>
        <div className="pfg-stat-inner">{children}</div>
      </div>
    </div>
  );
}
