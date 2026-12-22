import { describe, it, expect } from 'vitest';
import { trendFor } from './revenue-trend';

describe('trendFor', () => {
  it('labels a positive change as up, in green, with the percentage', () => {
    const trend = trendFor(120n, 100n);
    expect(trend.label).toBe('▲ 20%');
    expect(trend.className).toContain('green');
  });

  it('labels a negative change as down, in red, with the absolute percentage', () => {
    const trend = trendFor(50n, 100n);
    expect(trend.label).toBe('▼ 50%');
    expect(trend.className).toContain('red');
  });

  it('labels a zero trend as flat, in gray', () => {
    const trend = trendFor(100n, 100n);
    expect(trend.label).toBe('→ 0%');
    expect(trend.className).toContain('gray');
  });

  it('labels zero previous revenue with any current revenue as New', () => {
    const trend = trendFor(100n, 0n);
    expect(trend.label).toBe('New');
  });

  it('labels zero previous and zero current revenue as flat, not New', () => {
    const trend = trendFor(0n, 0n);
    expect(trend.label).toBe('→ 0%');
  });

  it('handles a negative trend down to zero current revenue', () => {
    const trend = trendFor(0n, 100n);
    expect(trend.label).toBe('▼ 100%');
    expect(trend.className).toContain('red');
  });
});
