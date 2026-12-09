/* frontend/src/components/PublicToolsNavBar.jsx */
import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaCalculator, FaUtensils, FaDumbbell, FaMugHot, FaNewspaper } from 'react-icons/fa6';
import GlassSegmentedTabs from './GlassSegmentedTabs';

const TOOL_ITEMS = [
  {
    id: '1rm',
    to: '/calculadora-1rm',
    shortLabel: '1RM',
    fullLabel: 'Calculadora 1RM',
    icon: FaCalculator,
    iconColor: 'text-accent',
  },
  {
    id: 'macros',
    to: '/calculadora-calorias-macros',
    shortLabel: 'Macros',
    fullLabel: 'Calorías y Macros',
    icon: FaUtensils,
    iconColor: 'text-emerald-400',
  },
  {
    id: 'ejercicios',
    to: '/ejercicios',
    shortLabel: 'Ejercicios',
    fullLabel: 'Ejercicios',
    icon: FaDumbbell,
    iconColor: 'text-blue-400',
  },
  {
    id: 'guias',
    to: '/guias',
    shortLabel: 'Guías',
    fullLabel: 'Guías',
    icon: FaMugHot,
    iconColor: 'text-amber-400',
  },
  {
    id: 'noticias',
    to: '/noticias',
    shortLabel: 'Noticias',
    fullLabel: 'Noticias',
    icon: FaNewspaper,
    iconColor: 'text-purple-400',
  },
];

export default function PublicToolsNavBar({ active = '', className = '' }) {
  const navigate = useNavigate();

  const segmentedItems = useMemo(
    () =>
      TOOL_ITEMS.map((item) => {
        const Icon = item.icon;
        return {
          value: item.id,
          label: (
            <span className="inline-flex items-center justify-center gap-1.5 min-w-0 max-w-full">
              <Icon className={`${item.iconColor} text-[11px] sm:text-xs shrink-0`} />
              <span className="sm:hidden truncate">{item.shortLabel}</span>
              <span className="hidden sm:inline truncate">{item.fullLabel}</span>
            </span>
          ),
        };
      }),
    []
  );

  const handleSelectTool = (nextId) => {
    if (!nextId || nextId === active) return;
    const target = TOOL_ITEMS.find((item) => item.id === nextId);
    if (target?.to) {
      navigate(target.to);
    }
  };

  return (
    <nav aria-label="Herramientas públicas" className={`w-full ${className}`.trim()}>
      <GlassSegmentedTabs
        scrollable
        size="lg"
        ariaLabel="Herramientas públicas"
        value={active}
        onChange={handleSelectTool}
        items={segmentedItems}
        className="app-glisse-segmented--tools !py-3"
      />
    </nav>
  );
}
