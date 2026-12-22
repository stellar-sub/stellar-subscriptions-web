"use client";

import { useMemo } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { revenueSeriesByToken } from "@/lib/charges";
import { formatToken, shortAddress } from "@/lib/format";
import type { ChargeEvent } from "@/types";

export interface RevenueChartTokenMetadata {
  symbol: string;
  decimals: number;
}

export interface RevenueChartInnerProps {
  events: readonly ChargeEvent[];
  /** Token contract id for each subscription id, since events omit the token. */
  tokenBySubscription?: ReadonlyMap<number, string>;
  /** Symbol and decimals per token contract id, used to format the totals. */
  tokens?: Readonly<Record<string, RevenueChartTokenMetadata>>;
  loading?: boolean;
  error?: unknown;
}

const NO_EVENTS: readonly ChargeEvent[] = [];

/**
 * Daily revenue per token, built from the merchant's `charged` events. One
 * series per token; amounts are never combined across tokens.
 */
export default function RevenueChartInner({
  events,
  tokenBySubscription,
  tokens = {},
  loading = false,
  error = null,
}: RevenueChartInnerProps) {
  const series = useMemo(
    () => revenueSeriesByToken(events, { tokenBySubscription }),
    [events, tokenBySubscription],
  );

  const max = useMemo(() => {
    let highest = 0n;
    for (const entry of series) {
      for (const point of entry.points) {
        if (point.amount > highest) highest = point.amount;
      }
    }
    return highest;
  }, [series]);

  return (
    <section aria-labelledby="revenue-chart-heading" className="rounded-lg border border-gray-200 bg-white p-4">
      <h2 id="revenue-chart-heading" className="text-lg font-semibold">
        Revenue
      </h2>

      {loading ? (
        <p className="mt-1 text-sm text-gray-600">Loading revenue…</p>
      ) : error ? (
        <p className="mt-1 text-sm text-red-600">Could not load revenue.</p>
      ) : series.length === 0 ? (
        <EmptyState
          title="No charges yet"
          description="Once you charge subscriptions, revenue data will appear here."
        />
      ) : (
        <div className="mt-4 space-y-6">
          {series.map((entry) => {
            const metadata = tokens[entry.token];
            const label = metadata ? metadata.symbol : shortAddress(entry.token, 4);
            return (
              <div key={entry.token}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="font-medium">{label}</span>
                  <span className="tabular-nums text-gray-600">
                    {metadata
                      ? formatToken(entry.total, metadata.symbol, metadata.decimals)
                      : `${entry.total.toString()} raw units`}
                  </span>
                </div>
                <ul className="mt-2 space-y-1">
                  {entry.points.map((point) => {
                    const width = max > 0n ? Number((point.amount * 100n) / max) : 0;
                    return (
                      <li key={point.day} className="flex items-center gap-3 text-xs">
                        <span className="w-20 shrink-0 tabular-nums text-gray-600">{point.day}</span>
                        <span className="h-3 flex-1 rounded bg-gray-100">
                          <span
                            className="block h-3 rounded bg-blue-600"
                            style={{ width: `${width}%` }}
                          />
                        </span>
                        <span className="w-32 shrink-0 text-right tabular-nums">
                          {metadata
                            ? formatToken(point.amount, metadata.symbol, metadata.decimals)
                            : `${point.amount.toString()} raw units`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
