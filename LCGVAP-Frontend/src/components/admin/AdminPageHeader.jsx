import { cn } from '../ui';

/**
 * Title block for an admin page: smaller than the public PageHeader so the
 * work, not the heading, fills the screen. Optional count beside the title.
 */
export default function AdminPageHeader({ title, description, count, actions, className }) {
  return (
    <header className={cn('flex flex-col gap-4 md:flex-row md:items-end md:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-baseline gap-x-3 font-display text-heading font-semibold text-balance text-ink">
          {title}
          {count != null && (
            <span className="font-sans text-body font-semibold text-muted tabular-nums">{new Intl.NumberFormat().format(count)}</span>
          )}
        </h1>
        {description && <p className="mt-1.5 max-w-measure text-body text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
