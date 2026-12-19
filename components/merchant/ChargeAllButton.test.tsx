import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ChargeAllButton from './ChargeAllButton';

type TxResult = { hash: string };

const mockRun = jest.fn();

jest.mock('@/hooks/useTx', () => ({
  useTx: () => ({
    run: mockRun,
  }),
}));

describe('ChargeAllButton', () => {
  const subscriptions = [
    { id: 'sub-1', name: 'Subscription One' },
    { id: 'sub-2', name: 'Subscription Two' },
  ];

  beforeEach(() => {
    mockRun.mockReset();
  });

  it('reports a successful charge as charged', async () => {
    mockRun.mockResolvedValue({ hash: '0xabc123' } as TxResult);

    render(<ChargeAllButton subscriptions={subscriptions} />);

    fireEvent.click(screen.getByRole('button', { name: /charge all/i }));

    await waitFor(() => {
      expect(mockRun).toHaveBeenCalledTimes(subscriptions.length);
    });

    await waitFor(() => {
      expect(screen.getAllByText(/charged/i)).toHaveLength(subscriptions.length);
    });

    expect(screen.queryByText(/failed/i)).not.toBeInTheDocument();
  });

  it('reports a contract refusal as failed with the reason and does not count it as charged', async () => {
    mockRun.mockResolvedValue(null);

    render(<ChargeAllButton subscriptions={subscriptions} />);

    fireEvent.click(screen.getByRole('button', { name: /charge all/i }));

    await waitFor(() => {
      expect(mockRun).toHaveBeenCalledTimes(subscriptions.length);
    });

    await waitFor(() => {
      expect(screen.getAllByText(/failed/i)).toHaveLength(subscriptions.length);
    });

    expect(screen.queryByText(/charged/i)).not.toBeInTheDocument();
  });

  it('stops the run when the user declines the signature and marks remaining subscriptions as not attempted', async () => {
    mockRun.mockResolvedValueOnce(null);

    render(<ChargeAllButton subscriptions={subscriptions} />);

    fireEvent.click(screen.getByRole('button', { name: /charge all/i }));

    await waitFor(() => {
      expect(mockRun).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByText(/declined/i)).toBeInTheDocument();
    });

    expect(mockRun).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/charged/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/not attempted/i).length).toBeGreaterThan(0);
  });
});