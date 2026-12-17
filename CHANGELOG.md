# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- share token metadata reads and correct wallet imports. (#392)

### Fixed

- initialize and reset native token IDs for the active network. (#391)

### Fixed

- send zero trial ledgers by default when subscribing. (#390)

### Fixed

- send optional plan description in the contract call. (#389)

## [0.1.0] - 2024-01-01

### Added

- Subscription, plan, and registry contract bindings for interacting with the on-chain contracts.
- Wallet connection and management flows, including connecting, disconnecting, and switching accounts.
- Event history tracking to surface past subscription and plan-related on-chain events.
- Initial user interface providing views for browsing plans, managing subscriptions, and viewing event history.

[Unreleased]: https://github.com/example/repo/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/example/repo/releases/tag/v0.1.0