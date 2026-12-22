import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMerchantStats } from "./useMerchantStats";
import { useMerchantSubscriptions } from "./useSubscriptions";
import { useAsync } from "./useAsync";
import { useWallet } from "./useWallet";
import { useLedger } from "./useLedger";
import { SubStatus, type ChargeEvent, type Subscription } from "@/types";

vi.mock("./useSubscriptions", () => ({ useMerchantSubscriptions: vi.fn() }));
vi.mock("./useAsync", () => ({ useAsync: vi.fn() }));
vi.mock("./useWallet", () => ({ useWallet: vi.fn() }));
vi.mock("./useLedger", () => ({ useLedger: vi.fn() }));

const mockUseMerchantSubscriptions = vi.mocked(useMerchantSubscriptions);
const mockUseAsync = vi.mocked(useAsync);
const mockUseWallet = vi.mocked(useWallet);
const mockUseLedger = vi.mocked(useLedger);

function sub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 1,
    subscriber: "GSUB",
    merchant: "GMERCHANT",
    token: "TOKEN_A",
    amountPerPeriod: 100n,
    intervalLedgers: 100,
    totalCap: 1_000n,
    totalCharged: 0n,
    startLedger: 0,
    lastChargeLedger: 0,
    nextChargeLedger: 500,
    status: SubStatus.Active,
    planId: 0,
    ...overrides,
  };
}

function event(overrides: Partial<ChargeEvent> = {}): ChargeEvent {
  return {
    subscriptionId: 1,
    merchant: "GMERCHANT",
    amount: 10n,
    totalCharged: 10n,
    exhausted: false,
    ledger: 100,
    closedAt: new Date(),
    txHash: "hash",
    ...overrides,
  };
}

function mockSubs(data: Subscription[] | undefined, extra: Partial<ReturnType<typeof useMerchantSubscriptions>> = {}) {
  mockUseMerchantSubscriptions.mockReturnValue({
    data,
    error: null,
    loading: false,
    reload: vi.fn(),
    refetch: vi.fn(),
    hasMore: false,
    loadingMore: false,
    loadMore: vi.fn(),
    ...extra,
  } as unknown as ReturnType<typeof useMerchantSubscriptions>);
}

function mockEvents(events: ChargeEvent[], extra: Partial<ReturnType<typeof useAsync>> = {}) {
  mockUseAsync.mockReturnValue({
    data: { events, hasMore: false },
    error: null,
    loading: false,
    reload: vi.fn(),
    refetch: vi.fn(),
    ...extra,
  } as unknown as ReturnType<typeof useAsync>);
}

describe("useMerchantStats", () => {
  beforeEach(() => {
    mockUseWallet.mockReturnValue({ network: "testnet" } as ReturnType<typeof useWallet>);
    mockUseLedger.mockReturnValue({ sequence: 1_000, stale: false } as unknown as ReturnType<typeof useLedger>);
  });

  it("counts a never-charged subscription as due once its next-charge ledger has passed", () => {
    mockSubs([sub({ lastChargeLedger: 0, nextChargeLedger: 500 })]);
    mockEvents([]);

    const { result } = renderHook(() => useMerchantStats("GMERCHANT"));
    expect(result.current.dueCount).toBe(1);
  });

  it("does not count a subscription as due before its next-charge ledger", () => {
    mockSubs([sub({ nextChargeLedger: 5_000 })]);
    mockEvents([]);

    const { result } = renderHook(() => useMerchantStats("GMERCHANT"));
    expect(result.current.dueCount).toBe(0);
  });

  it("does not count a paused subscription as due or active", () => {
    mockSubs([sub({ status: SubStatus.Paused, nextChargeLedger: 500 })]);
    mockEvents([]);

    const { result } = renderHook(() => useMerchantStats("GMERCHANT"));
    expect(result.current.dueCount).toBe(0);
    expect(result.current.activeCount).toBe(0);
  });

  it("keys revenue by token and never sums across tokens", () => {
    mockSubs([sub({ id: 1, token: "TOKEN_A" }), sub({ id: 2, token: "TOKEN_B" })]);
    mockEvents([event({ subscriptionId: 1, amount: 10n }), event({ subscriptionId: 2, amount: 20n })]);

    const { result } = renderHook(() => useMerchantStats("GMERCHANT"));
    const byToken = new Map(result.current.revenueThisMonth.map((r) => [r.token, r.total]));
    expect(byToken.get("TOKEN_A")).toBe(10n);
    expect(byToken.get("TOKEN_B")).toBe(20n);
  });

  it("excludes charges from a previous calendar month from the total", () => {
    const lastMonth = new Date();
    lastMonth.setUTCMonth(lastMonth.getUTCMonth() - 1);
    mockSubs([sub({ id: 1 })]);
    mockEvents([event({ subscriptionId: 1, amount: 50n, closedAt: lastMonth })]);

    const { result } = renderHook(() => useMerchantStats("GMERCHANT"));
    const tokenA = result.current.revenueThisMonth.find((r) => r.token === "TOKEN_A");
    expect(tokenA?.total ?? 0n).toBe(0n);
  });

  it("returns zero counts and empty revenue for a merchant with no subscriptions", () => {
    mockSubs([]);
    mockEvents([]);

    const { result } = renderHook(() => useMerchantStats("GMERCHANT"));
    expect(result.current.dueCount).toBe(0);
    expect(result.current.activeCount).toBe(0);
    expect(result.current.revenueThisMonth).toEqual([]);
  });

  it("exposes loading and error from the underlying hooks", () => {
    mockSubs(undefined, { loading: true });
    mockEvents([], { error: new Error("boom") });

    const { result } = renderHook(() => useMerchantStats("GMERCHANT"));
    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeInstanceOf(Error);
  });
});
