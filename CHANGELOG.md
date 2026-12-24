# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.1] - 2026-12-24

### Security

- Update `ws` to 8.23.4 (GHSA-37g9-w4hg-h9qr).

## [1.0.0] - 2026-11-28

### Added

- Pentair ScreenLogic gateways (IntelliTouch, EasyTouch, SunTouch controllers):
  local connection, found automatically on the local network or set by
  address, and the Pentair remote service as a fallback (or first, following
  the "Prefer the local connection" toggle), with the transport badge.
- Devices built from the controller configuration: every circuit (lights as
  lights, the others as switches), pool and spa (water temperature, heat
  setpoint, heat mode, heating in progress), air temperature, color light
  shows, IntelliChem (pH, ORP, saturation index), IntelliChlor (outputs, salt)
  and IntelliFlo pumps (power, speed).
- Real-time updates pushed by the gateway, plus a configurable full refresh.
- Scene triggers: circuit turned on or off, heating started or stopped, freeze
  protection on or off.
- Scene actions: light show, water setpoint, heat mode, chlorinator output,
  read the pool status.
- Dashboard widgets: pool overview and pool chemistry.
- Configuration actions: test the connection, search the local network.
- English, French, German and Spanish texts and documentation.
- `SECURITY.md` and `CLAUDE.md`.

[Unreleased]: https://github.com/gboulvin/Gladys-Pentair-ScreenLogic/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/gboulvin/Gladys-Pentair-ScreenLogic/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/gboulvin/Gladys-Pentair-ScreenLogic/releases/tag/v1.0.0
