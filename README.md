# Stellar Subscriptions Web

Recurring payments on Stellar: merchants publish plans and charge on schedule; subscribers authorize a capped subscription they can pause or cancel at any time. The cap, the billing interval and cancellation are enforced by the smart contract, not by this website.

## Prerequisites

- Node.js 20 or newer (see `engines` in `package.json`)
- npm (the lockfile is `package-lock.json`; do not use yarn or pnpm)
- [Freighter](https://www.freighter.app/) browser extension, set to the same network as the app, to test wallet flows

## Environment setup

```bash
git clone https://github.com/stellar-sub/stellar-subscriptions-web.git
cd stellar-subscriptions-web
npm install
cp .env.example .env.local   # optional; the defaults target Testnet
npm run dev                  # http://localhost:3000
```

`.env.example` documents every variable. Testnet works out of the box with the recorded deployment. Mainnet is not deployed yet, so leave the Mainnet contract variables empty; the app shows a "not deployed" state instead of failing. Never commit `.env` or `.env.local`, and never put secret keys in `NEXT_PUBLIC_*` variables, because those are shipped to the browser. See [docs/deployment.md](docs/deployment.md) for the full variable reference.

## Available scripts

| Command                  | What it does                                                          |
| ------------------------ | --------------------------------------------------------------------- |
| `npm run dev`            | Start the Next.js dev server on http://localhost:3000                 |
| `npm run build`          | Validate env vars, then build for production (`next build`)           |
| `npm start`              | Serve the production build                                            |
| `npm run lint`           | ESLint with `next/core-web-vitals`                                    |
| `npm run format`         | Format the repo with Prettier                                         |
| `npm run format:check`   | Check formatting without writing                                     |
| `npm run typecheck`      | TypeScript (`tsc --noEmit`) across the whole project                  |
| `npm test`               | Vitest unit and component tests (`vitest run`)                        |
| `npm run test:watch`     | Vitest in watch mode                                                  |
| `npm run validate:env`   | Check required env vars (also runs as part of `npm run build`)        |
| `npm run analyze`        | Production build with the bundle analyzer report                      |
| `npm run check:licenses` | Audit third-party licenses against the policy in CONTRIBUTING.md      |

## Testing

Run the unit and component tests with `npm test` (or `npm run test:watch` while developing). Before requesting review, run `npm run format`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate:env`, `npm run check:licenses` and `npm run build` — see [CONTRIBUTING.md](CONTRIBUTING.md) for the full checklist. End-to-end tests live in `e2e/`; see [e2e/README.md](e2e/README.md) for how to run them.

## Architecture

- `app/*` — Next.js App Router pages (plans, subscriptions, merchant dashboard, onboarding)
- `components/*` — named-export React components, grouped by area (plan, subscribe, subscription, merchant, wallet, ui)
- `hooks/*` — data hooks (`usePlans`, `useSubscriptions`, `useWallet`, `useTx`, `useLedger`, …)
- `lib/stellar.ts` — generic Soroban engine: RPC, simulation, signing, confirmation
- `lib/contracts.ts` — typed bindings for the subscription, plan and registry contracts plus the SEP-41 token interface; the only place that names contract methods, arguments and error codes
- `lib/subscription.ts` — subscription-derived logic (cap progress, schedule, health)

Main user flows: a merchant creates a plan and shares its link; a subscriber connects Freighter, authorizes a capped subscription and can pause or cancel at any time; the merchant charges subscribers on schedule, and the contract enforces the cap and interval. Read [docs/architecture.md](docs/architecture.md) for the full data-flow diagram.

## Documentation

- [Architecture](docs/architecture.md) — data flow, hooks and the contract boundary
- [Subscription lifecycle](docs/subscription-lifecycle.md) — states a subscription moves through
- [Merchant guide](docs/merchant-guide.md) — creating a plan, sharing the link, monitoring subscribers, charging, deactivating
- [Contract error codes](docs/contract-errors.md) — reference mapping every error code to its user-facing message and when it occurs
- [Token support](docs/token-support.md) — SEP-41 tokens and how plans are funded
- [Deployment](docs/deployment.md) — environment variables and deploying to Mainnet
- [Dependency audit](docs/dependency-audit.md) — third-party dependency review
- [TypeScript bindings migration](docs/typescript-bindings-migration.md) — proposal to replace the hand-written decoders in `lib/contracts.ts` with generated bindings
- [Contributing](CONTRIBUTING.md) — setup, checks and the rules the UI must never break
- [Security](SECURITY.md) — vulnerability disclosure policy

## Related repositories

- [stellar-subscriptions-contracts](https://github.com/stellar-sub/stellar-subscriptions-contracts) — the on-chain contracts (source of truth for caps, schedules and cancellation)
- [stellar-subscriptions-api-docs](https://github.com/stellar-sub/stellar-subscriptions-api-docs) — API and docs

## Handsoff notes

<!-- handsoff-issue-91 -->
- #91: Page tests for /plans and /subscriptions states

## Merchant guide

If you're a merchant, see [docs/merchant-guide.md](docs/merchant-guide.md) for the full workflow: creating a plan, sharing the plan link, monitoring subscribers, charging, and deactivating.
## Security

Please do not report security vulnerabilities through public GitHub issues. See [SECURITY.md](SECURITY.md) for our vulnerability disclosure policy, including how to report, our response SLA, scope, and safe-harbour statement.
## Documentation

- [Contract error codes](docs/contract-errors.md) — reference mapping every error code to its user-facing message and when it occurs


## Required checks before merge

The `fast-gate` job in `.github/workflows/ci.yml` runs first and independently
of the test jobs. Keep these checks green before merging:

- `npm ci` — validates `package.json`/`package-lock.json` and installs exactly
  the locked dependency tree.
- `actionlint` — validates every workflow file.
- `scripts/validate-json.mjs` — parses every JSON file.
- `scripts/check-source-fences.mjs` — rejects Markdown fences accidentally left
  inside source files.

The regular `format`, `checks`, `test` and `e2e` jobs remain required as well.
