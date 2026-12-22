import { SubStatus, type Subscription } from "@/types";

export type HealthScore = "good" | "at-risk" | "critical";

/** Alias kept for compatibility with components that import HealthLevel. */
export type HealthLevel = HealthScore;

/** A token balance keyed by token contract id, in base units. */
export interface Balance {
  token: string;
  amount: bigint;
}

/** A token allowance keyed by token contract id, in base units. */
export interface Allowance {
  token: string;
  amount: bigint;
}

function isLive(sub: Subscription): boolean {
  return sub.status === SubStatus.Active;
}

function getBalanceFor(
  balances: Balance[],
  token: string
): bigint | undefined {
  const match = balances.find(
    (b) => b.token.toLowerCase() === token.toLowerCase()
  );
  return match ? match.amount : undefined;
}

function getAllowanceFor(
  allowances: Allowance[],
  token: string
): bigint | undefined {
  const match = allowances.find(
    (a) => a.token.toLowerCase() === token.toLowerCase()
  );
  return match ? match.amount : undefined;
}

export function scoreHealth(
  subs: Subscription[],
  balances: Balance[],
  allowances: Allowance[]
): HealthScore {
  const liveSubs = subs.filter(isLive);

  if (liveSubs.length === 0) {
    return "good";
  }

  let atRisk = false;

  for (const sub of liveSubs) {
    const balance = getBalanceFor(balances, sub.token);
    const allowance = getAllowanceFor(allowances, sub.token);

    // Critical: zero allowance for this subscription's token.
    if (allowance !== undefined && allowance <= 0n) {
      return "critical";
    }

    // Critical: insufficient balance for the next charge.
    if (balance !== undefined && balance < sub.amountPerPeriod) {
      return "critical";
    }

    // At-risk: balance covers fewer than 3 charges.
    if (balance !== undefined && sub.amountPerPeriod > 0n) {
      const chargesCovered = balance / sub.amountPerPeriod;
      if (chargesCovered < 3n) {
        atRisk = true;
      }
    }
  }

  return atRisk ? "at-risk" : "good";
}
