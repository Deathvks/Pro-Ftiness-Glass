/* frontend/src/components/HubHero3D.jsx */
import React, { useRef, useEffect } from 'react';
import { FaChartLine, FaDumbbell, FaSliders, FaTrophy } from 'react-icons/fa6';
import './HubHero3D.css';

/**
 * Hero 3D puro en CSS GPU (sin WebGL ni backdrop-filter) para el Hub.
 * - Mantiene 120 fps constantes en escritorio y móvil incluso sobre fondos animados.
 * - 0 requests externos (funciona al instante offline en PWA / Capacitor).
 * - Se adapta automáticamente al color de acento de cualquier tema.
 */
export default function HubHero3D({
  eyebrow = 'Centro de control',
  title = 'Explorar',
  subtitle = 'Tu centro de control. Descubre retos, ajusta tu perfil y analiza todo tu progreso en un solo lugar.',
}) {
  const heroRef = useRef(null);
  const rectRef = useRef(null);
  const rafRef = useRef(0);
  const latestRef = useRef(null);

  useEffect(() => {
    const clearRect = () => {
      rectRef.current = null;
    };
    window.addEventListener('resize', clearRect, { passive: true });
    return () => {
      window.removeEventListener('resize', clearRect);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const flush = () => {
    rafRef.current = 0;
    const el = heroRef.current;
    const d = latestRef.current;
    if (!el || !d) return;

    const { px, py } = d;
    const rx = (0.5 - py) * 10;
    const ry = (px - 0.5) * 12;
    const hx = (px - 0.5) * 28;
    const hy = (py - 0.5) * 18;

    el.dataset.tilting = 'true';
    el.style.setProperty('--hrx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--hry', `${ry.toFixed(2)}deg`);
    el.style.setProperty('--hpx', `${hx.toFixed(1)}px`);
    el.style.setProperty('--hpy', `${hy.toFixed(1)}px`);
  };

  const schedule = (e) => {
    const el = heroRef.current;
    if (!el) return;
    if (!rectRef.current) rectRef.current = el.getBoundingClientRect();
    const r = rectRef.current;
    if (!r.width || !r.height) return;

    latestRef.current = {
      px: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      py: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    };
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(flush);
    }
  };

  const handleEnter = (e) => {
    const el = heroRef.current;
    if (el) rectRef.current = el.getBoundingClientRect();
    if (e.pointerType === 'mouse') schedule(e);
  };

  const handleDown = (e) => {
    const el = heroRef.current;
    if (el) rectRef.current = el.getBoundingClientRect();
    if (e.pointerType === 'touch') schedule(e);
  };

  const handleMove = (e) => {
    if (e.pointerType === 'touch' && !heroRef.current?.dataset.tilting) return;
    schedule(e);
  };

  const handleReset = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    latestRef.current = null;
    rectRef.current = null;
    const el = heroRef.current;
    if (!el) return;
    delete el.dataset.tilting;
    el.style.setProperty('--hrx', '0deg');
    el.style.setProperty('--hry', '0deg');
    el.style.setProperty('--hpx', '0px');
    el.style.setProperty('--hpy', '0px');
  };

  return (
    <div className="pfg-hub-hero-perspective">
      <div
        ref={heroRef}
        onPointerEnter={handleEnter}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleReset}
        onPointerLeave={handleReset}
        onPointerCancel={handleReset}
        className="pfg-hub-hero"
      >
        <div className="pfg-hub-hero-slab" aria-hidden="true" />
        <div className="pfg-hub-hero-stage" aria-hidden="true">
          <div className="pfg-hub-grid-floor" />
          <div className="pfg-hub-hero-glare" />
          <div className="pfg-hub-hero-scrim" />
        </div>

        <div className="pfg-hub-hero-content">
          <div className="pfg-hub-hero-copy">
            <span className="pfg-hub-eyebrow">
              <span className="pfg-hub-eyebrow-dot" />
              {eyebrow}
            </span>
            <h1 className="pfg-hub-hero-title">{title}</h1>
            <p className="pfg-hub-hero-sub">{subtitle}</p>
          </div>

          <div className="pfg-hub-orbit-wrap" aria-hidden="true">
            <div className="pfg-hub-orbit-core">
              <div className="pfg-hub-ring pfg-hub-ring--outer" />
              <div className="pfg-hub-ring pfg-hub-ring--inner" />
              <div className="pfg-hub-medallion">
                <FaDumbbell className="text-2xl sm:text-3xl" />
              </div>
              <div className="pfg-hub-chip pfg-hub-chip--a">
                <FaTrophy size={14} />
              </div>
              <div className="pfg-hub-chip pfg-hub-chip--b">
                <FaChartLine size={14} />
              </div>
              <div className="pfg-hub-chip pfg-hub-chip--c">
                <FaSliders size={13} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
