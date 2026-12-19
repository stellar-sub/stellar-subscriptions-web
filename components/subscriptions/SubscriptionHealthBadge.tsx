'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSubscriptions } from '@/hooks/useSubscriptions';
import { useWallet } from '@/hooks/useWallet';
import { getTokenBalances, getTokenAllowances } from '@/lib/tokens';

export interface SubscriptionHealthBadgeProps {
  subscriptionId: string;
  tokenId: string;
  amount: string | bigint;
  spender?: string;
}

type HealthStatus = 'healthy' | 'low' | 'exhausted' | 'unknown';

function toBigInt(value: string | bigint | number | undefined | null): bigint {
  if (value === undefined || value === null) return 0n;
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.trunc(value));
  const trimmed = value.trim();
  if (trimmed === '') return 0n;
  try {
    return BigInt(trimmed);
  } catch {
    return 0n;
  }
}

export function SubscriptionHealthBadge({
  subscriptionId,
  tokenId,
  amount,
  spender,
}: SubscriptionHealthBadgeProps) {
  const { address } = useWallet();
  const { subscriptions } = useSubscriptions();
  const [balance, setBalance] = useState<bigint | null>(null);
  const [allowance, setAllowance] = useState<bigint | null>(null);
  const [loading, setLoading] = useState(false);

  const subscription = useMemo(
    () => subscriptions?.find((sub) => sub.id === subscriptionId),
    [subscriptions, subscriptionId],
  );

  const requiredAmount = useMemo(() => {
    const subAmount = subscription?.amount ?? amount;
    return toBigInt(subAmount);
  }, [subscription, amount]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!address || !tokenId) {
        setBalance(null);
        setAllowance(null);
        return;
      }

      setLoading(true);
      try {
        const [balances, allowances] = await Promise.all([
          getTokenBalances(address),
          getTokenAllowances(address, spender),
        ]);

        if (cancelled) return;

        const matchedBalance = balances.find(
          (entry) => String(entry.tokenId) === String(tokenId),
        );
        const matchedAllowance = allowances.find(
          (entry) => String(entry.tokenId) === String(tokenId),
        );

        setBalance(matchedBalance ? toBigInt(matchedBalance.balance) : 0n);
        setAllowance(matchedAllowance ? toBigInt(matchedAllowance.allowance) : 0n);
      } catch {
        if (!cancelled) {
          setBalance(null);
          setAllowance(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [address, tokenId, spender]);

  const status: HealthStatus = useMemo(() => {
    if (loading || balance === null || allowance === null) return 'unknown';
    if (requiredAmount <= 0n) return 'healthy';
    if (balance < requiredAmount || allowance < requiredAmount) {
      return balance === 0n || allowance === 0n ? 'exhausted' : 'low';
    }
    return 'healthy';
  }, [loading, balance, allowance, requiredAmount]);

  const label = useMemo(() => {
    switch (status) {
      case 'healthy':
        return 'Healthy';
      case 'low':
        return 'Low funds';
      case 'exhausted':
        return 'Exhausted';
      default:
        return 'Checking…';
    }
  }, [status]);

  const colorClass = useMemo(() => {
    switch (status) {
      case 'healthy':
        return 'bg-green-100 text-green-800';
      case 'low':
        return 'bg-yellow-100 text-yellow-800';
      case 'exhausted':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  }, [status]);

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${colorClass}`}
      title={
        balance !== null && allowance !== null
          ? `Balance: ${balance.toString()} / Allowance: ${allowance.toString()} / Required: ${requiredAmount.toString()}`
          : undefined
      }
    >
      {label}
    </span>
  );
}

export default SubscriptionHealthBadge;
