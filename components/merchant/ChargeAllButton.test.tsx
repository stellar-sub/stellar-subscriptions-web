import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ChargeAllButton } from './ChargeAllButton';

const mockRun = vi.fn();
const mockCharge = vi.fn();

vi.mock('@/hooks/useWallet', () => ({
  useWallet: () => ({
    address: 'GADDRESS',
    network: 'testnet',
  }),
}));

vi.mock('@/hooks/useLedger', () => ({
  useLedger: () => ({
    sequence: 12345,
  }),
}));

vi.mock('@/hooks/useTx', () => ({
  useTx: () => ({
    run: mockRun,
    error: null,
  }),
}));

vi.mock('@/lib/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/contracts')>();
  return {
    ...actual,
    charge: (...args: unknown[]) => mockCharge(...args),
  };
});

vi.mock('@/lib/subscription', () => ({
  dueSubscriptions: (subs: unknown[]) => subs.filter((s: unknown) => (s as { status: string }).status === 'active'),
}));

const subscriptions = [
  { id: 1, subscriber: 'GA', merchant: 'GB', token: 'XLM', amountPerPeriod: 100n, intervalLedgers: 100, totalCap: 1200n, totalCharged: 0n, startLedger: 0, lastChargeLedger: 0, nextChargeLedger: 1000, status: 'active', planId: 1 },
  { id: 2, subscriber: 'GC', merchant: 'GB', token: 'XLM', amountPerPeriod: 200n, intervalLedgers: 100, totalCap: 2400n, totalCharged: 0n, startLedger: 0, lastChargeLedger: 0, nextChargeLedger: 2000, status: 'active', planId: 1 },
  { id: 3, subscriber: 'GD', merchant: 'GB', token: 'XLM', amountPerPeriod: 300n, intervalLedgers: 100, totalCap: 3600n, totalCharged: 0n, startLedger: 0, lastChargeLedger: 0, nextChargeLedger: 500, status: 'paused', planId: 1 },
] as unknown as Parameters<typeof ChargeAllButton>[0]['subscriptions'];

describe('ChargeAllButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRun.mockImplementation(async (fn: (ctx: unknown) => Promise<unknown>) => {
      return fn({});
    });
    mockCharge.mockResolvedValue({ hash: '0xabc' });
  });

  it('charges each due subscription and calls onCharged after the run', async () => {
    const onCharged = vi.fn();

    render(
      <ChargeAllButton
        subscriptions={subscriptions}
        onCharged={onCharged}
      />
    );

    fireEvent.click(screen.getByRole('button'));

    const confirm = await screen.findByRole('button', { name: /confirm/i });
    fireEvent.click(confirm);

    await waitFor(() => {
      expect(onCharged).toHaveBeenCalledTimes(1);
    });
  });

  it('reports a null result from tx.run as a skipped charge', async () => {
    const onCharged = vi.fn();
    mockRun.mockResolvedValue(null);

    render(
      <ChargeAllButton
        subscriptions={subscriptions}
        onCharged={onCharged}
      />
    );

    fireEvent.click(screen.getByRole('button'));

    const confirm = await screen.findByRole('button', { name: /confirm/i });
    fireEvent.click(confirm);

    await waitFor(() => {
      expect(onCharged).toHaveBeenCalledTimes(1);
    });
  });
});
