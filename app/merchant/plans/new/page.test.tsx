import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import NewPlanPage from './page';
import { WalletContext, type WalletState } from '@/hooks/useWallet';

vi.mock('@/components/plan/CreatePlanForm', () => ({
  CreatePlanForm: ({ onCreated }: { onCreated?: (planId: string) => void }) => (
    <button type="button" onClick={() => onCreated?.('42')}>
      Simulate create
    </button>
  ),
}));

function renderWithWallet(overrides: Partial<WalletState> = {}) {
  const value: WalletState = {
    address: null,
    network: 'testnet',
    walletNetwork: 'testnet',
    installed: true,
    connecting: false,
    error: null,
    accountSwitched: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
    setNetwork: vi.fn(),
    clearAccountSwitchWarning: vi.fn(),
    writeCtx: vi.fn(),
    ...overrides,
  };
  return render(
    <WalletContext.Provider value={value}>
      <NewPlanPage />
    </WalletContext.Provider>,
  );
}

describe('NewPlanPage', () => {
  it('shows a connect prompt (empty state) when no wallet is connected', () => {
    renderWithWallet({ address: null });
    expect(screen.getByText(/connect your wallet/i)).toBeInTheDocument();
  });

  it('shows a loading state while the wallet is connecting', () => {
    renderWithWallet({ address: null, connecting: true });
    expect(screen.getByRole('button', { name: /connecting/i })).toBeDisabled();
  });

  it('shows an error state when the wallet connection fails', () => {
    renderWithWallet({ address: null, error: 'User rejected the request' });
    expect(screen.getByRole('alert')).toHaveTextContent(/user rejected the request/i);
  });

  it('renders the create-plan form once connected (populated state)', () => {
    renderWithWallet({ address: 'GMERCHANT' });
    expect(screen.getByText(/create a plan/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /simulate create/i })).toBeInTheDocument();
  });

  it('shows the created-plan confirmation after the form reports success', () => {
    renderWithWallet({ address: 'GMERCHANT' });
    fireEvent.click(screen.getByRole('button', { name: /simulate create/i }));
    expect(screen.getByText(/plan created/i)).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open public plan page/i })).toHaveAttribute('href', '/plans/42');
  });
});
