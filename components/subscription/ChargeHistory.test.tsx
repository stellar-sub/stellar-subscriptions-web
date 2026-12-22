import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ChargeHistory } from "./ChargeHistory";
import { useAsync } from "@/hooks/useAsync";
import { useWallet } from "@/hooks/useWallet";
import type { ChargeEvent } from "@/types";

vi.mock("@/hooks/useAsync", () => ({
  useAsync: vi.fn(),
}));
vi.mock("@/hooks/useWallet", () => ({
  useWallet: vi.fn(),
}));
vi.mock("@/hooks/useToken", () => ({
  useToken: () => ({
    data: { contractId: "USDC", symbol: "USDC", name: "USD Coin", decimals: 7 },
    error: null,
  }),
}));

const mockUseAsync = vi.mocked(useAsync);
const mockUseWallet = vi.mocked(useWallet);

function charge(overrides: Partial<ChargeEvent> = {}): ChargeEvent {
  return {
    subscriptionId: 1,
    merchant: "G_MERCHANT",
    amount: 100n,
    totalCharged: 100n,
    exhausted: false,
    ledger: 100,
    closedAt: new Date(),
    txHash: "sharedhash",
    ...overrides,
  };
}

describe("ChargeHistory", () => {
  beforeEach(() => {
    mockUseWallet.mockReturnValue({ network: "testnet" } as ReturnType<typeof useWallet>);
  });

  it("renders every charge even when two share the same transaction hash (batch_charge)", () => {
    mockUseAsync.mockReturnValue({
      data: [
        charge({ subscriptionId: 1, ledger: 100, txHash: "sharedhash" }),
        charge({ subscriptionId: 2, ledger: 100, txHash: "sharedhash" }),
      ],
      error: null,
      loading: false,
      reload: vi.fn(),
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useAsync>);

    render(<ChargeHistory subscriptionId={1} token="USDC" />);

    const links = screen.getAllByRole("link", { name: /view tx/i });
    expect(links).toHaveLength(2);
  });
});
