// Chart colours validated with the dataviz palette checker on both surfaces
// (lightness band, chroma floor, colour-blind separation, 3:1 contrast).
// Values live in index.css so dark mode can select its own steps.
export const SERIES = {
  verified: 'var(--chart-verified)', // light #3C5A94, dark #6A8BE0
  registered: 'var(--chart-registered)', // light #BF0A30, dark #E8546B: joining actions are red
  neutral: 'var(--chart-neutral)', // "other" / archived, never a series identity
};

export const formatNumber = (value) => new Intl.NumberFormat().format(Number(value || 0));

/** Round an axis maximum up to a clean value with about `count` ticks. */
export const niceTicks = (max, count = 4) => {
  if (!max || max <= 0) return [0, 1];
  if (max <= count) return Array.from({ length: Math.ceil(max) + 1 }, (_, i) => i);
  const raw = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw);
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: top / step + 1 }, (_, i) => i * step);
};

export const monthLabel = (yyyyMm, style = 'short') => {
  const [y, m] = yyyyMm.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, style === 'long' ? { month: 'long', year: 'numeric' } : { month: 'short' });
};
