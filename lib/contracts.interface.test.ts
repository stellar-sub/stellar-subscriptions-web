/**
 * Asserts every client call into the subscription/plan/registry contracts
 * against contract-spec.json — a checked-in snapshot of the real contract
 * methods' argument lists (types, in order), taken from
 * stellar-sub/stellar-subscriptions-contracts. Catches the client sending
 * too few/many arguments, or the wrong type in a position, without needing
 * a live contract (see #469).
 *
 * `readContract`/`invokeContract` are mocked so this never touches the
 * network; `arg` (the real ScVal builders) is left untouched so each
 * captured argument is a real ScVal we can inspect.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { xdr } from "@stellar/stellar-sdk";
import spec from "./contract-spec.json";

interface Call {
  contractId: string;
  method: string;
  args: xdr.ScVal[];
}

const calls: Call[] = [];

vi.mock("@/lib/stellar", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/stellar")>();
  return {
    ...actual,
    readContract: vi.fn(async (_network: unknown, contractId: string, method: string, args: xdr.ScVal[]) => {
      calls.push({ contractId, method, args });
      // Returning true/undefined lets a caller's own decode step fail (or
      // not) after we've already captured the arguments we care about —
      // decode correctness is out of scope for this test.
      return true;
    }),
    invokeContract: vi.fn(async (ctx: { network: string }, contractId: string, method: string, args: xdr.ScVal[]) => {
      calls.push({ contractId, method, args });
      return { hash: "deadbeef", returnValue: undefined, ledger: 1 };
    }),
  };
});

const SUBSCRIBER = "GSUBSCRIBER00000000000000000000000000000000000000000000000";
const MERCHANT = "GMERCHANT0000000000000000000000000000000000000000000000000";
const TOKEN = "CTOKEN00000000000000000000000000000000000000000000000000000";

function dummyCtx() {
  return {
    network: "testnet" as const,
    source: SUBSCRIBER,
    sign: async (xdrEnvelope: string) => xdrEnvelope,
    onPhase: () => {},
  };
}

/** Maps an ScVal to the vocabulary contract-spec.json uses. */
function scvTypeName(value: xdr.ScVal): string {
  const name = value.switch().name as string;
  const map: Record<string, string> = {
    scvAddress: "Address",
    scvU32: "u32",
    scvU64: "u64",
    scvI128: "i128",
    scvString: "String",
    scvVoid: "Option<String>",
  };
  return map[name] ?? name;
}

function argsFor(method: string): string[] {
  const call = calls.find((c) => c.method === method);
  expect(call, `expected a call to contract method "${method}"`).toBeDefined();
  return call!.args.map(scvTypeName);
}

