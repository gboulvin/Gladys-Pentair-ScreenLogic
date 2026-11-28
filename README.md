# Pentair ScreenLogic for Gladys Assistant

External integration for [Gladys Assistant](https://gladysassistant.com) that
controls **Pentair** pool and spa equipment through a **ScreenLogic** gateway
(IntelliTouch, EasyTouch and SunTouch controllers). Built from the official
[JavaScript integration template](https://github.com/GladysAssistant/integration-template-js)
with [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js)
and [`node-screenlogic`](https://github.com/parnic/node-screenlogic).

User documentation: [English](docs/en.md) · [Français](docs/fr.md) ·
[Deutsch](docs/de.md) · [Español](docs/es.md).

## Features

| Surface         | What you get                                                                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Devices         | Every circuit (lights as lights, pumps and features as switches), pool and spa (water temperature, heat setpoint, heat mode, heating), air temperature |
|                 | Color light shows (IntelliBrite, SAm, SAL, MagicStream), IntelliChem (pH, ORP, saturation), IntelliChlor (outputs, salt), IntelliFlo (power, speed)    |
| Scene triggers  | `circuit_changed`, `heater_changed`, `freeze_protection_changed`                                                                                       |
| Scene actions   | `set_light_show`, `set_water_setpoint`, `set_heat_mode`, `set_chlorinator_output`, `read_pool_status`                                                  |
| Widgets         | `pool_overview` (temperatures, heating, freeze protection, circuits, light buttons), `pool_chemistry` (pH / ORP gauges, salt, tanks, water balance)    |
| Configuration   | `test_connection`, `discover_gateways` buttons                                                                                                         |
| Connection      | **Local** (gateway found on the LAN through the Gladys core, or set by address) and **cloud** (Pentair remote service), with fallback and badge        |
| Languages       | English, French, German, Spanish (manifest, messages, widgets, documentation)                                                                          |
| Gladys required | 5.1.0 or later                                                                                                                                         |

The catalog lists the integration under **appliances**, **leisure** and
**lighting**. It declares no country restriction: ScreenLogic gateways are sold
worldwide and the local protocol does not depend on the country.

## How it works

```
Gladys core ──WebSocket/HTTP── this container ──TCP 80 (LAN)──────────── ScreenLogic gateway
     │                               │        └─TCP (Pentair remote service)─┘
     └─UDP 1444 broadcast (discovery, relayed for the container)
```

- One connection to the gateway is kept open. The controller configuration
  (its circuits) is read at each connection and drives the devices; the status
  is read every `refresh_interval` seconds, and the gateway pushes every
  change in between (keypad, Pentair app, schedules).
- The container cannot broadcast on the LAN: the gateway discovery query is
  broadcast by the Gladys core (`network_discovery` →
  `udp-active-broadcast` on port 1444) and the integration parses the replies.
- "Prefer the local connection" (standard Gladys toggle) sets the order of the
  two connections; a fallback shows as a degraded transport badge. A lost
  connection is retried after 15 s, then 30 s, 1, 2 and 5 minutes.
- External ids come from the gateway MAC and the controller numbers, so a
  device survives a switch between local and cloud, and a circuit renamed in
  the Pentair app.

## Development

```bash
npm install
npm test               # node --test, with the SDK's fake Gladys and a fake gateway
npm run lint
npm run format:check
```

Run against a real Gladys (the supervisor normally injects these variables):

```bash
GLADYS_HOST_API_URL="http://localhost:1443" \
GLADYS_INTEGRATION_TOKEN="<token>" \
GLADYS_INTEGRATION_SELECTOR="pentair-screenlogic" \
LOG_LEVEL=debug \
npm start
```

Add `DEBUG=sl:*` to see the ScreenLogic protocol traffic of `node-screenlogic`.

Project rules for contributors and coding assistants: [`CLAUDE.md`](CLAUDE.md).
Security: [`SECURITY.md`](SECURITY.md). Changes: [`CHANGELOG.md`](CHANGELOG.md).

## Release

Describe the changes under `## [Unreleased]` in `CHANGELOG.md`, then run
**Actions → Release → Run workflow** (`patch`, `minor` or `major`). The
workflow bumps `package.json` and the manifest, rolls the changelog, tags,
builds the multi-arch image to `ghcr.io/gboulvin/gladys-pentair-screenlogic`
and publishes the GitHub Release. The Gladys store finds the integration
through the GitHub topic `gladys-assistant-integration` of the repository.

## Disclaimer

Not affiliated with or endorsed by Pentair. Pentair, ScreenLogic, IntelliTouch,
EasyTouch, SunTouch, IntelliBrite, IntelliChem, IntelliChlor and IntelliFlo
are trademarks of their owners, named here only to describe compatibility.

## License

Apache-2.0
