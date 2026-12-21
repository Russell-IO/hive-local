---
title: Supported hardware
description: The Hive receivers, valves and thermostats Hive Local works with, on Zigbee2MQTT or ZHA.
section: Reference
order: 2
---

## Receivers

| Model | Channels |
| --- | --- |
| SLR1, SLR1b, SLR1c, SLR1d | Heating |
| OTR1 (OpenTherm) | Heating |
| SLR2, SLR2b, SLR2c, SLR2d | Heating and hot water |

Channels come from the model. A receiver Hive Local doesn't recognise is set up from the Zigbee endpoints it has: heating on endpoint 5, hot water on endpoint 6.

## Thermostats

Hive's wall thermostats (SLT) keep working alongside Hive Local. Pair them to the same Zigbee network.

On ZHA, a Hive thermostat can stop reporting often enough for the receiver, which then shows a red light and "No signal" and turns the boiler off. Hive Local fixes the thermostat's reporting automatically. See [Troubleshooting](/docs/troubleshooting/).

## Radiator valves

The Hive radiator valve (UK7004240, a rebadged Danfoss Ally) works with [Rooms](/docs/rooms/). ZHA lists it as Danfoss TRV001 or TRV003.

The **Sonoff TRVZB** works with rooms too, on Zigbee2MQTT or ZHA, one room per valve (Sonoff's listing recommends Zigbee2MQTT; ZHA support is untested on a real valve so far). It does everything that goes through the valve's own climate entity: the room's target, boost, Off, battery and **Rooms call for heat**. The room's schedule is sent to it too, and it follows it on its own (its Auto mode) when the room is on Schedule. It can't be asked for its schedule, so the Schedule tab reads what Zigbee2MQTT keeps of it (the valve's weekly schedule entities), or else the last one Hive Local sent; its days start with a change at midnight, which takes one of its 6, so the editor allows 5 a day. On Zigbee2MQTT it heats to the room sensor's reading too: Hive Local sends the reading to its external temperature input (every 25 minutes, sooner when the room changes) and switches its temperature sensor to that, and back to its own when the room sensor goes or **Use the room sensor on the valves** is off. If the valve says it lost the room's reading, the room page shows a warning and it's switched back at the next check. On ZHA it keeps using its own sensor for now.

## Zigbee2MQTT or ZHA

Both are supported, and everything works the same way on either.

- **Zigbee2MQTT:** Hive Local talks to the receiver over MQTT, at `<base topic>/<friendly name>`.
- **ZHA:** Hive Local talks to the receiver's Thermostat clusters directly. It only loads ZHA's libraries for ZHA receivers.
