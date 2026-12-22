import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useMerchantStats } from "./useMerchantStats";
import { useMerchantSubscriptions } from "./useSubscriptions";
import { useAsync } from "./useAsync";
import { useWallet } from "./useWallet";
import { useLedger } from "./useLedger";
import { SubStatus } from "@/types";
import type { Subscription, ChargeEvent } from "@/types";

vi.mock("./useSubscriptions", () => ({
  useMerchantSubscriptions: vi.fn(),
}));
vi.mock("./useAsync", () => ({
  useAsync: vi.fn(),
}));
vi.mock("./useWallet", () => ({
  useWallet: vi.fn(),
}));
vi.mock("./useLedger", () => ({
  useLedger: vi.fn(),
}));

const mockUseMerchantSubscriptions = vi.mocked(useMerchantSubscriptions);
const mockUseAsync = vi.mocked(useAsync);
const mockUseWallet = vi.mocked(useWallet);
const mockUseLedger = vi.mocked(useLedger);

function sub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 1,
    subscriber: "G_SUBSCRIBER",
    merchant: "G_MERCHANT",
    token: "USDC",
    amountPerPeriod: 100n,
    intervalLedgers: 100,
    totalCap: 1_000n,
    totalCharged: 0n,
    startLedger: 0,
    lastChargeLedger: 0,
    nextChargeLedger: 0,
    status: SubStatus.Active,
    planId: 0,
    ...overrides,
  };
}

function chargeEvent(overrides: Partial<ChargeEvent> = {}): ChargeEvent {
  return {
    subscriptionId: 1,
    merchant: "G_MERCHANT",
    amount: 100n,
    totalCharged: 100n,
    exhausted: false,
    ledger: 100,
    closedAt: new Date(),
    txHash: "tx1",
    ...overrides,
  };
}

describe("useMerchantStats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseWallet.mockReturnValue({ network: "testnet" } as ReturnType<typeof useWallet>);
    mockUseLedger.mockReturnValue({
      sequence: 1_000,
      observedAt: Date.now(),
      degraded: false,
      consecutiveFailures: 0,
      stale: false,
    });
  });

  function setup(subscriptions: Subscription[], events: ChargeEvent[] = []) {
    mockUseMerchantSubscriptions.mockReturnValue({
      data: subscriptions,
      loading: false,
      error: null,
    } as unknown as ReturnType<typeof useMerchantSubscriptions>);
    mockUseAsync.mockReturnValue({
      data: { events, fromLedger: 0, latestLedger: 1_000, truncated: false },
      loading: false,
      error: null,
    } as unknown as ReturnType<typeof useAsync>);
  }

  it("counts a never-charged subscription as due once its next-charge ledger has passed", () => {
    setup([sub({ lastChargeLedger: 0, nextChargeLedger: 500 })]);
    const { result } = renderHook(() => useMerchantStats("G_MERCHANT"));
    expect(result.current.dueCount).toBe(1);
    expect(result.current.activeCount).toBe(1);
  });

  it("does not count a subscription as due before its next-charge ledger", () => {
    setup([sub({ nextChargeLedger: 5_000 })]);
    const { result } = renderHook(() => useMerchantStats("G_MERCHANT"));
    expect(result.current.dueCount).toBe(0);
  });

  it("does not count a paused subscription as due or active", () => {
    setup([sub({ status: SubStatus.Paused, nextChargeLedger: 500 })]);
    const { result } = renderHook(() => useMerchantStats("G_MERCHANT"));
    expect(result.current.dueCount).toBe(0);
    expect(result.current.activeCount).toBe(0);
  });

  it("aggregates revenue per token for the current month, joined via subscriptionId", () => {
    const now = new Date();
    setup(
      [sub({ id: 1, token: "USDC" }), sub({ id: 2, token: "XLM" })],
      [
        chargeEvent({ subscriptionId: 1, amount: 100n, closedAt: now }),
        chargeEvent({ subscriptionId: 1, amount: 50n, closedAt: now }),
        chargeEvent({ subscriptionId: 2, amount: 200n, closedAt: now }),
      ],
    );
    const { result } = renderHook(() => useMerchantStats("G_MERCHANT"));
    const byToken = Object.fromEntries(
      result.current.revenueThisMonth.map((r) => [r.token, r.total]),
    );
    expect(byToken.USDC).toBe(150n);
    expect(byToken.XLM).toBe(200n);
  });

  it("excludes charges from a previous calendar month from the total", () => {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    setup(
      [sub({ id: 1, token: "USDC" })],
      [chargeEvent({ subscriptionId: 1, amount: 999n, closedAt: lastMonth })],
    );
    const { result } = renderHook(() => useMerchantStats("G_MERCHANT"));
    expect(result.current.revenueThisMonth).toEqual([]);
  });

  it("splits revenue into current-week and previous-week buckets", () => {
    const now = new Date();
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    setup(
      [sub({ id: 1, token: "USDC" })],
      [
        chargeEvent({ subscriptionId: 1, amount: 10n, closedAt: threeDaysAgo }),
        chargeEvent({ subscriptionId: 1, amount: 20n, closedAt: tenDaysAgo }),
      ],
    );
    const { result } = renderHook(() => useMerchantStats("G_MERCHANT"));
    const usdc = result.current.revenueThisMonth.find((r) => r.token === "USDC")!;
    expect(usdc.currentWeek).toBe(10n);
    expect(usdc.previousWeek).toBe(20n);
  });

  it("returns zero counts and empty revenue for a merchant with no subscriptions", () => {
    setup([]);
    const { result } = renderHook(() => useMerchantStats("G_MERCHANT"));
    expect(result.current.dueCount).toBe(0);
    expect(result.current.activeCount).toBe(0);
    expect(result.current.revenueThisMonth).toEqual([]);
  });

  it("exposes loading and error from the underlying hooks", () => {
    mockUseMerchantSubscriptions.mockReturnValue({
      data: undefined,
      loading: true,
      error: null,
    } as unknown as ReturnType<typeof useMerchantSubscriptions>);
    mockUseAsync.mockReturnValue({
      data: undefined,
      loading: false,
      error: new Error("boom"),
    } as unknown as ReturnType<typeof useAsync>);

    const { result } = renderHook(() => useMerchantStats("G_MERCHANT"));
    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeInstanceOf(Error);
  });
});
