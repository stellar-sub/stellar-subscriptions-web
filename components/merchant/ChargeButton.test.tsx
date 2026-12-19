import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChargeButton } from './ChargeButton';
import { SubStatus } from '@/lib/types';

const mockRun = vi.fn();
const mockUseTx = vi.fn();
const mockUseLedger = vi.fn();
const mockUseWallet = vi.fn();
const mockCharge = vi.fn();

vi.mock('@/hooks/useTx', () => ({
  useTx: (...args: unknown[]) => mockUseTx(...args),
}));

vi.mock('@/hooks/useLedger', () => ({
  useLedger: (...args: unknown[]) => mockUseLedger(...args),
}));

vi.mock('@/hooks/useWallet', () => ({
  useWallet: (...args: unknown[]) => mockUseWallet(...args),
}));

vi.mock('@/lib/contracts', () => ({
  charge: (...args: unknown[]) => mockCharge(...args),
}));

const baseSubscription = {
  id: 'sub-1',
  status: SubStatus.Active,
  nextChargeAt: Math.floor(Date.now() / 1000) - 60,
  amount: '10000000',
  merchant: 'merchant-1',
  subscriber: 'subscriber-1',
};

function setup(overrides: {
  subscription?: Partial<typeof baseSubscription>;
  phase?: string;
  ledger?: { capReached?: boolean; loading?: boolean };
  wallet?: { address?: string | null };
  run?: ReturnType<typeof vi.fn>;
} = {}) {
  const subscription = { ...baseSubscription, ...overrides.subscription };
  const run = overrides.run ?? mockRun;
  const onCharged = vi.fn();

  mockUseTx.mockReturnValue({
    phase: overrides.phase ?? 'idle',
    run,
  });
  mockUseLedger.mockReturnValue({
    capReached: overrides.ledger?.capReached ?? false,
    loading: overrides.ledger?.loading ?? false,
  });
  mockUseWallet.mockReturnValue({
    address: overrides.wallet?.address ?? '0xabc',
  });

  const utils = render(
    <ChargeButton subscription={subscription as never} onCharged={onCharged} />,
  );

  return { ...utils, onCharged, run, subscription };
}

describe('ChargeButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRun.mockResolvedValue({ ok: true });
    mockCharge.mockResolvedValue({ ok: true });
  });

  it('is disabled when status is not SubStatus.Active', () => {
    setup({ subscription: { status: SubStatus.Paused } });
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('is disabled when the cap is reached', () => {
    setup({ ledger: { capReached: true } });
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('is disabled when not due yet', () => {
    setup({
      subscription: { nextChargeAt: Math.floor(Date.now() / 1000) + 3600 },
    });
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('is enabled and calls charge(ctx, id) when due', async () => {
    const { onCharged } = setup();
    const button = screen.getByRole('button');
    expect(button).toBeEnabled();

    fireEvent.click(button);

    await waitFor(() => {
      expect(mockCharge).toHaveBeenCalledWith(expect.anything(), 'sub-1');
    });
    expect(mockRun).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onCharged).toHaveBeenCalled());
  });

  it('shows pending state while phase is in progress', () => {
    setup({ phase: 'pending' });
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent(/pending|charging/i);
  });

  it('calls onCharged on success', async () => {
    const { onCharged } = setup();
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(onCharged).toHaveBeenCalledTimes(1));
  });

  it('does not call onCharged and shows the error when run resolves to null', async () => {
    const run = vi.fn().mockResolvedValue(null);
    const { onCharged } = setup({ run });

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => {
      expect(run).toHaveBeenCalledTimes(1);
    });
    expect(onCharged).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });
});