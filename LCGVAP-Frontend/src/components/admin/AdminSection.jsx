import { cn } from '../ui';

/**
 * A titled admin panel: header row (title, optional description and actions)
 * over a body. Pass `flush` when the body is a table that runs edge to edge.
 */
export default function AdminSection({ title, description, actions, children, flush = false, className, id }) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section aria-labelledby={headingId} className={cn('overflow-hidden rounded-panel border border-line bg-paper', className)}>
      {(title || actions) && (
        <header className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {title && <h2 id={headingId} className="font-display text-title font-semibold text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-caption text-muted">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(!flush && 'p-5')}>{children}</div>
    </section>
  );
}
