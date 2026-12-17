"use client";

import { useTx } from "@/hooks/useTx";
import { TxProgress } from "@/components/ui/TxProgress";
import { useWallet } from "@/hooks/useWallet";
import { useAsync } from "@/hooks/useAsync";
import { getSubscriptionAllowance, refreshAllowance } from "@/lib/contracts";
import { shortAddress } from "@/lib/format";
import { useToken } from "@/hooks/useToken";
import type { Subscription } from "@/types";

export function AllowanceBanner({ subs }: { subs: Subscription[] }) {
  const { address, network } = useWallet();
  const tx = useTx();
  const isRefreshing = tx.pending;

  // Group subscriptions by token and calculate total needed
  const tokenNeeds = subs.reduce(
    (acc, sub) => {
      if (!acc[sub.token]) acc[sub.token] = 0n;
      acc[sub.token] += sub.amountPerPeriod;
      return acc;
    },
    {} as Record<string, bigint>,
  );

  const allowances = useAsync(
    address && subs.length > 0
      ? async () => {
          const result: Record<string, bigint> = {};
          for (const token of Object.keys(tokenNeeds)) {
            result[token] = await getSubscriptionAllowance(network, token, address);
          }
          return result;
        }
      : null,
    [address, network, subs.length],
  );

  const insufficientTokens = Object.entries(tokenNeeds).filter(
    ([token, needed]) => (allowances.data?.[token] || 0n) < needed,
  );

  if (allowances.error) {
    return <div className="card space-y-2 p-4" role="alert">
      <p>Unable to check token allowances. Their current amounts are unknown.</p>
      <button type="button" onClick={allowances.reload} className="btn-secondary">Retry allowance check</button>
    </div>;
  }
  if (allowances.loading || allowances.data === undefined) return null;
  if (insufficientTokens.length === 0) return null;

  const handleRefresh = async () => {
    if (!address) return;
    for (const [token] of insufficientTokens) {
      const result = await tx.run((ctx) => refreshAllowance(ctx, token));
      if (result === null) return;
    }
    allowances.reload();
  };

  return (
    <div className="space-y-2 rounded border border-warn/30 bg-warn/10 p-4">
      <h3 className="font-medium text-warn">Token allowance expired or insufficient</h3>
      <p className="text-sm text-warn">
        Your allowance is too low for {insufficientTokens.map(([token], index) => (
          <span key={token}>{index > 0 ? ", " : ""}<TokenLabel token={token} /></span>
        ))}.{" "}
        Charges may fail until you refresh it.
      </p>
      <TxProgress phase={tx.phase} hash={tx.hash} error={tx.error} network={network} successText="Allowance refresh confirmed" />
      <button
        onClick={handleRefresh}
        disabled={isRefreshing}
        className="mt-2 rounded bg-warn px-3 py-2 text-sm font-medium text-warn-foreground hover:opacity-90 disabled:opacity-50"
      >
        {isRefreshing ? "Refreshing..." : "Refresh allowance"}
      </button>
    </div>
  );
}

function TokenLabel({ token }: { token: string }) {
  const { data } = useToken(token);
  return <span title={token}>{data?.symbol || shortAddress(token)}</span>;
}
