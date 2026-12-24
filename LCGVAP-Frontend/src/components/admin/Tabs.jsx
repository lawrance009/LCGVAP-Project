import { useRef } from 'react';
import { cn } from '../ui';

/**
 * Underline tabs that switch the list below them.
 * tabs: [{ value, label, count?, icon? }]. Arrow keys move between tabs.
 */
export default function Tabs({ tabs, value, onChange, label, className }) {
  const listRef = useRef(null);

  const onKeyDown = (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const index = tabs.findIndex((t) => t.value === value);
    const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    onChange(next.value);
    listRef.current?.querySelector(`[data-value="${next.value}"]`)?.focus();
  };

  return (
    <div ref={listRef} role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cn('flex gap-6 overflow-x-auto border-b border-line', className)}>
      {tabs.map((tab) => {
        const selected = tab.value === value;
        const Icon = tab.icon;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            data-value={tab.value}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.value)}
            className={cn(
              '-mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 text-caption font-semibold transition-colors duration-150',
              selected ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            )}
          >
            {Icon && <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />}
            {tab.label}
            {tab.count != null && <span className="rounded-doc bg-tint px-1.5 text-muted tabular-nums">{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
