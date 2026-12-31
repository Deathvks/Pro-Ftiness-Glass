/* frontend/src/components/PartnerBadge3D.jsx */
import React from 'react';
import './PartnerBadge3D.css';

const PALETTES = {
  emerald: {
    top: 'linear-gradient(145deg, #34d399 0%, #059669 100%)',
    mid: '#047857',
    back: '#065f46',
    ring: 'rgba(52, 211, 153, 0.78)',
    glow: 'rgba(16, 185, 129, 0.34)',
    icon: '#042f2e',
  },
  sky: {
    top: 'linear-gradient(145deg, #38bdf8 0%, #0284c7 100%)',
    mid: '#0369a1',
    back: '#075985',
    ring: 'rgba(56, 189, 248, 0.78)',
    glow: 'rgba(14, 165, 233, 0.34)',
    icon: '#082f49',
  },
  violet: {
    top: 'linear-gradient(145deg, #c084fc 0%, #7c3aed 100%)',
    mid: '#6d28d9',
    back: '#5b21b6',
    ring: 'rgba(192, 132, 252, 0.78)',
    glow: 'rgba(139, 92, 246, 0.34)',
    icon: '#2e1065',
  },
  amber: {
    top: 'linear-gradient(145deg, #fbbf24 0%, #d97706 100%)',
    mid: '#b45309',
    back: '#92400e',
    ring: 'rgba(251, 191, 36, 0.78)',
    glow: 'rgba(245, 158, 11, 0.34)',
    icon: '#451a03',
  },
  cyan: {
    top: 'linear-gradient(145deg, #22d3ee 0%, #0891b2 100%)',
    mid: '#0e7490',
    back: '#155e75',
    ring: 'rgba(34, 211, 238, 0.78)',
    glow: 'rgba(6, 182, 212, 0.34)',
    icon: '#083344',
  },
};

/**
 * Insignia 3D animada puramente en GPU (transform + opacity).
 * Sin backdrop-filter ni filter:blur dentro de preserve-3d para mantener 120 fps.
 */
export default function PartnerBadge3D({
  icon,
  tone = 'emerald',
  motion = 'tilt',
  shape = 'squircle',
  delay = 0,
}) {
  const palette = PALETTES[tone] || PALETTES.emerald;
  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-[16px]';

  return (
    <div
      className="pfg-badge3d-stage shrink-0"
      style={{
        '--b3d-glow': palette.glow,
        '--b3d-ring': palette.ring,
        '--b3d-delay': `${delay}s`,
      }}
      aria-hidden="true"
    >
      <div className="pfg-badge3d-orbit-wrap">
        <div className="pfg-badge3d-orbit" />
      </div>

      <div className={`pfg-badge3d-body pfg-badge3d-motion--${motion}`}>
        {/* Capas de extrusión (canto 3D real sin canvas ni blur) */}
        <span
          className={`pfg-badge3d-slice ${radiusClass}`}
          style={{ background: palette.back, transform: 'translateZ(-8px)' }}
        />
        <span
          className={`pfg-badge3d-slice ${radiusClass}`}
          style={{ background: palette.mid, transform: 'translateZ(-4px)' }}
        />
        {/* Cara frontal iluminada */}
        <span
          className={`pfg-badge3d-face ${radiusClass}`}
          style={{ background: palette.top }}
        >
          <span className="pfg-badge3d-sheen" />
        </span>
        {/* Icono flotando por delante en Z */}
        <span className="pfg-badge3d-icon" style={{ color: palette.icon }}>
          {icon}
        </span>
      </div>
    </div>
  );
}
