import { Link } from 'react-router-dom';
import { cn, Skeleton } from '../ui';

const formatNumber = (value) => new Intl.NumberFormat().format(Number(value || 0));

/**
 * One headline figure: label, value, and an optional note or delta.
 * `emphasis` adds a small red marker for "needs action" figures.
 * With `to`, the whole tile links to the page that owns the figure.
 */
export default function StatTile({ label, value, note, icon: Icon, to, emphasis = false, loading = false, format = formatNumber }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-caption text-muted">
          {emphasis && <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />}
          {label}
        </p>
        {Icon && <Icon className="size-4 shrink-0 text-faint" strokeWidth={1.75} aria-hidden="true" />}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-16" />
      ) : (
        <p className="mt-2 text-heading leading-none font-semibold tracking-tight text-ink tabular-nums">{format(value)}</p>
      )}
      {note && <p className="mt-2 text-[13px] leading-5 text-muted">{note}</p>}
    </>
  );

  const classes = cn(
    'block rounded-panel border border-line bg-paper px-5 py-4',
    to && 'transition-colors duration-150 hover:border-line-strong'
  );

  return to ? <Link to={to} className={classes}>{body}</Link> : <div className={classes}>{body}</div>;
}
