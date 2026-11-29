import { cn, EmptyState, Skeleton } from '../ui';

const hideClass = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell' };
const alignClass = { left: 'text-left', right: 'text-right', center: 'text-center' };

/**
 * The admin list table (docs/redesign/sprints.md, Sprint 5).
 * Sticky header, tabular numbers, row hover tint, skeleton rows while loading
 * and an empty state. Columns can hide below a breakpoint with `hideBelow`.
 *
 * columns: [{ key, header, render?(row), align?, hideBelow?, className?, width? }]
 */
export default function DataTable({
  columns,
  rows,
  rowKey = 'id',
  loading = false,
  skeletonRows = 5,
  caption,
  empty,
  onRowClick,
  className,
}) {
  const keyOf = (row, index) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey] ?? index);
  const cellBase = (col) => cn('px-4 py-3 align-middle', alignClass[col.align || 'left'], col.hideBelow && hideClass[col.hideBelow], col.className);

  if (!loading && rows.length === 0 && empty) {
    return <EmptyState {...empty} />;
  }

  return (
    <div className={cn('overflow-x-auto', className)} aria-busy={loading || undefined} data-lenis-prevent>
      <table className="w-full border-collapse text-caption tabular-nums">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="sticky top-0 z-10 bg-tint">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                style={col.width ? { width: col.width } : undefined}
                className={cn(cellBase(col), 'py-2.5 font-semibold whitespace-nowrap text-muted')}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {loading
            ? Array.from({ length: skeletonRows }, (_, i) => (
                <tr key={`skeleton-${i}`}>
                  {columns.map((col) => (
                    <td key={col.key} className={cellBase(col)}>
                      <Skeleton className={cn('h-4', col.align === 'right' ? 'ml-auto w-16' : 'w-3/4 max-w-48')} />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row, index) => (
                <tr
                  key={keyOf(row, index)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn('transition-colors duration-150 hover:bg-wash', onRowClick && 'cursor-pointer')}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={cn(cellBase(col), 'text-ink')}>
                      {col.render ? col.render(row) : row[col.key] ?? <span className="text-faint">Not set</span>}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
