# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- Read the correct token loading/error fields in committed spend rows. (#408)

### Fixed

- Display allowance token symbols with a shortened-address fallback. (#407)

### Fixed

- Show failed allowance reads as unknown with a retry instead of zero. (#406)

### Fixed

- Track allowance refresh transactions with wallet progress and confirmed-success reloads. (#405)

## [0.1.0] - 2024-01-01

### Added

- Subscription, plan, and registry contract bindings for interacting with the on-chain contracts.
- Wallet connection and management flows, including connecting, disconnecting, and switching accounts.
- Event history tracking to surface past subscription and plan-related on-chain events.
- Initial user interface providing views for browsing plans, managing subscriptions, and viewing event history.

[Unreleased]: https://github.com/example/repo/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/example/repo/releases/tag/v0.1.0