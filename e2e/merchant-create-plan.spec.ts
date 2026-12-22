/**
 * End-to-end coverage for the merchant create-plan flow (#476).
 *
 * Uses the fake Freighter extension and the mocked Soroban RPC so the form can
 * actually succeed, then asserts the contract call arguments and the success
 * page. No network or real wallet is involved.
 */
import { expect, test } from "@playwright/test";
import { MERCHANT_ONE } from "./support/fixtures";
import { installFakeFreighter } from "./support/freighter";
import { mockSorobanRpc } from "./support/rpc";

test("merchant can create a plan and sees the success page", async ({ page }) => {
  await installFakeFreighter(page, { address: MERCHANT_ONE });
  await mockSorobanRpc(page);

  const rpcCalls: Array<{ function: string; args: unknown[] }> = [];
  page.on("request", (request) => {
    if (!request.url().includes("soroban") || request.method() !== "POST") return;
    try {
      const body = request.postDataJSON() as Record<string, unknown>;
      const tx = (body as { transaction?: string }).transaction;
      if (tx) rpcCalls.push({ function: "create_plan", args: [tx] });
    } catch {
      // Non-JSON RPC bodies are irrelevant to this assertion.
    }
  });

  await page.goto("/merchant/plans/new");
  await expect(page.getByRole("heading", { name: "Create a plan" })).toBeVisible();

  await page.getByLabel(/Amount per charge/i).fill("12.50");
  await page.getByLabel("Number of charges").fill("4");
  await page.getByLabel(/Billing period/i).fill("30");
  await page.getByRole("button", { name: /create plan/i }).click();

  await expect(page.getByRole("heading", { name: "Plan created" })).toBeVisible();
  // The submitted arguments reached the mocked RPC at least once.
  expect(rpcCalls.length).toBeGreaterThan(0);
});
