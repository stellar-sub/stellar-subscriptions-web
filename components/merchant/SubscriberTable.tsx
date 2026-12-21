'use client';

import { useCallback, useContext, useMemo } from 'react';
import { WalletContext } from '@/hooks/useWallet';
import { useSubscriptionNotes } from '@/hooks/useSubscriptionNotes';
import { useToken } from '@/hooks/useToken';
import { buildCsv } from '@/lib/csv';
import { AddressLink } from '@/components/ui/AddressLink';
import { formatAmount } from '@/lib/format';
import type { Network, Subscription } from '@/types';

export interface SubscriberTableProps {
  subscribers: Subscription[];
  fileName?: string;
  network?: Network;
}

function buildSubscribersCsv(rows: Array<{ address: string; tokenAddress: string; rawAmount: string; formattedDisplay: string; status: string }>): string {
  const header = ['Subscriber Address', 'Token Address', 'Raw Amount', 'Formatted Amount', 'Status'];
  const data = rows.map((r) => [r.address, r.tokenAddress, r.rawAmount, r.formattedDisplay, r.status]);
  return buildCsv([header, ...data]);
}

function TokenCell({ tokenAddress, amount }: { tokenAddress: string; amount: bigint }) {
  const { data } = useToken(tokenAddress);
  const decimals = data?.decimals ?? 7;
  const symbol = data?.symbol ?? `${tokenAddress.slice(0, 4)}…${tokenAddress.slice(-4)}`;
  return <>{formatAmount(amount, decimals)} {symbol}</>;
}

export function SubscriberTable({ subscribers, fileName = 'subscribers.csv', network }: SubscriberTableProps) {
  const wallet = useContext(WalletContext);
  const notesNetwork = network ?? wallet?.network ?? 'testnet';
  const { getNote, setNote } = useSubscriptionNotes(notesNetwork);

  const handleDownloadCsv = useCallback(() => {
    const rows = subscribers.map((s) => ({
      address: s.subscriber,
      tokenAddress: s.token,
      rawAmount: s.amountPerPeriod.toString(),
      formattedDisplay: s.amountPerPeriod.toString(),
      status: String(s.status),
    }));
    const csv = buildSubscribersCsv(rows);
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = fileName; link.style.display = 'none';
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [subscribers, fileName]);

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button type="button" onClick={handleDownloadCsv} disabled={subscribers.length === 0} className="btn-secondary text-sm">
          Download CSV
        </button>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted">
            <th scope="col" className="pb-2 pr-4">Subscriber</th>
            <th scope="col" className="pb-2 pr-4">Amount</th>
            <th scope="col" className="pb-2 pr-4">Status</th>
            <th scope="col" className="pb-2">Note</th>
          </tr>
        </thead>
        <tbody>
          {subscribers.length === 0 ? (
            <tr><td colSpan={4} className="py-6 text-center text-muted">No subscribers yet.</td></tr>
          ) : (
            subscribers.map((sub) => {
              const noteKey = `${sub.subscriber}-${sub.token}-${sub.id}`;
              return (
                <tr key={noteKey} className="border-t border-line">
                  <td className="py-2 pr-4 text-fg"><AddressLink address={sub.subscriber} /></td>
                  <td className="py-2 pr-4 text-fg">
                    <TokenCell tokenAddress={sub.token} amount={sub.amountPerPeriod} />
                  </td>
                  <td className="py-2 pr-4 text-fg">{String(sub.status)}</td>
                  <td className="py-2">
                    <input
                      key={`${notesNetwork}:${noteKey}`}
                      type="text"
                      defaultValue={getNote(noteKey)}
                      onBlur={(e) => setNote(noteKey, e.target.value)}
                      placeholder="Add a note"
                      aria-label={`Note for subscriber ${sub.subscriber}`}
                      className="w-full min-w-40 rounded border border-line bg-surface px-2 py-1 text-sm"
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export default SubscriberTable;
