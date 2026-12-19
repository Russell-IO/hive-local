---
title: Schedules
description: Read the weekly schedule from the receiver, edit a day, and write back only what changed.
section: Using Hive Local
order: 2
---

The weekly schedule lives **on the receiver**, so it keeps running if Home Assistant or your network goes down. Hive Local reads it from the receiver and writes changes back. Heating and hot water each have their own schedule.

Open it from the heating or hot water card: **Schedule** tab.

## Reading

Press **Read**, the first of the buttons under the line at the top. On a phone the row of buttons scrolls sideways: swipe it, or tap the arrow at its end. The receiver sends one reply per day, all within a second or so. Always read before your first edit, so you start from what the receiver really holds.

If the panel says **No reply**, see [Troubleshooting](/docs/troubleshooting/).

## Editing a day

Pick a day from the circles along the top. Today is outlined, and a dot marks days with unsaved changes.

Each row is one stretch of the day, like `07:00 – 12:00`, with its temperature in the round badge. A snowflake means off (the receiver stores off as 1 °C). The last row runs into the next day's first, for example `22:30 – 06:30 (Tue)`.

- **Tap a row** to change when it starts, its temperature, or to turn it off. **Remove** deletes it.
- **Add a time** adds a new change. A day can have up to six.
- **Copy day** (the last of the buttons) copies the day to the weekdays, the weekend or every day.

On hot water, each time is on or off.

If you saved a hot water schedule with Hive Local 0.11.1 or earlier, the receiver may heat the water in the off slots. Those versions wrote the off slots in a form the receiver doesn't treat as off. When you open the hot water schedule, those days show as unsaved changes. Press **Save** once to write them again in Hive's own format.

## Saving

While anything's unsaved, a bar along the bottom says **Unsaved changes**, with **Undo** and **Save**. Save writes to the receiver.

Hive Local only writes **the days you changed**, one day at a time. Each day is padded to the receiver's six slots (by repeating the last change, as the receiver does itself), because a shorter write leaves old entries behind.

Edits survive switching tabs, so you can check something on Control and come back.

> Writing is still being tested. After saving, read the schedule back and check the change on the thermostat's screen.

## Earlier versions

Every time Hive Local reads or saves a schedule, it keeps a copy of the whole week. The last 20 different weeks are kept, for each receiver's heating and hot water and for each room's valves. Reading the same schedule again doesn't add a copy.

Press **Versions** to see them, newest first, each with when it was read or saved and which days differ from what's shown now. **Restore** puts that week back in the editor as unsaved changes, so you can check it before you press **Save**. Only the days that differ are written.

If a save ever changes more than you expected, this is the way back.

## Profiles

Profiles are weeks you switch between, like *Winter*, *Summer* or *Working from home*. Press **Profiles**:

- **Save** stores the schedule shown now under a name, including any changes you haven't saved to the receiver yet, so you can draft a profile without using it. Saving with a name that's already there replaces that profile.
- **Apply** puts a profile in the editor as unsaved changes. Press **Save** to write it; only the days that differ are written.
- The bin icon deletes a profile (tap **Delete** to confirm).

At the top of the list is a **Recommended** week to start from: heating at 20 °C (rooms 19 °C) mornings and evenings on weekdays and all day at weekends, 16 °C the rest of the time; hot water on 06:00–07:30 and 17:30–19:00 every day. It applies like a profile and can't be deleted or saved over — apply it, tweak it, then save it as your own profile if you like.

Profiles belong to one schedule: the heating's can't be applied to hot water or to a room. They're kept in Home Assistant (`.storage/hive_local.schedules`), not on the receiver, and are removed with the receiver or room.

## Schedule, Manual and Off

The schedule only runs when the channel is on **Schedule**. The top of the Schedule tab says whether it's in use. On Manual the receiver holds one temperature (or, for hot water, stays on); on Off it stays off apart from frost protection.

While heating, hot water or a room isn't following its schedule (Manual, Off or a boost), its Control tab has a **Back to schedule** button: one tap ends any boost and puts it back on the schedule, even when the boost was started from Manual. A room's only shows once a schedule has been read from or saved to its valves. Pre-heat and rooms calling for heat already are the schedule, so it doesn't show for them (unless the rooms are heating from Manual), and while you're away it's **I'm back** instead.

## Frost protection

During a scheduled "off" stretch the receiver reports 1 °C, not the frost protection temperature it really uses, and doesn't say what that is. So Hive Local shows your **Frost protection** setting instead (12 °C unless you change it in Settings). Set it to match your thermostat. It's only for display and is never sent to the receiver.
