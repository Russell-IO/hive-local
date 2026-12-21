---
title: Pre-heat
description: Start the heating early, so the house is warm by the time the schedule says.
section: Using Hive Local
order: 5
---

A schedule that says 20° at 07:00 normally *starts* warming up at 07:00. Pre-heat starts early instead, so it's 20° by 07:00.

Turn it on with the **Pre-heat** card on the heating page's Control tab (or the Pre-heat switch entity).

## How it works

- **It learns how fast your home warms up** from 14 days of your own history: times the boiler ran for at least 20 minutes from at least 1° below target. It needs three of those to be confident, and re-learns every six hours.
- **With an outside temperature** (Settings → Outside temperature), it also learns how the warm-up rate depends on the weather, and uses the rate for the temperature outside now, so a frosty morning starts earlier than a mild one. It needs six warm-ups spread over at least 4° of outside temperatures (a run of similar mornings would give a slope from noise); until then it uses the plain average. The card then says "Next: starts 05:50 to reach 20° by 06:30, it's 2° outside".
- **It plans only the next change**, and only if it's a rise.
- **The lead time** is the climb divided by your warm-up rate, plus 10 minutes, but never more than **Starts at most** (120 minutes unless you change it; 15 to 240).
- When the time comes, on Schedule, it **boosts** to the new temperature until the scheduled time. A boost ends by itself, so if Home Assistant stops, the heating doesn't stay on.

While it runs, the panel says **Pre-heating for 06:30** instead of Boosting. Home Assistant's own climate card still shows the boost preset.

## Changing your mind

- **Stop pre-heating** (in the boost sheet), Manual or Off skips that change. Pre-heat starts again once the heating goes back to Schedule, or when you turn pre-heat on again.
- Choosing **Schedule** while it's pre-heating does nothing: the pre-heat *is* the schedule, starting early.
- If you edit the schedule and the change it was heading for moves or goes, it stops and plans again. If only the temperature changed, it heads for the new one.
- Pre-heat is paused while the heating is [away](/docs/holiday/).

## Stop early

The other end of a warm spell: when the schedule is about to drop (say to off at 22:30) and the house will stay warm enough until then, **Stop early** turns the heating down a little before. Turn it on under Pre-heat on the heating page's Control tab (or the Early stop switch entity). It's off by default.

- **It learns how fast your home cools** with the boiler off, from the same 14 days of history (stretches of at least 45 minutes), against the outside temperature when there is one. It needs three of those.
- **It plans only the next change**, and only if it's a drop of at least 1°, and only while the room is within half a degree of the temperature it's leaving.
- **The lead** is how long your home takes to cool by half a degree from where it is now, never more than **Stop at most** (30 minutes unless you change it; 10 to 90) and not for under 10 minutes.
- When the time comes, on Schedule, it **sets the receiver's temperature to 5°** (or the coming temperature, if higher) until the scheduled change, like turning the thermostat down. The receiver drops that at its next scheduled change, which is the drop it stopped early for, so there's nothing to undo, even if Home Assistant stops.
- It holds off while rooms call for heat, while [away](/docs/holiday/) and while pre-heating. Turning the temperature or changing the mode meanwhile ends it and leaves that change alone; turning Stop early off mid-way puts the schedule's temperature back.

The card says **Stopping early at 22:02, for 22:30**, and the heating's climate entity has an `early_stop` attribute while it runs.

**Not yet tried on a real receiver:** it relies on a temperature set on Schedule lasting until the next scheduled change, which is how the Hive app's thermostat override behaves but hasn't been checked with Hive Local yet. That's why it's off by default.

## Checking it

The Pre-heat switch entity has `warm_up_rate`, `warm_up_rate_now`, `warm_up_rate_per_outdoor_degree`, `outdoor_temperature` and `warm_ups_seen` attributes, so you can see what it has learned. The Early stop switch has `cool_down_rate` and `cool_downs_seen`. Diagnostics carry the lot.

## Rooms

A room on its valves' own [schedule](/docs/rooms/) can pre-heat too. Turn it on with the **Pre-heat** card on the room page's Control tab; each room has its own setting, off by default.

- **It learns how fast that room warms up** from the room's own history, the same way as the heating (against the outside temperature too, when there is one), counting only the times its valves were open *and* the boiler was firing. A valve open with the boiler off barely warms the room, and counting that would make it start too early.
- **When the time comes, it sets the room's valves to the coming temperature early.** The valves hold that until their own scheduled change, which sets the same temperature, so there's nothing to undo afterwards. If Home Assistant stops, the room just carries on with its schedule.
- **The boiler is asked for heat** while the room pre-heats, even with *Rooms call for heat* off, as for a room boost. It isn't, while the heating is Off.
- It only runs while the room is on **Schedule**. It needs the room's schedule: opening the room's Schedule tab reads it, and turning pre-heat on reads it if it hasn't been read yet (press a valve's dial to wake it).
- **Stop pre-heating** on the card puts the valves back to what the schedule holds now and skips that change. Turning a valve (or the room's target) also ends it, and the valves stay as you set them. A room boost, Manual, Off or Away ends it too.

While it runs, the room says **Pre-heating for 07:00**, and its climate entity has a `preheat` attribute.
