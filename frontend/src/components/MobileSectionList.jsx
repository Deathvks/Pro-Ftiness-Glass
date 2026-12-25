import { ChevronRight } from 'lucide-react';

export default function MobileSectionList({ id, label, sections, onSelect, tutorialPrefix = 'settings-tab', disableShadow = false }) {
  return (
    <nav id={id} aria-label={label} className="md:hidden w-full">
      <ul className="glass overflow-hidden rounded-2xl divide-y divide-glass-border" style={disableShadow ? { boxShadow: 'none' } : undefined}>
        {sections.map(({ id: section, label: title, icon: Icon, danger, count, badge, badgeLabel }) => (
          <li key={section}>
            <button
              type="button"
              data-tutorial={`${tutorialPrefix}-${section}`}
              onClick={() => onSelect(section)}
              className="flex min-h-11 w-full items-center gap-3 px-3 py-1.5 text-left text-text-primary transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10"
            >
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${danger ? 'bg-red-500/10 text-red-500' : 'bg-accent/10 text-accent'}`}>
                <Icon size={16} aria-hidden="true" />
              </span>
              <span className="flex-1 min-w-0 truncate text-sm font-bold leading-snug">{title}</span>
              {count > 0 ? (
                <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-bold text-red-500">{count > 99 ? '99+' : count}</span>
              ) : badgeLabel ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/15 border border-accent/30 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-accent">
                  <span className="size-1.5 rounded-full bg-accent animate-pulse" aria-hidden="true" />
                  {badgeLabel}
                </span>
              ) : badge ? (
                <span className="relative inline-flex size-2.5 shrink-0" aria-label="Aviso pendiente">
                  <span className={`absolute inset-0 rounded-full animate-ping opacity-75 ${danger ? 'bg-red-500' : 'bg-accent'}`} />
                  <span className={`relative inline-flex size-2.5 rounded-full ${danger ? 'bg-red-500' : 'bg-accent'}`} />
                </span>
              ) : null}
              <ChevronRight size={18} className="shrink-0 text-text-muted" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
