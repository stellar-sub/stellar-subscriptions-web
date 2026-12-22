import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import DeactivatePlanButton from './DeactivatePlanButton';
import * as usePlans from '@/hooks/usePlans';

vi.mock('@/hooks/useTx', () => ({
  useTx: vi.fn(),
}));

vi.mock('@/lib/contracts', () => ({
  deactivatePlan: vi.fn(),
}));

vi.mock('@/hooks/usePlans', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/usePlans')>(
    '@/hooks/usePlans'
  );
  return {
    ...actual,
    invalidatePlans: vi.fn(),
  };
});

import { useTx } from '@/hooks/useTx';
import { deactivatePlan } from '@/lib/contracts';

const mockedUseTx = vi.mocked(useTx);
const mockedDeactivatePlan = vi.mocked(deactivatePlan);
const mockedInvalidatePlans = vi.mocked(usePlans.invalidatePlans);

const makeTx = (run: ReturnType<typeof vi.fn>) =>
  ({
    run,
    phase: 'idle',
    hash: null,
    error: null,
    pending: false,
    reset: vi.fn(),
  }) as unknown as ReturnType<typeof useTx>;

describe('DeactivatePlanButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls invalidatePlans and closes the dialog after a successful deactivation', async () => {
    const run = vi.fn().mockResolvedValue({ hash: '0xabc' });
    mockedUseTx.mockReturnValue(makeTx(run));

    render(<DeactivatePlanButton planId="plan-1" />);

    fireEvent.click(screen.getByRole('button', { name: /deactivate/i }));

    const confirmButton = await screen.findByRole('button', {
      name: /^deactivate plan$/i,
    });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(run).toHaveBeenCalled();
    });

    expect(mockedDeactivatePlan).toHaveBeenCalledWith(
      expect.anything(),
      'plan-1'
    );

    await waitFor(() => {
      expect(mockedInvalidatePlans).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /^deactivate plan$/i })
      ).not.toBeInTheDocument();
    });
  });

  it('does not call invalidatePlans and keeps the dialog open when run returns null', async () => {
    const run = vi.fn().mockResolvedValue(null);
    mockedUseTx.mockReturnValue(makeTx(run));

    render(<DeactivatePlanButton planId="plan-1" />);

    fireEvent.click(screen.getByRole('button', { name: /deactivate/i }));

    const confirmButton = await screen.findByRole('button', {
      name: /^deactivate plan$/i,
    });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(run).toHaveBeenCalled();
    });

    expect(mockedInvalidatePlans).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: /^deactivate plan$/i })
    ).toBeInTheDocument();
  });
});