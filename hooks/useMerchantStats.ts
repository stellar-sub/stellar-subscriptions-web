"use client";

import { useMemo } from "react";
import { useWallet } from "@/hooks/useWallet";
import { useMerchantSubscriptions } from "@/hooks/useSubscriptions";
import { useAsync } from "@/hooks/useAsync";
import { useLedger } from "@/hooks/useLedger";
import { getChargeEvents } from "@/lib/contracts";
import { isDueByLedger } from "@/lib/subscription";
import { SubStatus } from "@/types";
import type { ChargeEvent, Subscription } from "@/types";

/** One token's revenue-this-month figures. */
export interface TokenRevenue {
  token: string;
  /** Total charged this calendar month, in that token's base units. */
  total: bigint;
  /** Charged in the last 7 days. */
  currentWeek: bigint;
  /** Charged in the 7 days before that. */
  previousWeek: bigint;
}

export interface MerchantStats {
  dueCount: number;
  activeCount: number;
  /** One entry per token that has seen any charge in the relevant windows. */
  revenueThisMonth: TokenRevenue[];
  loading: boolean;
  error: unknown;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function isInCurrentMonth(date: Date, now: Date): boolean {
  return (
    date.getUTCFullYear() === now.getUTCFullYear() && date.getUTCMonth() === now.getUTCMonth()
  );
}

/**
 * Due/active counts and per-token revenue for a merchant's dashboard.
 *
 * Due counting compares each subscription's `nextChargeLedger` against the
 * network's current ledger (via `useLedger`), not against the latest
 * `lastChargeLedger` seen across the merchant's subscriptions — a
 * subscription that has never been charged has `lastChargeLedger === 0`,
 * which previously made it impossible to count as due.
 */
export function useMerchantStats(merchant: string | null): MerchantStats {
  const { network } = useWallet();

  const {
    data: subscriptions,
    loading: subscriptionsLoading,
    error: subscriptionsError,
  } = useMerchantSubscriptions(merchant);

  const {
    data: chargeEventsResult,
    loading: chargeEventsLoading,
    error: chargeEventsError,
  } = useAsync(merchant ? () => getChargeEvents(network, merchant) : null, [network, merchant]);

  const { sequence: currentLedger } = useLedger(network);

  const { dueCount, activeCount, revenueThisMonth } = useMemo(() => {
    const subs: Subscription[] = subscriptions ?? [];
    const events: ChargeEvent[] = chargeEventsResult?.events ?? [];

    let due = 0;
    let active = 0;
    const tokenBySubscription = new Map<number, string>();

    for (const sub of subs) {
      tokenBySubscription.set(sub.id, sub.token);
      if (sub.status === SubStatus.Active) {
        active += 1;
        if (currentLedger !== null && isDueByLedger(sub, currentLedger)) {
          due += 1;
        }
      }
    }

    const now = new Date();
    const weekAgo = new Date(now.getTime() - WEEK_MS);
    const twoWeeksAgo = new Date(now.getTime() - 2 * WEEK_MS);

    const totals = new Map<string, bigint>();
    const currentWeekTotals = new Map<string, bigint>();
    const previousWeekTotals = new Map<string, bigint>();

    for (const event of events) {
      const token = tokenBySubscription.get(event.subscriptionId);
      if (!token) continue;

      if (isInCurrentMonth(event.closedAt, now)) {
        totals.set(token, (totals.get(token) ?? 0n) + event.amount);
      }
      if (event.closedAt >= weekAgo) {
        currentWeekTotals.set(token, (currentWeekTotals.get(token) ?? 0n) + event.amount);
      } else if (event.closedAt >= twoWeeksAgo) {
        previousWeekTotals.set(token, (previousWeekTotals.get(token) ?? 0n) + event.amount);
      }
    }

    const tokens = new Set([
      ...totals.keys(),
      ...currentWeekTotals.keys(),
      ...previousWeekTotals.keys(),
    ]);
    const revenue: TokenRevenue[] = Array.from(tokens).map((token) => ({
      token,
      total: totals.get(token) ?? 0n,
      currentWeek: currentWeekTotals.get(token) ?? 0n,
      previousWeek: previousWeekTotals.get(token) ?? 0n,
    }));

    return { dueCount: due, activeCount: active, revenueThisMonth: revenue };
  }, [subscriptions, chargeEventsResult, currentLedger]);

  return {
    dueCount,
    activeCount,
    revenueThisMonth,
    loading: subscriptionsLoading || chargeEventsLoading,
    error: subscriptionsError ?? chargeEventsError ?? null,
  };
}
