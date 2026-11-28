# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for **Pentair ScreenLogic** pool
and spa automation: a Node.js service (Node 22+, ESM, no build step) that runs
in its own sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
and to the ScreenLogic gateway through
[`node-screenlogic`](https://github.com/parnic/node-screenlogic) (MIT). It
started from the official JavaScript template
([integration-template-js](https://github.com/GladysAssistant/integration-template-js)).

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/gateway.test.js          # one file
node --test --test-name-pattern "setpoint"
LOG_LEVEL=silent npm test                 # without the integration logs
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store .   # store admission checks
```

The CI (`.github/workflows/ci.yml`) runs `format:check`, `lint` and `test` on
Node 22 and 24, and builds the Docker image: run the three commands before
pushing.

## Architecture

```
index.js                      SDK wiring only: handlers registered before connect()
src/config.js                 DEFAULT_CONFIG (mirrors the manifest defaults) + normalization
src/gateway.js                PoolGateway: connection (local/cloud, fallback, backoff),
                              reads, push, publication, commands
src/screenlogic/client.js     the ONLY module touching node-screenlogic: one session,
                              serialized requests with deadlines, safe close
src/screenlogic/discovery.js  gateway discovery through the core (udp-active-broadcast 1444)
src/screenlogic/constants.js  protocol codes <-> stable keys (heat modes, light shows...)
src/model.js                  raw gateway answers -> pool model (pure)
src/devices.js                pool model -> devices, states, command map (pure)
src/triggers.js               scene events from two successive models (pure)
src/scenes.js                 scene action handlers (manifest `scene_actions`)
src/widgets.js                dashboard widget handlers (manifest `widgets`)
src/actions.js                Configuration screen buttons (manifest `actions`)
src/messages.js               user-facing texts, en/fr/de/es
gladys-assistant-integration.json  manifest
docs/{en,fr,de,es}.md         user documentation, re-hosted by Gladys (en + fr mandatory)
test/                         node --test, SDK fake Gladys + test/helpers/fakeSession.js
```

## Rules

- **External ids are forever.** Build them with
  `gladys.externalIds(type, platformId)` from the gateway id (the end of its
  MAC, identical through the LAN and the remote service) and the numbers the
  controller gives (circuit id, body index, pump id) — never from a name the user can edit in the
  Pentair app. Changing one creates a new device and orphans the old one. The
  same goes for every key users store: manifest `config_schema`, `actions`,
  widget, scene trigger and scene action keys, select option values (heat mode
  and light show keys), feature keys.
- **Every feature carries `name`, `min`, `max`, `read_only` and
  `has_feedback`**: Gladys stores them NOT NULL (`test/devices.test.js`).
- **node-screenlogic stays behind `src/screenlogic/client.js`.** The library
  matches answers to requests by message type, retries a lost socket without
  delay and leaves a "remove client" request pending on close: the wrapper
  serializes requests, replaces its reconnection with ours (backoff in
  `src/gateway.js`) and unsubscribes before closing. Keep those guards when
  upgrading the library.
- **Pure where possible.** `model.js`, `devices.js` and `triggers.js` take data
  and return data; the network goes through the functions `PoolGateway`
  receives, so the tests never touch the network.
- **The container rootfs is read-only.** Write only under `/data`. Never log
  the remote access password (a `secret` field) nor any token.
- **Versions belong to the Release workflow** (Actions → Release). Never edit
  `version` in `package.json` or in the manifest, nor the `docker_image` tag,
  by hand. `test/manifest.test.js` checks they agree.
- **Changelog.** Every user-visible change adds a line under `## [Unreleased]`
  in `CHANGELOG.md` (`### Added`, `Changed`, `Fixed`, `Removed`, `Security`).
  Never write a version heading: the Release workflow moves the section.
- **Four languages.** Every user-facing text exists in English, French, German
  and Spanish: manifest `label` / `description` / `placeholder`, action and
  status messages, toasts, widget texts, and `docs/<lang>.md`, kept in sync.
  `test/manifest.test.js` and `test/actions.test.js` check the manifest and
  the messages. Device and feature names are plain strings (English): the user
  renames them in Gladys.
- **Manifest.** The catalog `description` holds 10 to 100 characters per
  language. `widgets`, `scene_triggers`, `scene_actions` need Gladys 5.1.0
  (`gladys_version: ">=5.1.0"`). `countries` and `keywords` are deliberately
  not declared: they need 5.3.0, and ScreenLogic is sold worldwide.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network.
