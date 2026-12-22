import { describe, it, expect } from "vitest";
import { generateReceiptText, generateReceiptHTML, type ReceiptData } from "./receipt";
import type { ChargeEvent } from "@/types";

function event(overrides: Partial<ChargeEvent> = {}): ChargeEvent {
  return {
    subscriptionId: 42,
    merchant: "G_MERCHANT",
    amount: 123_4000n,
    totalCharged: 123_4000n,
    exhausted: false,
    ledger: 1_000,
    closedAt: new Date("2024-01-15T10:30:00.000Z"),
    txHash: "abcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcd",
    ...overrides,
  };
}

function receipt(overrides: Partial<ReceiptData> = {}): ReceiptData {
  return {
    event: event(),
    subscription: { id: 42 },
    token: { contractId: "C_TOKEN", symbol: "USDC", name: "USD Coin", decimals: 4 },
    network: "testnet",
    ...overrides,
  };
}

describe("generateReceiptText", () => {
  it("formats the amount with the token's decimals and symbol, not raw units", () => {
    const text = generateReceiptText(receipt());
    expect(text).toContain("123.4 USDC");
    expect(text).not.toContain("1234000");
  });

  it("includes the subscription id and network", () => {
    const text = generateReceiptText(receipt());
    expect(text).toContain("#42");
    expect(text).toContain("testnet");
  });

  it("includes an explorer link for the receipt's network", () => {
    const text = generateReceiptText(receipt({ network: "mainnet" }));
    expect(text).toContain("stellar.expert/explorer/public");
    expect(text).toContain(event().txHash);
  });

  it("includes the merchant and date", () => {
    const text = generateReceiptText(receipt());
    expect(text).toContain("G_MERCHANT");
    expect(text).toContain("January 15, 2024");
  });
});

describe("generateReceiptHTML", () => {
  it("formats the amount with the token's decimals and symbol", () => {
    const html = generateReceiptHTML(receipt());
    expect(html).toContain("123.4");
    expect(html).toContain("USDC");
  });

  it("includes the subscription id, network and an explorer link", () => {
    const html = generateReceiptHTML(receipt());
    expect(html).toContain("#42");
    expect(html).toContain("testnet");
    expect(html).toContain("stellar.expert/explorer/testnet/tx/");
  });

  it("escapes angle brackets in a crafted merchant address to prevent XSS", () => {
    const html = generateReceiptHTML(receipt({ event: event({ merchant: "<script>alert(1)</script>" }) }));
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("</script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
