---
title: The Hive panel
description: The Overview, Devices, Stats and Settings tabs, and each channel's own page.
section: Using Hive Local
order: 1
---

Hive Local adds **Hive** to Home Assistant's sidebar. Its tabs are **Overview**, **Devices**, **Stats** and **Settings**. On a phone they move to a tab bar along the bottom.

The panel follows your Home Assistant theme, light or dark.

## Overview

- **Quick actions** boost each channel with its defaults (boosting the heating also boosts every room it heats, at the same temperature and length, as the heating Boost button and action do), or put everything back to schedule: the heating and hot water, and every room on Manual, Off or Boost, which goes back to its valves' schedule once one has been read or saved from the panel (a valve never given one would follow its factory schedule). Channels and rooms that are away are left to **I'm back**.
- **Your devices** has a card for heating, hot water and each room, with filter pills along the top (rooms show under Heating).

Each card shows the mode, what it's doing and the temperature. The **Boost** button opens the boost sheet: pick a temperature (heating) and how long (30 min, 1, 2 or 3 hours, or your default). While it's boosting the sheet shows the time left and **Stop boost**, and the card says how long is left.

Tap a heating or hot water card to open its page. Tap a room card to open the room.

## Heating and hot water pages

Each channel has its own page with three tabs:

- **Control:** the target − / + (heating), Schedule, Manual or Off, **Back to schedule** while it isn't on it, Boost and, for heating and rooms, [Pre-heat](/docs/pre-heat/). Taps on − / + are gathered for a moment and sent together.
- **Schedule:** the [schedule editor](/docs/schedules/).
- **History:** the [stats](/docs/stats/) for that channel.

What changing the target does depends on the mode:

| Mode | Changing the target |
| --- | --- |
| Schedule | Overrides the temperature until the next scheduled change |
| Manual | Changes the temperature it holds |
| Boost | Boosts to the new temperature, keeping the time left |
| Away | Changes the holiday temperature |

On hot water, Manual means always on.

## Devices

A card for each receiver (its model, whether it's reporting, Zigbee2MQTT or ZHA, and links to its pages) and for each Hive radiator valve (online, its room, battery and temperature). The + button explains how to add a receiver or a valve.

## Stats

Heating history, with a tab per receiver. See [Stats and heating cost](/docs/stats/).

## Settings

A short menu; each row shows what's set now and opens its own page.

- **Rooms:** set up and edit [rooms](/docs/rooms/).
- **Receiver** (named, if you have several): the heating boost's default time and temperature, frost protection, the hot water boost's default time, and whether rooms call for heat.
- **Outside temperature:** a weather entity or temperature sensor, used by Stats.
- **Heating cost:** your boiler, gas meter and gas price, with the estimated cost of an hour's heating at the top.
- **Entities:** tidy up the duplicate entities ZHA and Zigbee2MQTT make.
- **Setup:** run the first-run walkthrough again.

## View-only users

A user in Home Assistant's built-in **read-only** group (`system-read-only`) sees the panel with everything on it, but can't change anything: there are no Boost buttons, quick actions, modes, targets or Settings tab, and the Schedule tabs say so instead of reading the devices. Hive Local's actions (`hive_local.boost_heating` and the others) and its voice commands refuse that user too, as Home Assistant does for its own controls. The [dashboard card](/docs/dashboard-card/) does the same: no Boost. Handy for a wall tablet that should only show the heating. Admins and other users can do everything as before.
