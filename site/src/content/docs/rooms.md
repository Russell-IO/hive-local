---
title: Rooms
description: Group radiator valves into rooms with one target, a room temperature and battery warnings.
section: Using Hive Local
order: 3
---

A room is a set of **radiator valves**, any temperature sensors in it, and the receiver whose zone heats it. Rooms appear as cards on the Overview.

Rooms work with Hive radiator valves (UK7004240) on either Zigbee2MQTT or ZHA, and Sonoff TRVZBs on either. A TRVZB takes the room's schedule (read back from what Zigbee2MQTT keeps of it), but can't heat to the room sensor's reading yet (see [Hardware](/docs/hardware/#radiator-valves)). Hive Local uses the valves' own Home Assistant climate entities, so pair them as you would any Zigbee device first.

## Setting up rooms

Go to **Settings → Rooms**.

- **Set up rooms from your areas:** Hive Local suggests a room for each Home Assistant area that has valves not yet in a room, with the area's temperature sensors if it has any (all of them, averaged, when there's more than one). Tick the ones you want. With several receivers, choose which one heats each room.
- **Add a room:** name it, tick its valves, and optionally tick its temperature sensors.

Under **Room temperature from**, the temperature sensors are listed like the valves, each with its reading now, those in an area named like the room first. Tick one to use its reading, or several to use their average: handy for a big room, or one with a sensor that sits in the sun. A sensor that stops reporting (or reports nonsense, such as -80°) is left out until it's back, and with none reporting the room goes by its valves. Tick none and the room temperature is the average of its valves' own readings.

In the valve list, **Find** makes a valve flash its light, to tell which is which (if Home Assistant has an Identify button for it). Valves are listed with the ones in the matching area first, then valves in no room, then valves already in another room. With more than eight, there's a search box.

Tap a room in Settings to edit or delete it.

## Using a room

Tap a room's card on the Overview to open it:

- **Temperature:** from the room's sensor, the average of its sensors (the page lists each one's reading), or the average of its valves.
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

## Insights

A few hours after Home Assistant starts, and every three hours after that, Hive Local looks back over each room's last two weeks. Under the room's **History** tab, an **Insights** box then shows:

- **How fast it cools** with the boiler off, and how that compares with your other rooms. A room cooling half as fast again as your best-insulated one says so: worth checking for draughts or gaps.
- **How fast it warms** with its valves open and the boiler firing, and whether it's your slowest or quickest room.
- **Whether it reaches its target.** On two of the last three days (today included), the valves heated for two hours or more with the boiler firing and the room still ended more than a degree short. That usually means a radiator that isn't getting hot (bleed it if the top stays cold), a stuck valve pin, or a radiator too small for the room.

That last one is the only insight that leaves the History tab: it also appears in Home Assistant's **Settings → Repairs** as "Bedroom can't reach its target", and goes away by itself once the room reaches its target again. The thresholds are loose on purpose, so a normal house doesn't see it.

## Calling for heat

With **Rooms call for heat** on (Settings → Receiver, off by default), a room that's below its target, or whose valve is heating, boosts its receiver's heating for 30 minutes at a time, renewed while the room is cold. Once the rooms are warm the boost is cancelled, so it stops by itself if Home Assistant does. It never acts while the heating is Off, and being away or pre-heating comes first.

It only acts while the heating is on **Schedule**, unless you allow more under it:

- **Outside the schedule**: rooms can heat while the schedule has the heating off.
- **When on Manual**: rooms can heat while the heating is on Manual. The boost aims above the Manual temperature, and when the rooms are warm the heating goes back to Manual at the same temperature. Useful when the receiver's own thermostat is warm but a room on another floor isn't.
