/* frontend/src/components/TiltStatCard.jsx */
import React, { useRef } from 'react';
import './TiltStatCard.css';

/**
 * Tarjeta KPI de cristal con relieve 3D real (losa trasera extruida + cara
 * con backdrop-filter separada para no aplanar preserve-3d + parallax Z en
 * icono y cifra principal + reflejo especular móvil).
 */
export default function TiltStatCard({
  children,
  className = '',
  accentColor,
  maxTilt = 14,
  onClick,
  style,
  ...props
}) {
  const cardRef = useRef(null);

  const applyTilt = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const tiltStrength = e.pointerType === 'touch' ? maxTilt * 1.15 : maxTilt;
    const rx = (0.5 - py) * 2 * tiltStrength;
    const ry = (px - 0.5) * 2 * tiltStrength;
    const slx = (0.5 - px) * 14;
    const sly = 10 + (0.5 - py) * 8;

    el.dataset.tilting = 'true';
    el.style.setProperty('--srx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--sry', `${ry.toFixed(2)}deg`);
    el.style.setProperty('--sgx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--sgy', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--slx', `${slx.toFixed(1)}px`);
    el.style.setProperty('--sly', `${sly.toFixed(1)}px`);
  };

  const handlePointerDown = (e) => {
    if (e.pointerType === 'touch') {
      applyTilt(e);
    }
  };

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch' && !cardRef.current?.dataset.tilting) return;
    applyTilt(e);
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    delete el.dataset.tilting;
    el.style.setProperty('--srx', '4deg');
    el.style.setProperty('--sry', '0deg');
    el.style.setProperty('--sgx', '32%');
    el.style.setProperty('--sgy', '18%');
    el.style.setProperty('--slx', '0px');
    el.style.setProperty('--sly', '10px');
  };

  const mergedStyle = accentColor
    ? { ...style, '--pfg-stat-accent': accentColor }
    : style;

  return (
    <div className="pfg-stat-perspective">
      <div
        ref={cardRef}
        onClick={onClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerLeave}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        className={`pfg-stat-card group ${onClick ? 'cursor-pointer' : ''} ${className}`.trim()}
        style={{ touchAction: 'pan-y', ...mergedStyle }}
        {...props}
      >
        <div className="pfg-stat-slab" aria-hidden="true" />
        <div className="pfg-stat-glare-wrap" aria-hidden="true">
          <div className="pfg-stat-ambient" />
          <div className="pfg-stat-glare" />
        </div>
        <div className="pfg-stat-inner">{children}</div>
      </div>
    </div>
  );
}
