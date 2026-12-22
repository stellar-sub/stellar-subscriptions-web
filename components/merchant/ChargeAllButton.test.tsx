import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ChargeAllButton } from './ChargeAllButton';
import { SubStatus, type Subscription } from '@/types';

const mockRun = vi.fn();
const mockCharge = vi.fn();
const mockIsChargeable = vi.fn();

vi.mock('@/hooks/useWallet', () => ({
  useWallet: () => ({ network: 'testnet' }),
}));

vi.mock('@/hooks/useLedger', () => ({
  useLedger: () => ({ sequence: 2_000, stale: false }),
}));

vi.mock('@/hooks/useTx', () => ({
  useTx: () => ({ run: mockRun, error: null }),
}));

vi.mock('@/lib/contracts', () => ({
  charge: (...args: unknown[]) => mockCharge(...args),
  isChargeable: (...args: unknown[]) => mockIsChargeable(...args),
}));

function sub(overrides: Partial<Subscription>): Subscription {
  return {
    id: 1,
    subscriber: 'GSUB',
    merchant: 'GMERCHANT',
    token: 'CTOKEN',
    amountPerPeriod: 100n,
    intervalLedgers: 100,
    totalCap: 1_000n,
    totalCharged: 0n,
    startLedger: 0,
    lastChargeLedger: 0,
    nextChargeLedger: 1_000, // due relative to the mocked sequence of 2000
    status: SubStatus.Active,
    planId: 0,
    ...overrides,
  };
}

const dueButNotContractChargeable = sub({ id: 1, nextChargeLedger: 1_000 });
const dueAndContractChargeable = sub({ id: 2, nextChargeLedger: 1_500 });
const notYetDue = sub({ id: 3, nextChargeLedger: 5_000 });

describe('ChargeAllButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRun.mockImplementation(async (fn: (ctx: unknown) => Promise<unknown>) => fn({}));
    mockCharge.mockResolvedValue({ hash: '0xabc' });
    // Confirms only id 2 — id 1 is due by ledger but the contract refuses it
    // (e.g. already exhausted), id 3 isn't due by ledger at all.
    mockIsChargeable.mockImplementation(async (_network: string, id: number) => id === 2);
  });

  it('only counts rows the contract confirms as chargeable, not every row due by ledger', async () => {
    render(
      <ChargeAllButton
        subscriptions={[dueButNotContractChargeable, dueAndContractChargeable, notYetDue]}
        onCharged={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button')).toHaveTextContent('Charge all due (1)');
    });
    expect(mockIsChargeable).toHaveBeenCalledWith('testnet', 1);
    expect(mockIsChargeable).not.toHaveBeenCalledWith('testnet', 3);
  });

  it('shows only the contract-confirmed rows in the confirmation dialog', async () => {
    render(<ChargeAllButton subscriptions={[dueButNotContractChargeable, dueAndContractChargeable]} />);

    await waitFor(() => {
      expect(screen.getByRole('button')).toHaveTextContent('Charge all due (1)');
    });
    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByText(/charge 1 subscription\?/i)).toBeInTheDocument();
  });

  it('charges only the confirmed rows and calls onCharged after the run', async () => {
    const onCharged = vi.fn();
    render(
      <ChargeAllButton subscriptions={[dueButNotContractChargeable, dueAndContractChargeable]} onCharged={onCharged} />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button')).toHaveTextContent('Charge all due (1)');
    });
    fireEvent.click(screen.getByRole('button'));
    const confirm = await screen.findByRole('button', { name: /confirm/i });
    fireEvent.click(confirm);

    await waitFor(() => {
      expect(mockCharge).toHaveBeenCalledTimes(1);
    });
    expect(mockCharge).toHaveBeenCalledWith(expect.anything(), 2);
    expect(mockCharge).not.toHaveBeenCalledWith(expect.anything(), 1);

    await waitFor(() => {
      expect(onCharged).toHaveBeenCalledTimes(1);
    });
  });

  it('shows "No due subscriptions" when nothing is due or contract-confirmed', async () => {
    mockIsChargeable.mockResolvedValue(false);
    render(<ChargeAllButton subscriptions={[notYetDue]} />);

    expect(screen.getByRole('button')).toHaveTextContent('No due subscriptions');
    expect(mockIsChargeable).not.toHaveBeenCalled();
  });
});
