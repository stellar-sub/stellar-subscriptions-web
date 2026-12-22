import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import MerchantSubscriptionsPage from './page';
import { useMerchantSubscriptions } from '@/hooks/useSubscriptions';
import { useAsync } from '@/hooks/useAsync';
import { SubStatus, type Subscription } from '@/types';

vi.mock('@/components/wallet/RequireWallet', () => ({
  RequireWallet: ({ children }: { children: (address: string) => React.ReactNode }) => (
    <>{children('GMERCHANT')}</>
  ),
}));

vi.mock('@/hooks/useWallet', () => ({
  useWallet: () => ({ network: 'testnet' }),
}));

vi.mock('@/hooks/useSubscriptions', () => ({
  useMerchantSubscriptions: vi.fn(),
}));

vi.mock('@/hooks/useAsync', () => ({
  useAsync: vi.fn(),
}));

vi.mock('@/components/merchant/ChargeAllButton', () => ({
  default: () => <div data-testid="charge-all-button" />,
}));

const mockUseMerchantSubscriptions = vi.mocked(useMerchantSubscriptions);
const mockUseAsync = vi.mocked(useAsync);

function sub(overrides: Partial<Subscription> = {}): Subscription {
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
    nextChargeLedger: 1_000,
    status: SubStatus.Active,
    planId: 0,
    ...overrides,
  };
}

describe('MerchantSubscriptionsPage', () => {
  beforeEach(() => {
    mockUseAsync.mockReturnValue({
      data: new Map(),
      error: null,
      loading: false,
      reload: vi.fn(),
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useAsync>);
  });

  it('shows a loading state while subscriptions load', () => {
    mockUseMerchantSubscriptions.mockReturnValue({
      data: undefined,
      loading: true,
      loadingMore: false,
      hasMore: false,
      error: null,
      reload: vi.fn(),
      loadMore: vi.fn(),
    } as unknown as ReturnType<typeof useMerchantSubscriptions>);

    render(<MerchantSubscriptionsPage />);
    expect(screen.getByText(/loading your subscribers/i)).toBeInTheDocument();
  });

  it('shows an error state when loading fails', () => {
    mockUseMerchantSubscriptions.mockReturnValue({
      data: undefined,
      loading: false,
      loadingMore: false,
      hasMore: false,
      error: new Error('network down'),
      reload: vi.fn(),
      loadMore: vi.fn(),
    } as unknown as ReturnType<typeof useMerchantSubscriptions>);

    render(<MerchantSubscriptionsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('network down');
  });

  it('shows an empty state when there are no subscribers', () => {
    mockUseMerchantSubscriptions.mockReturnValue({
      data: [],
      loading: false,
      loadingMore: false,
      hasMore: false,
      error: null,
      reload: vi.fn(),
      loadMore: vi.fn(),
    } as unknown as ReturnType<typeof useMerchantSubscriptions>);

    render(<MerchantSubscriptionsPage />);
    expect(screen.getByText(/no subscribers yet/i)).toBeInTheDocument();
  });

  it('renders the subscriber table and charge-all button once subscriptions load', () => {
    mockUseMerchantSubscriptions.mockReturnValue({
      data: [sub({ id: 1 }), sub({ id: 2, token: 'OTHER_TOKEN' })],
      loading: false,
      loadingMore: false,
      hasMore: false,
      error: null,
      reload: vi.fn(),
      loadMore: vi.fn(),
    } as unknown as ReturnType<typeof useMerchantSubscriptions>);

    render(<MerchantSubscriptionsPage />);
    expect(screen.getByTestId('charge-all-button')).toBeInTheDocument();
    expect(screen.getByText(/your subscribers/i)).toBeInTheDocument();
  });
});
