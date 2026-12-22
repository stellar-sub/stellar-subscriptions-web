/** A week-over-week revenue trend, ready to render as a small indicator pill. */
export interface RevenueTrend {
  label: string;
  className: string;
}

/**
 * Compares this week's revenue against last week's. Zero previous revenue
 * is treated as "New" (not a divide-by-zero or an infinite percentage) when
 * this week has any revenue, and flat otherwise.
 */
export function trendFor(current: bigint, previous: bigint): RevenueTrend {
  if (previous === BigInt(0)) {
    return current > BigInt(0)
      ? { label: 'New', className: 'bg-gray-100 text-gray-700' }
      : { label: '→ 0%', className: 'bg-gray-100 text-gray-700' };
  }
  const diff = current - previous;
  const pct = Number((diff * BigInt(10000)) / previous) / 100;
  if (diff > BigInt(0)) {
    return { label: `▲ ${pct.toFixed(0)}%`, className: 'bg-green-100 text-green-700' };
  }
  if (diff < BigInt(0)) {
    return { label: `▼ ${Math.abs(pct).toFixed(0)}%`, className: 'bg-red-100 text-red-700' };
  }
  return { label: '→ 0%', className: 'bg-gray-100 text-gray-700' };
}
