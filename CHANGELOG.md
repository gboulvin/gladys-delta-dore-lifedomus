# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-09

### Added

- First version of the Delta Dore Lifedomus integration, created from the Gladys JavaScript template.
- Local connection to the Lifedomus box (HTTPS, port 8443, certificate pinned on first use) with user and password.
- Automatic discovery of lights (on/off, dimmers), shutters (open, close, stop, position), detectors and push buttons.
- Scene triggers `detector_triggered` and `connection_changed`.
- Scene actions `push_button`, `move_shutter` and `refresh_devices`.
- Dashboard widget `box_status`, and the `test_connection` and `list_users` configuration actions.
- Manifest texts and documentation in English, French, German and Spanish; new cover image.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Fixed

- Manifest: the `host` and `user` configuration fields use the `string` type (`text` is not accepted by the store).

### Removed

- The demo devices, weather station and example scene/widget entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-delta-dore-lifedomus/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-delta-dore-lifedomus/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-delta-dore-lifedomus/releases/tag/v1.1.0
