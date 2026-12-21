<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/logo/logo-dark.png">
    <img src="https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/logo/logo.png" alt="Hive Local" height="88">
  </picture>
</h1>

Local control of Hive heating and hot water from Home Assistant, with no Hive cloud and no Hive hub. It adds a **Hive** sidebar panel and entities for boost and mode. Schedules are written to the receiver itself, so they keep running if HA is down.

**Website and docs: [hivelocal.dev](https://hivelocal.dev)**

![The Hive panel on a desktop and a phone: heating following its schedule, and hot water on a boost.](https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/screenshots/hero.png)

Works with Hive receivers (SLR1, SLR1b/c/d, OTR1, SLR2, SLR2b/c/d) paired to **Zigbee2MQTT** or **ZHA**.

Hive Local is an independent community project. It isn't affiliated with, endorsed by or supported by Hive or Centrica. "Hive" is used only to describe the hardware it works with.

> ⚠️ Early and experimental. Z2M includes the standard Zigbee `setWeeklySchedule` / `getWeeklySchedule` commands for these receivers but hides them from its UI. Reading works on a real SLR1-style receiver. Writing is still being tested, so read before you write, and check the change shows on the thermostat.

## Features

- **A Hive panel** in the sidebar: Overview, Devices, Stats and Settings, with a bottom tab bar on phones.
- **Schedules** read from and written to the receiver, a day at a time, so they keep running without HA.
- **Boost, Schedule / Manual / Off** and a target − / +, like the thermostat.
- **Rooms** of Hive radiator valves, with one target per room and battery warnings.
- **Stats:** how long the boiler ran, the temperature outside, and an estimated cost from your gas meter.
- **Pre-heat:** starts early so the house is warm by the time the schedule says.
- **Away until…:** holiday mode that fails safe if Home Assistant goes down.
- **Dashboard card:** heating, hot water or a room on any dashboard, with the same Boost.
- **Voice:** "boost the heating for an hour", "how long is left on the boost?" and more, with Assist.
- **Entities and actions** for automations, designed to match the Hive Local Thermostat integration.

![Three phone screens: the heating schedule, a room's target and valves, and the boost sheet.](https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/screenshots/phones.png)

## Install

<!-- ha-marketplace:exclude-start -->
[![Open your Home Assistant instance and show Hive Local in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=elliotwestlake&repository=hive-local&category=integration)
<!-- ha-marketplace:exclude-end -->

1. Add this repo to the **Marketplace** (formerly HACS) as a custom *Integration* repository, install **Hive Local** and restart Home Assistant. (Or copy `custom_components/hive_local` into `config/custom_components/`.)
2. [![Add Hive Local.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=hive_local) and choose **Zigbee2MQTT** or **ZHA**, then your receiver (not the wall thermostat).
3. Open **Hive** in the sidebar, then **Read** your schedule before changing it.

Once it works, disable Zigbee2MQTT's or ZHA's own climate entities for the receiver. Full steps: [Installation](https://hivelocal.dev/docs/installation/).

## Screenshots

| | |
|---|---|
| ![The heating page: target, Schedule / Manual / Off, and pre-heat.](https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/screenshots/heating.png) | ![The schedule for a day, with each time's temperature.](https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/screenshots/schedule.png) |
| **Heating:** target, mode, boost and pre-heat. | **Schedule:** edit a day, copy it, save only what changed. |
| ![Devices: the receiver and every Hive radiator valve, with batteries.](https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/screenshots/devices.png) | ![Stats: a week of boiler time with the temperature outside.](https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/screenshots/stats.png) |
| **Devices:** receivers and valves at a glance. | **Stats:** boiler time, outside temperature, cost. |
| ![The Away sheet: back on a date, heating held at 12°.](https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/screenshots/holiday.png) | ![The Overview in a dark theme.](https://raw.githubusercontent.com/elliotwestlake/hive-local/main/docs/screenshots/overview-dark.png) |
| **Away until…:** holiday mode. | Follows your Home Assistant theme. |

## Documentation

The docs at [hivelocal.dev](https://hivelocal.dev/docs/) cover everything in detail:

- [Installation](https://hivelocal.dev/docs/installation/) · [Supported hardware](https://hivelocal.dev/docs/hardware/) · [The Hive panel](https://hivelocal.dev/docs/the-hive-panel/) · [Schedules](https://hivelocal.dev/docs/schedules/)
- [Rooms and radiator valves](https://hivelocal.dev/docs/rooms/) · [Stats and heating cost](https://hivelocal.dev/docs/stats/)
- [Pre-heat](https://hivelocal.dev/docs/pre-heat/) · [Holiday](https://hivelocal.dev/docs/holiday/) · [Entities and actions](https://hivelocal.dev/docs/entities-and-actions/)
- [Troubleshooting](https://hivelocal.dev/docs/troubleshooting/) (including ZHA's "receiver goes red" fix) · [Development](https://hivelocal.dev/docs/development/)

## Support

Hive Local is free and always will be. If it's useful to you, you can support it on [GitHub Sponsors](https://github.com/sponsors/elliotwestlake) or [Ko-fi](https://ko-fi.com/elliotwestlake). Bug reports and ideas in [Issues](https://github.com/elliotwestlake/hive-local/issues) help just as much.

## Acknowledgements

- **[Russell-IO](https://github.com/Russell-IO)**, who added Sonoff TRVZB valves to rooms ([#101](https://github.com/elliotwestlake/hive-local/pull/101)), let rooms call for heat while the heating is on Manual ([#108](https://github.com/elliotwestlake/hive-local/pull/108)) and has sent bug reports and ideas, and everyone else who has opened an [issue](https://github.com/elliotwestlake/hive-local/issues): they've shaped what Hive Local does.
- **[Hive Local Thermostat](https://github.com/andrew-codechimp/HA-Hive-Local-Thermostat)** by Andrew Jackson showed how to drive Hive receivers locally through Zigbee2MQTT. Hive Local's boost, cancel-boost and mode entities, its actions and its frost protection setting were designed to match it, so moving across feels familiar.
- **[HomeDash's fork](https://github.com/homedashHA/HA-Hive-Local-Thermostat)** of Hive Local Thermostat. Its fix for receivers that lose track of a boost inspired Hive Local's own boost deadline.
- **mikestir**, who tracked the ZHA "receiver goes red" problem down to the thermostat's reporting interval in [zha-device-handlers#2776](https://github.com/zigpy/zha-device-handlers/issues/2776). Hive Local applies that fix automatically.
- The **[Drayton Wiser integration](https://github.com/asantaga/wiserHomeAssistantPlatform)**, whose sidebar panel inspired the Hive panel.
- **[Zigbee2MQTT](https://www.zigbee2mqtt.io/)** and **[zigpy](https://github.com/zigpy/zigpy)**, whose device definitions document the Hive receivers' schedule and hold attributes.