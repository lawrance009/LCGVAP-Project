import { useState } from 'react';
import { cn } from '../../ui';
import { SERIES, formatNumber, monthLabel, niceTicks } from './chartUtils';

const series = [
  { key: 'registered', label: 'Registered', color: SERIES.registered },
  { key: 'verified', label: 'Verified', color: SERIES.verified },
];

/**
 * Registrations and verifications per month, as paired columns on one axis
 * (both are counts of graduates). Hovering or focusing a month shows its values.
 */
export default function ActivityChart({ months, showTable = false }) {
  const [active, setActive] = useState(null);
  const max = Math.max(0, ...months.flatMap((m) => [m.registered, m.verified]));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const pct = (value) => `${(value / top) * 100}%`;
  const activeMonth = active != null ? months[active] : null;

  if (showTable) {
    return (
      <table className="w-full text-caption tabular-nums">
        <caption className="sr-only">Registrations and verifications per month</caption>
        <thead>
          <tr className="border-b border-line text-left text-muted">
            <th scope="col" className="py-2 font-semibold">Month</th>
            <th scope="col" className="py-2 text-right font-semibold">Registered</th>
            <th scope="col" className="py-2 text-right font-semibold">Verified</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {[...months].reverse().map((m) => (
            <tr key={m.month}>
              <th scope="row" className="py-2 text-left font-normal text-ink">{monthLabel(m.month, 'long')}</th>
              <td className="py-2 text-right">{formatNumber(m.registered)}</td>
              <td className="py-2 text-right">{formatNumber(m.verified)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-caption text-muted" aria-label="Legend">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="size-2.5 rounded-[2px]" style={{ background: s.color }} aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>

      <div className="relative flex h-56 pl-8" onMouseLeave={() => setActive(null)}>
        {/* Gridlines and y-axis ticks */}
        <div className="pointer-events-none absolute inset-y-0 right-0 left-8" aria-hidden="true">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-tint" style={{ bottom: pct(t) }}>
              <span className="absolute -top-2.5 -left-8 w-6 text-right text-[12px] leading-5 text-muted tabular-nums">{formatNumber(t)}</span>
            </div>
          ))}
        </div>

        {/* One focusable band per month */}
        <div className="relative flex flex-1 items-end border-b border-line-strong">
          {months.map((m, i) => (
            <button
              key={m.month}
              type="button"
              className={cn(
                'group relative flex h-full flex-1 items-end justify-center gap-0.5 focus-visible:outline-offset-[-2px]',
                active === i && 'bg-wash'
              )}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              aria-label={`${monthLabel(m.month, 'long')}: ${m.registered} registered, ${m.verified} verified`}
            >
              {series.map((s) => (
                <span
                  key={s.key}
                  className="w-[min(10px,30%)] rounded-t-[3px] transition-[height] duration-300 ease-out"
                  style={{ height: m[s.key] ? pct(m[s.key]) : 0, minHeight: m[s.key] ? 2 : 0, background: s.color }}
                />
              ))}
            </button>
          ))}

          {activeMonth && (
            <div
              role="status"
              className="pointer-events-none absolute -top-2 z-10 w-40 -translate-x-1/2 -translate-y-full rounded-doc border border-line bg-paper px-3 py-2 text-caption shadow-overlay"
              style={{ left: `clamp(80px, ${((active + 0.5) / months.length) * 100}%, calc(100% - 80px))` }}
            >
              <p className="mb-1 font-semibold text-ink">{monthLabel(activeMonth.month, 'long')}</p>
              {series.map((s) => (
                <p key={s.key} className="flex items-center justify-between gap-3 text-muted">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-[2px]" style={{ background: s.color }} aria-hidden="true" />
                    {s.label}
                  </span>
                  <span className="font-semibold text-ink tabular-nums">{formatNumber(activeMonth[s.key])}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Month labels: every other month on narrow screens */}
      <div className="mt-2 flex pl-8 text-[12px] text-muted" aria-hidden="true">
        {months.map((m, i) => (
          <span key={m.month} className={cn('flex-1 text-center', i % 2 === 1 && 'max-sm:invisible')}>
            {monthLabel(m.month)}
          </span>
        ))}
      </div>
    </div>
  );
}
