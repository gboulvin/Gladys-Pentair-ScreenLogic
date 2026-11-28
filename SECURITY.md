# Security policy

## Reporting a vulnerability

Please do **not** report a security problem in a public issue, pull request or
forum post.

Report it privately through GitHub instead: open the **Security** tab of this
repository, then **Report a vulnerability**.

No such button? Private reporting is not enabled yet: open an issue that only
asks the maintainers for a private contact, without any detail of the problem,
and send the report there.

Include, when you can:

- the version of the integration and of Gladys;
- your ScreenLogic setup (gateway model, controller, local or remote
  connection);
- what an attacker can do, and the steps to reproduce it;
- the log lines that help (remove passwords, system names and addresses
  first).

The fix ships as a new version of the integration, and the advisory is
published once users can update.

## Supported versions

Only the latest release receives security fixes: update the integration from
Gladys before reporting a problem.

## Scope

In scope: the code of this repository and the Docker image it publishes, in
particular how it stores and sends the ScreenLogic remote access password, and
how it talks to the gateway and to the Pentair remote service.

Out of scope: Gladys Assistant itself (see its
[security policy](https://github.com/GladysAssistant/Gladys/security/policy)),
the Pentair ScreenLogic gateway, its firmware, the Pentair remote service and
the [`node-screenlogic`](https://github.com/parnic/node-screenlogic) library
(report a problem there to its own maintainers).

## What the integration does with your data

- The remote access password is a `secret` configuration field: Gladys never
  sends it back to the browser, and the integration never writes it to its
  logs. It is sent only to your ScreenLogic gateway, encrypted by the
  ScreenLogic login protocol.
- With remote access configured, the system name ("Pentair: XX-XX-XX") is sent
  to the Pentair service (`screenlogicserver.pentair.com`) to locate the
  gateway, as the ScreenLogic app does.
- Nothing else leaves your network: no telemetry, no third-party service.
