---
title: Rooms
description: Group radiator valves into rooms with one target, a room temperature and battery warnings.
section: Using Hive Local
order: 3
---

A room is a set of **radiator valves**, an optional temperature sensor, and the receiver whose zone heats it. Rooms appear as cards on the Overview.

Rooms work with Hive radiator valves (UK7004240) on either Zigbee2MQTT or ZHA, and Sonoff TRVZBs on Zigbee2MQTT. A TRVZB keeps no schedule of its own and can't heat to the room sensor's reading yet, so a room with one has no Schedule tab or pre-heat (see [Hardware](/docs/hardware/#radiator-valves)). Hive Local uses the valves' own Home Assistant climate entities, so pair them as you would any Zigbee device first.

## Setting up rooms

Go to **Settings → Rooms**.

- **Set up rooms from your areas:** Hive Local suggests a room for each Home Assistant area that has valves not yet in a room, with the area's temperature sensor if it has one. Tick the ones you want. With several receivers, choose which one heats each room.
- **Add a room:** name it, tick its valves, and optionally pick a sensor.

In the valve list, **Find** makes a valve flash its light, to tell which is which (if Home Assistant has an Identify button for it). Valves are listed with the ones in the matching area first, then valves in no room, then valves already in another room. With more than eight, there's a search box.

Tap a room in Settings to edit or delete it.

## Using a room

Tap a room's card on the Overview to open it:

- **Temperature:** from the room's sensor, or the average of its valves.
- **Target − / +** sets every valve in the room. If the valves disagree, the room shows the range.
- **Valves:** each one's temperature, target, whether it's heating, and battery.

The card's subtitle warns about a low battery (20% or less) or valves that aren't responding.

## Valve clocks

A Hive valve only knows the time if something sets it, and it forgets again when its batteries are changed. On Zigbee2MQTT, Zigbee2MQTT keeps the clocks set itself. On ZHA, Hive Local does: it checks each Hive valve's clock when Home Assistant starts, when a valve comes back after being unavailable (a battery change, say), and once a week after that, and sets it if it's wrong — whether the valve is in a room or not. A room's schedule also checks the clocks before saving, since a schedule on a valve with the wrong time would run at the wrong times.
## Open windows

A room can stop heating while a window's open. It finds out in one of three ways, best first:

- **Window sensors:** in the room editor, under **Open windows**, tick any window, door or opening sensors in the room. Each shows whether it's open now, and sensors in an area named like the room come first. When one has been open for a minute, the room's valves go to frost protection (the receiver's, 12° by default). When they're all closed, each valve goes back to its own target.
- **The valves themselves:** a Hive valve (a Danfoss Ally) can spot a sharp drop and close itself for a while. Where ZHA or Zigbee2MQTT shows that detection, Hive Local leaves it to the valve and just says so.
- **A sharp drop:** in a room with neither, a fall of 1.5° within 5 minutes turns the valves down for 30 minutes, or until the room warms 0.5° from its lowest.

The card says **Window open** (a sensor) or **Window open?** (a guess) in amber. The room's page explains what's happening. While a window's open, the room doesn't ask the boiler for heat or start a pre-heat. Changing the target meanwhile sets what the valves go back to. So does anything that turns a valve up, such as its schedule or a boost; the valve is then turned down again.

The **On / Off** switch beside **Open windows** (on by default) is per room, and the line under it says how the room will tell. Turning it off stops Hive Local turning the valves down. A valve's own detection still works, as that's the valve's doing.

## What rooms don't do yet

Rooms set the valves' targets. They don't yet ask the boiler for heat when a room is cold, or send the room sensor's reading to the valves. Both are planned.
