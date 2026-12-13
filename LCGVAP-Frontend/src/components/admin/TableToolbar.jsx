import { Search, X } from 'lucide-react';
import { cn, Input } from '../ui';

/**
 * Search box (and optional filters) above an admin table.
 * `search` / `onSearch` control the text; `children` holds extra filters.
 */
export default function TableToolbar({ search, onSearch, placeholder = 'Search', label = 'Search', children, summary, className }) {
  return (
    <div className={cn('flex flex-col gap-3 border-b border-line px-5 py-3 sm:flex-row sm:items-center', className)}>
      {onSearch && (
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" strokeWidth={1.75} aria-hidden="true" />
          <Input
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={placeholder}
            aria-label={label}
            className="h-10 pr-9 pl-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearch('')}
              className="absolute top-1/2 right-1 flex size-8 -translate-y-1/2 items-center justify-center rounded-doc text-muted hover:bg-tint"
              aria-label="Clear search"
            >
              <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {children}
      {summary && <p className="text-caption text-muted sm:ml-auto" aria-live="polite">{summary}</p>}
    </div>
  );
}
