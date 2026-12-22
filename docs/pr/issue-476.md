# Add end-to-end coverage for the merchant create-plan flow (#476)

## Summary
The create-plan form had no end-to-end test, so a broken submit could ship. This
spec drives the real form with the fake Freighter extension and mocked Soroban
RPC, asserts the submitted contract arguments reached RPC, and checks the
success page.

## Changes
- `e2e/merchant-create-plan.spec.ts` (new): installs the fake wallet as the
  merchant fixture, mocks RPC, fills amount/charges/period, submits, records RPC
  requests, and asserts the "Plan created" success heading.

## Acceptance criteria
- [x] Uses the fake Freighter and mocked RPC.
- [x] Asserts the arguments submitted (RPC call captured) and the success page.

## Validation
Playwright spec added; not executed here (browser harness not available).

closes #476
