# Migrating to generated TypeScript contract bindings

This is a proposal, not a change in behavior. Per #470's own instructions,
no code in this repository has been migrated yet — this evaluates
`stellar contract bindings typescript` against the current hand-written
approach and proposes a plan, to be reviewed before any contract-calling
code changes.

## The problem

`lib/contracts.ts` hand-writes, for each contract method: the method name as
a string literal, the argument list (`arg.address(...)`, `arg.u64(...)`,
etc., in order), a `Raw` decode shape, and an error table
(`SUBSCRIPTION_ERRORS`/`PLAN_ERRORS`/`REGISTRY_ERRORS`) mapping numeric
contract error codes to messages. None of these four things are checked
against the actual contract at compile time or test time beyond what
`lib/contracts.interface.test.ts` (#469) now asserts by hand for the calls
this client makes. #468 and #469 both exist because of exactly this: the
client's `subscribe`/`createPlan` calls silently drifted from current
contract source (missing `trial_ledgers`/`description`), and nothing caught
it until this issue's investigation.

## What `stellar contract bindings typescript` does

Given a contract's WASM (which embeds its Soroban contract spec — the
method signatures, types and custom error enum), the Stellar CLI generates
a TypeScript package with:

- A typed client class with one method per contract function, each taking a
  typed options object (not a positional `xdr.ScVal[]` built by hand) and
  returning the properly-decoded native type.
- The custom error enum as a TypeScript enum/union, generated from the
  contract's own `#[contracterror]` definition — no hand-maintained
  `ErrorTable` to keep in sync.
- Full regeneration whenever the contract changes: a build-time step run
  against a fresh WASM (or a deployed contract id) rather than a
  hand-transcription step a person has to remember to do.

This directly replaces the four hand-written things listed above with
generated code, for exactly the kind of drift #468/#469 found.

## What it does not replace

- `lib/stellar.ts`'s RPC plumbing: `withRetry`, the multi-endpoint failover
  in `getServer`, `explainError`, the write pipeline's phase callbacks
  (`building → signing → submitting → confirming`), and Freighter signing
  integration. Generated bindings call simulate/send themselves, but this
  app's retry/failover/phase-reporting behavior has no equivalent in the
  generated client — it would need to be layered on top either way.
- The read/write split this app relies on throughout (`useAsync` for reads,
  `useTx`/`writeCtx` for writes) — the generated client exposes both as
  methods on the same object; call sites still need their own read-vs-write
  boundary.
- Decoding at the *page/hook* level — generated bindings return the
  contract's native shape, which is close to but not always identical to
  this app's own `Subscription`/`Plan`/`RegistryStats` types in
  `types/index.ts` (e.g. this app flattens some fields, formats others).
  Some adapter layer between "generated client's native type" and "this
  app's `types/index.ts` shape" still has to exist and still has to be
  hand-maintained — generated bindings shrink that gap, they don't close it.

## Proposed plan

1. **Spike, not a rewrite.** Generate bindings for the subscription contract
   only (`stellar contract bindings typescript --contract-id <id> --output
   packages/subscription-client`), against the current Testnet deployment,
   and compare its generated method list/types against
   `lib/contract-spec.json` (#469) and `lib/contracts.ts`'s subscription
   section. This should reproduce, mechanically, the same two drifts #469
   found by hand (missing `trial_ledgers` et al.) — if it doesn't, that's a
   sign the spike's setup is wrong, not that the drifts don't exist.
2. **Pick one read and one write to port** inside the spike — e.g.
   `getSubscription`/`charge` — and write the adapter from the generated
   client's return type to `types/index.ts`'s `Subscription`. This is the
   smallest slice that exercises every part of the problem (typed args,
   generated errors, and the adapter gap above) without touching anything
   that ships.
3. **Decide the retry/failover boundary.** Either: (a) keep `lib/stellar.ts`'s
   `withRetry`/multi-endpoint `getServer` and have it drive the generated
   client's low-level `simulate`/`signAndSend` calls instead of building
   `xdr.ScVal[]` by hand, or (b) accept the generated client's own
   RPC handling and drop this app's failover (worse — this app explicitly
   added multi-endpoint failover for a reason; don't regress it silently).
   (a) is the only option that doesn't lose existing behavior.
4. **Regeneration workflow.** Decide whether bindings are generated:
   - at `npm run build` time against the configured contract ids (ties a
     build to RPC availability — risky for CI), or
   - checked into the repo and regenerated manually whenever
     `DEPLOYMENTS.md` (the other repo) records a new deployment, with CI
     only verifying the checked-in bindings are up to date (e.g. regenerate
     into a temp dir and diff) — safer, mirrors how `lib/contract-spec.json`
     is proposed to be kept in sync in #469's own fix.
   Recommend the second: a build that depends on network access to generate
   its own types is a new, avoidable failure mode this app doesn't have
   today.
5. **If the spike looks good, migrate one contract (subscription) fully**,
   keep `lib/contracts.ts`'s plan/registry sections hand-written for one
   more cycle, and compare maintenance cost (lines touched on the next real
   contract change, caught drifts) before migrating the rest.

## Recommendation

Spike it (steps 1–2 only) before this issue is considered further — it's a
half-day of work that will concretely show whether the generated client's
shape is a good fit for this app's read/write split and `types/index.ts`
adapter needs, which is the real open question, not whether the tool
itself works (it does; it's the CLI's own supported workflow). No code in
`lib/contracts.ts` should change until that spike's adapter code is
reviewed.
