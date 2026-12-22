import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountFundingStatus } from "./AccountFundingStatus";
import { WalletContext, type WalletState } from "@/hooks/useWallet";

vi.mock("@/lib/stellar-account", () => ({
  isAccountFunded: vi.fn(),
  getFriendbotUrl: (address: string) => `https://friendbot.stellar.org?addr=${address}`,
}));

import { isAccountFunded } from "@/lib/stellar-account";

const ADDR_A = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const ADDR_B = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";

function makeWalletValue(overrides: Partial<WalletState> = {}): WalletState {
  return {
    address: ADDR_A,
    network: "testnet",
    walletNetwork: "testnet",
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
  } as WalletState;
}

function renderStatus(walletOverrides: Partial<WalletState> = {}) {
  return render(
    <WalletContext.Provider value={makeWalletValue(walletOverrides)}>
      <AccountFundingStatus />
    </WalletContext.Provider>,
  );
}

describe("AccountFundingStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ignores a stale funding response after the account address changes", async () => {
    let resolveFirst: (value: boolean) => void = () => {};
    const firstCheck = new Promise<boolean>((resolve) => {
      resolveFirst = resolve;
    });

    vi.mocked(isAccountFunded).mockImplementation((address) =>
      address === ADDR_A ? firstCheck : Promise.resolve(true),
    );

    const { rerender } = renderStatus({ address: ADDR_A });

    rerender(
      <WalletContext.Provider value={makeWalletValue({ address: ADDR_B })}>
        <AccountFundingStatus />
      </WalletContext.Provider>,
    );

    // The new account is funded, so no warning is shown.
    await waitFor(() => expect(isAccountFunded).toHaveBeenCalledWith(ADDR_B, "testnet"));

    // The stale response for the previous account arrives late and must be ignored.
    resolveFirst(false);

    await waitFor(() => expect(screen.queryByText("Account not funded")).not.toBeInTheDocument());
  });
});
