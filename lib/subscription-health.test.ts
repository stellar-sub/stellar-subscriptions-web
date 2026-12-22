import { SubStatus, type Subscription } from "@/types";
import { scoreHealth, type Allowance, type Balance } from "./subscription-health";

function sub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 1,
    subscriber: "GSUB",
    merchant: "GMER",
    token: "CXLM",
    amountPerPeriod: 100n,
    intervalLedgers: 1_000,
    totalCap: 1_200n,
    totalCharged: 0n,
    startLedger: 10,
    lastChargeLedger: 0,
    nextChargeLedger: 10,
    status: SubStatus.Active,
    planId: 0,
    ...overrides,
  };
}

const balance = (amount: bigint, token = "CXLM"): Balance => ({ token, amount });
const allowance = (amount: bigint, token = "CXLM"): Allowance => ({ token, amount });

describe("scoreHealth", () => {
  it("is good when there are no live subscriptions", () => {
    expect(scoreHealth([], [], [])).toBe("good");
    expect(
      scoreHealth([sub({ status: SubStatus.Paused }), sub({ status: SubStatus.Cancelled })], [], []),
    ).toBe("good");
  });

  it("is good when balance covers at least three charges", () => {
    expect(scoreHealth([sub()], [balance(300n)], [allowance(1_000n)])).toBe("good");
  });

  it("is at-risk when balance covers fewer than three charges", () => {
    expect(scoreHealth([sub()], [balance(299n)], [allowance(1_000n)])).toBe("at-risk");
  });

  it("is critical when balance cannot cover the next charge", () => {
    expect(scoreHealth([sub()], [balance(99n)], [allowance(1_000n)])).toBe("critical");
  });

  it("is critical when the allowance is zero", () => {
    expect(scoreHealth([sub()], [balance(1_000n)], [allowance(0n)])).toBe("critical");
  });

  it("ignores balances and allowances for other tokens", () => {
    expect(scoreHealth([sub()], [balance(0n, "COTHER")], [allowance(0n, "COTHER")])).toBe("good");
  });

  it("matches tokens case-insensitively", () => {
    expect(scoreHealth([sub({ token: "cxlm" })], [balance(1_000n, "CXLM")], [allowance(1_000n, "CXLM")])).toBe(
      "good",
    );
  });

  it("preserves bigint precision beyond Number.MAX_SAFE_INTEGER", () => {
    const huge = 10n ** 30n;
    // A float would round these to the same value; bigint keeps them distinct.
    expect(scoreHealth([sub({ amountPerPeriod: huge })], [balance(huge * 3n)], [allowance(huge)])).toBe(
      "good",
    );
    expect(scoreHealth([sub({ amountPerPeriod: huge })], [balance(huge * 3n - 1n)], [allowance(huge)])).toBe(
      "at-risk",
    );
  });

  it("is critical if any live subscription is underfunded", () => {
    const subs = [sub({ id: 1 }), sub({ id: 2, token: "CUSDC", amountPerPeriod: 50n })];
    const balances = [balance(1_000n), balance(10n, "CUSDC")];
    const allowances = [allowance(1_000n), allowance(1_000n, "CUSDC")];
    expect(scoreHealth(subs, balances, allowances)).toBe("critical");
  });
});
