---
title: Troubleshooting
description: No reply from the receiver, the ZHA "receiver goes red" problem, and how to report a bug.
section: Help
order: 1
---

## "No reply" when reading the schedule

The receiver sent nothing back.

- **On Zigbee2MQTT**, this is almost always the **friendly name** or **base topic**. Hive Local listens on `<base topic>/<friendly name>`, so if you renamed the receiver in Zigbee2MQTT or changed the base topic, remove the receiver from Hive Local and add it again.
- Check the receiver has power and is online in Zigbee2MQTT or ZHA.
- Try again: the receiver can be slow to answer straight after a change.

## The receiver isn't reporting

If the Devices tab says **Waiting** for a receiver, Hive Local hasn't heard from it since Home Assistant started. Check it's online in Zigbee2MQTT or ZHA, and on Zigbee2MQTT check the friendly name and base topic as above.

## The receiver goes red and says "No signal" (ZHA)

On ZHA, Hive thermostats (SLT) are set to report the temperature only every 15 minutes, and the receiver drops a thermostat it hasn't heard from in a few minutes. It shows a red light and "No signal", and turns the boiler off, about every six minutes.

Hive Local fixes this automatically: when the thermostat next reports (it's battery powered, so it's asleep the rest of the time), Hive Local asks it to report at least every two minutes, and checks again every day. A thermostat paired after Home Assistant started is picked up within a minute.

To check it's working, download the diagnostics (Settings → Devices & services → Hive Local → ⋮ → Download diagnostics) and look under `transport` → `thermostats`: `watching` lists the thermostats Hive Local found (the end of each address), and `reporting_configured` says when each one accepted the change. If `watching` is empty, Hive Local didn't find a Hive SLT thermostat in ZHA; please [report it](#reporting-a-bug) with the diagnostics.

Home Assistant only logs warnings and errors unless you ask for more, so the log line that confirms it is hidden by default. To see it, add this to `configuration.yaml` and restart:

```yaml
logger:
  default: warning
  logs:
    custom_components.hive_local: info
```

Then look for:

```
Hive thermostat … now reports temperature at least every 120 s
```

Credit to mikestir, who tracked it down in [zha-device-handlers#2776](https://github.com/zigpy/zha-device-handlers/issues/2776).

## A schedule change didn't stick

- Read the schedule back and compare it with the thermostat's screen.
- Hive Local writes only the days you changed, each padded to the receiver's six slots. If a day still comes back wrong, please [report it](#reporting-a-bug) with diagnostics.

## A valve's clock is years out

A Hive radiator valve doesn't know the time until something sets it, and it forgets when its batteries are changed, falling back to a date in January 2017. On Zigbee2MQTT, Zigbee2MQTT sets the clocks itself. On ZHA, Hive Local sets them: when Home Assistant starts, when a valve comes back after being unavailable, once a week, and before saving a room's schedule. So a warning that a valve's clock is years behind should clear itself; saving the room's schedule sets it straight away. If it keeps coming back, check the valve is responding in ZHA and [report it](#reporting-a-bug) with diagnostics, which include each valve's clock state.

## A boost won't end

Zigbee2MQTT can lose a boost's duration, and the receiver then boosts until something changes it. Hive Local keeps its own deadline for every boost and ends it if the receiver is still boosting a couple of minutes after it should have stopped, even across a restart.

## Two of everything

Zigbee2MQTT and ZHA make their own climate entities for the receiver. Once Hive Local works, disable those on the receiver's device page.

## A room can't reach its target

Repairs says a room has stayed more than a degree below its target after two hours of heating, on two of the last three days. Check its radiator gets hot all over (bleed it if the top stays cold), that the valve's pin isn't stuck (take the valve off and press the pin: it should spring back), and that furniture or curtains aren't covering the radiator. If the room is simply too big for its radiator, a lower target or a longer [pre-heat](/docs/pre-heat/) helps. The issue clears itself once the room reaches its target. More on the room's History tab: see [Insights](/docs/rooms/#insights).

## Reporting a bug

[Open an issue](https://github.com/elliotwestlake/hive-local/issues/new/choose) and attach diagnostics: **Settings → Devices & services → Hive Local → ⋮ → Download diagnostics**. They include the receiver's state, the last schedule read with the receiver's raw replies, and Hive Local's entities, with addresses removed. For a problem with one room, download them from that room's device instead: you get the same, plus that room.

For more detail, turn on debug logging:

```yaml
logger:
  logs:
    custom_components.hive_local: debug
```
