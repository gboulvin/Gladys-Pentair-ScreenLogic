# Pentair ScreenLogic

## Overview

This integration connects Gladys to a **Pentair ScreenLogic** gateway, the box
that links the IntelliTouch, EasyTouch and SunTouch pool and spa controllers to
the network. Gladys then controls and follows your pool:

- **Circuits**: every circuit shown in the ScreenLogic app (filter pump,
  cleaner, lights, waterfall, jets…) becomes a Gladys device you can switch on
  and off. Lights are created as lights, the other circuits as switches.
- **Pool and spa**: water temperature, heat setpoint, heat mode (off, solar,
  solar preferred, heater) and whether the heating is running.
- **Air temperature** measured by the controller.
- **Color lights** (IntelliBrite, SAm, SAL, MagicStream…): shows and fixed
  colors, applied to every color light at once.
- **IntelliChem**: pH, ORP and saturation index.
- **IntelliChlor**: salt level and chlorine production for the pool and the
  spa.
- **IntelliFlo pumps**: power and speed.

It also adds to Gladys:

- **Scene triggers**: a circuit turned on or off (from Gladys, the Pentair app,
  a keypad or a schedule), the heating started or stopped, the freeze
  protection started or ended.
- **Scene actions**: run a light show, set the water setpoint, set the heat
  mode, set the chlorinator output, read the pool status (temperatures,
  chemistry) to use it in the next actions — a notification for instance.
- **Dashboard widgets**: a pool overview (temperatures, heating, freeze
  protection, circuits, lights buttons) and a chemistry widget (pH and ORP
  gauges, salt, tank levels, water balance).

The integration works **locally** (direct connection to the gateway on your
network, recommended) and can use the **Pentair remote service** (the one the
ScreenLogic app uses away from home) as a fallback, or first if you prefer.

## Prerequisites

- Gladys Assistant 5.1 or later.
- A Pentair ScreenLogic or ScreenLogic2 gateway connected to your network, with
  an IntelliTouch, EasyTouch or SunTouch controller.
- For the local connection: the gateway on the same network as Gladys (or
  reachable from it by its IP address).
- For the remote service (optional): the system name ("Pentair: XX-XX-XX",
  printed on the gateway and shown in the app) and the remote access password
  set in the ScreenLogic app.

## Configuration

1. Install the integration from the Gladys catalog.
2. In the configuration screen:
   - leave **Gateway address** empty and click **Search the local network**:
     Gladys lists the gateways that answered. You can keep the address empty
     (Gladys finds the gateway at each start) or enter the IP address shown to
     pin it — better if your router gives the gateway a fixed address;
   - keep **Gateway port** at 80 unless you changed it;
   - optionally, fill in **System name** and **Remote access password** to
     allow the Pentair remote service;
   - **Prefer the local connection** (on by default) chooses which connection
     is tried first. When the preferred one fails and the other works, the
     devices show an orange dot on their connection badge.
3. Click **Test the connection**: the result shows the system found, its
   circuits and the connection used.
4. Open the **Discovery** tab and add the devices you want.
5. Add the **Pool overview** and **Pool chemistry** widgets to a dashboard, and
   use the triggers and actions in your scenes (category "Integrations").

Temperatures follow the unit of your controller (°C or °F). Changes made on a
keypad or in the Pentair app arrive in real time; the **Refresh interval**
(60 seconds by default) only paces the full reads.

## Troubleshooting

- **"No ScreenLogic gateway answered on the local network"**: check that the
  gateway is powered and on the same network as Gladys, that its network LED is
  on, and enter its IP address if Gladys runs on another subnet or VLAN.
- **"The gateway refused the password"**: check the remote access password in
  the ScreenLogic app. Locally, most gateways do not ask for one.
- **"The Pentair service does not know this system name"**: check the system name, including
  the "Pentair: " prefix, and that remote access is enabled in the app.
- **Orange dot on the devices**: the preferred connection failed and the other
  one is used. The tooltip says which.
- **A light show does not apply to one light**: the protocol drives every
  color light together; a light that is off at the controller stays off.
- The integration logs are in **Settings → Integrations → Pentair ScreenLogic**.
  Passwords are never written to them.
