/* frontend/src/components/PublicToolsNavBar.jsx */
import React from 'react';
import { Link } from 'react-router-dom';
import { FaCalculator, FaUtensils, FaDumbbell, FaMugHot, FaNewspaper } from 'react-icons/fa6';

const TOOL_ITEMS = [
  {
    id: '1rm',
    to: '/calculadora-1rm',
    shortLabel: '1RM',
    fullLabel: 'Calculadora 1RM',
    icon: FaCalculator,
    iconColor: 'text-accent',
    activeClass: 'bg-accent/15 text-accent border border-accent/30 shadow-xs font-black',
  },
  {
    id: 'macros',
    to: '/calculadora-calorias-macros',
    shortLabel: 'Macros',
    fullLabel: 'Calorías y Macros',
    icon: FaUtensils,
    iconColor: 'text-emerald-400',
    activeClass: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-xs font-black',
  },
  {
    id: 'ejercicios',
    to: '/ejercicios',
    shortLabel: 'Ejercicios',
    fullLabel: 'Ejercicios',
    icon: FaDumbbell,
    iconColor: 'text-blue-400',
    activeClass: 'bg-blue-500/15 text-blue-400 border border-blue-500/30 shadow-xs font-black',
  },
  {
    id: 'guias',
    to: '/guias',
    shortLabel: 'Guías',
    fullLabel: 'Guías',
    icon: FaMugHot,
    iconColor: 'text-amber-400',
    activeClass: 'bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-xs font-black',
  },
  {
    id: 'noticias',
    to: '/noticias',
    shortLabel: 'Noticias',
    fullLabel: 'Noticias',
    icon: FaNewspaper,
    iconColor: 'text-purple-400',
    activeClass: 'bg-purple-500/15 text-purple-400 border border-purple-500/30 shadow-xs font-black',
  },
];

export default function PublicToolsNavBar({ active = '', className = '' }) {
  return (
    <nav
      aria-label="Herramientas públicas"
      className={`flex flex-nowrap sm:grid sm:grid-cols-5 items-center gap-1 sm:gap-1.5 p-1 rounded-2xl bg-black/5 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 backdrop-blur-xl w-full overflow-x-auto scrollbar-none ${className}`}
    >
      {TOOL_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.id;

        return (
          <Link
            key={item.id}
            to={item.to}
            className={`shrink-0 flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 sm:py-2 px-2.5 sm:px-2 rounded-xl text-[11px] sm:text-xs transition-colors min-w-0 whitespace-nowrap ${
              isActive
                ? item.activeClass
                : 'hover:bg-black/5 dark:hover:bg-white/5 text-text-secondary hover:text-text-primary font-bold'
            }`}
          >
            <Icon className={`${isActive ? '' : item.iconColor} text-[11px] sm:text-xs shrink-0`} />
            <span className="sm:hidden">{item.shortLabel}</span>
            <span className="truncate hidden sm:inline">{item.fullLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}
