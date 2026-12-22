import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useXlmBalance } from './useXlmBalance';
import * as stellar from '@/lib/stellar';

vi.mock('@/lib/stellar', () => ({
  getTokenBalance: vi.fn(),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useXlmBalance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the XLM balance for a given address', async () => {
    vi.mocked(stellar.getTokenBalance).mockResolvedValue(1234567n);

    const { result } = renderHook(() => useXlmBalance('GABC123'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe(1234567n);
    expect(stellar.getTokenBalance).toHaveBeenCalledWith('GABC123', 'native');
  });

  it('does not fetch when no address is provided', () => {
    const { result } = renderHook(() => useXlmBalance(undefined), {
      wrapper: createWrapper(),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(stellar.getTokenBalance).not.toHaveBeenCalled();
  });
});
