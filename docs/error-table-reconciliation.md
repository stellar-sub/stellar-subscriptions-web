# Error table reconciliation — initial inventory

Issue #402 identifies missing plan codes 14–16 and registry codes beyond 4.
Before adding numeric mappings, obtain the errors.rs files matching the deployed
plan and registry WASM and check the contract namespace, discriminants and names.

The current docs/contract-errors.md tables conflict with the labels already in
lib/contracts.ts, so those documentation rows are not a reliable source for new
numeric mappings. Preserve current behavior until the deployment-matched enum is
available. Remaining: check in that enum inventory, add verified plain-language
messages and add a coverage check for every discriminant. No unverified numeric
mapping is introduced in this first pass.
