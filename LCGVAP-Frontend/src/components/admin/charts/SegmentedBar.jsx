import { formatNumber } from './chartUtils';

/**
 * One whole split into parts (a figure, not an axis chart), with a legend that
 * carries every label and value so identity never depends on colour alone.
 * parts: [{ key, label, value, color }]
 */
export default function SegmentedBar({ parts, label }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  const visible = parts.filter((p) => p.value > 0);

  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-tint" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(', ')}`}>
        {visible.map((p) => (
          <div
            key={p.key}
            className="h-full transition-[flex-grow] duration-500 ease-out first:rounded-l-full last:rounded-r-full"
            style={{ flexGrow: p.value, background: p.color }}
            title={`${p.label}: ${formatNumber(p.value)}`}
          />
        ))}
      </div>
      <dl className="mt-4 space-y-2.5 text-caption">
        {parts.map((p) => (
          <div key={p.key} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-muted">
              <span className="size-2.5 rounded-[2px]" style={{ background: p.color }} aria-hidden="true" />
              {p.label}
            </dt>
            <dd className="text-muted tabular-nums">
              <span className="font-semibold text-ink">{formatNumber(p.value)}</span>
              {total > 0 && <span className="ml-2 inline-block w-9 text-right">{Math.round((p.value / total) * 100)}%</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
