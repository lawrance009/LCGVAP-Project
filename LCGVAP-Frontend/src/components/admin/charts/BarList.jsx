import { SERIES, formatNumber } from './chartUtils';

/**
 * Ranked horizontal bars for one series (single hue, so no legend).
 * Label above each bar, value at the tip. Extra rows fold into "Other".
 * items: [{ label, title?, count }]
 */
export default function BarList({ items, maxRows = 6, unit = '', color = SERIES.verified }) {
  const sorted = [...items].sort((a, b) => b.count - a.count);
  const shown = sorted.slice(0, maxRows);
  const rest = sorted.slice(maxRows);
  if (rest.length) shown.push({ label: `Other (${rest.length})`, count: rest.reduce((n, r) => n + r.count, 0), other: true });

  const max = Math.max(1, ...shown.map((i) => i.count));
  const total = shown.reduce((n, i) => n + i.count, 0);

  return (
    <ul className="space-y-3.5">
      {shown.map((item) => {
        const share = total ? Math.round((item.count / total) * 100) : 0;
        return (
          <li key={item.label} title={`${item.title || item.label}: ${formatNumber(item.count)}${unit ? ` ${unit}` : ''} (${share}%)`}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-caption">
              <span className="truncate text-ink">{item.title || item.label}</span>
              <span className="shrink-0 text-muted tabular-nums">
                <span className="font-semibold text-ink">{formatNumber(item.count)}</span>
                <span className="ml-2 inline-block w-9 text-right">{share}%</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-tint">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out"
                style={{ width: `${(item.count / max) * 100}%`, background: item.other ? SERIES.neutral : color }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