describe("contract interface: subscription", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.resetModules();
  });

  it("get_subscription", async () => {
    const { getSubscription } = await import("./contracts");
    await getSubscription("testnet", 1).catch(() => {});
    expect(argsFor("get_subscription")).toEqual(spec.subscription.get_subscription);
  });

  it("get_by_subscriber", async () => {
    const { getSubscriptionsBySubscriber } = await import("./contracts");
    await getSubscriptionsBySubscriber("testnet", SUBSCRIBER).catch(() => {});
    expect(argsFor("get_by_subscriber")).toEqual(spec.subscription.get_by_subscriber);
  });

  it("get_by_merchant", async () => {
    const { getSubscriptionsByMerchant } = await import("./contracts");
    await getSubscriptionsByMerchant("testnet", MERCHANT).catch(() => {});
    expect(argsFor("get_by_merchant")).toEqual(spec.subscription.get_by_merchant);
  });

  it("get_by_subscriber_page", async () => {
    const { getSubscriptionsBySubscriberPage } = await import("./contracts");
    await getSubscriptionsBySubscriberPage("testnet", SUBSCRIBER, 0, 50).catch(() => {});
    expect(argsFor("get_by_subscriber_page")).toEqual(spec.subscription.get_by_subscriber_page);
  });

  it("get_by_merchant_page", async () => {
    const { getSubscriptionsByMerchantPage } = await import("./contracts");
    await getSubscriptionsByMerchantPage("testnet", MERCHANT, 0, 50).catch(() => {});
    expect(argsFor("get_by_merchant_page")).toEqual(spec.subscription.get_by_merchant_page);
  });

  it("is_chargeable", async () => {
    const { isChargeable } = await import("./contracts");
    await isChargeable("testnet", 1).catch(() => {});
    expect(argsFor("is_chargeable")).toEqual(spec.subscription.is_chargeable);
  });

  it("charge", async () => {
    const { charge } = await import("./contracts");
    await charge(dummyCtx(), 1).catch(() => {});
    expect(argsFor("charge")).toEqual(spec.subscription.charge);
  });

  it("cancel", async () => {
    const { cancelSubscription } = await import("./contracts");
    await cancelSubscription(dummyCtx(), 1).catch(() => {});
    expect(argsFor("cancel")).toEqual(spec.subscription.cancel);
  });

  it("pause", async () => {
    const { pauseSubscription } = await import("./contracts");
    await pauseSubscription(dummyCtx(), 1).catch(() => {});
    expect(argsFor("pause")).toEqual(spec.subscription.pause);
  });

  it("resume", async () => {
    const { resumeSubscription } = await import("./contracts");
    await resumeSubscription(dummyCtx(), 1).catch(() => {});
    expect(argsFor("resume")).toEqual(spec.subscription.resume);
  });

  it("refresh_allowance", async () => {
    const { refreshAllowance } = await import("./contracts");
    await refreshAllowance(dummyCtx(), TOKEN).catch(() => {});
    expect(argsFor("refresh_allowance")).toEqual(spec.subscription.refresh_allowance);
  });

  // KNOWN DRIFT (#468/#469): the current contract source's `subscribe` takes
  // a trailing `trial_ledgers: u32` this client doesn't send — it still
  // matches the OLDER Testnet deployment the defaults point at today (the
  // 7-arg `subscribe_simple` shape), but will break once that deployment is
  // replaced to match current source. it.fails() keeps this visible (and
  // keeps CI green) until #468's redeploy and this call are updated
  // together; it will start failing loudly on its own if the client call
  // changes without the spec (or vice versa) being updated to match.
  it.fails("subscribe (currently drifted — see #468)", async () => {
    const { subscribe } = await import("./contracts");
    await subscribe(dummyCtx(), {
      merchant: MERCHANT,
      token: TOKEN,
      amountPerPeriod: 1_000n,
      intervalLedgers: 100,
      totalCap: 10_000n,
      planId: 0,
    }).catch(() => {});
    expect(argsFor("subscribe")).toEqual(spec.subscription.subscribe);
  });
});

describe("contract interface: plan", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.resetModules();
  });

  it("get_plan", async () => {
    const { getPlan } = await import("./contracts");
    await getPlan("testnet", 1).catch(() => {});
    expect(argsFor("get_plan")).toEqual(spec.plan.get_plan);
  });

  it("get_active_plans", async () => {
    const { getActivePlans } = await import("./contracts");
    await getActivePlans("testnet").catch(() => {});
    expect(argsFor("get_active_plans")).toEqual(spec.plan.get_active_plans);
  });

  it("get_plans_by_merchant", async () => {
    const { getPlansByMerchant } = await import("./contracts");
    await getPlansByMerchant("testnet", MERCHANT).catch(() => {});
    expect(argsFor("get_plans_by_merchant")).toEqual(spec.plan.get_plans_by_merchant);
  });

  it("deactivate_plan", async () => {
    const { deactivatePlan } = await import("./contracts");
    await deactivatePlan(dummyCtx(), 1).catch(() => {});
    expect(argsFor("deactivate_plan")).toEqual(spec.plan.deactivate_plan);
  });

  // KNOWN DRIFT (#468/#469): the current contract source's `create_plan`
  // takes a trailing `description: Option<String>` this client doesn't
  // send. Same situation as `subscribe` above — see that comment.
  it.fails("create_plan (currently drifted — see #468)", async () => {
    const { createPlan } = await import("./contracts");
    await createPlan(dummyCtx(), {
      name: "Pro",
      token: TOKEN,
      amountPerPeriod: 1_000n,
      intervalLedgers: 100,
      defaultCap: 10_000n,
    }).catch(() => {});
    expect(argsFor("create_plan")).toEqual(spec.plan.create_plan);
  });
});

describe("contract interface: registry", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.resetModules();
  });

  it("get_stats", async () => {
    const { getRegistryStats } = await import("./contracts");
    await getRegistryStats("testnet").catch(() => {});
    expect(argsFor("get_stats")).toEqual(spec.registry.get_stats);
  });
});
