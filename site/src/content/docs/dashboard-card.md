---
title: Dashboard card
description: Put heating, hot water or a room on any Home Assistant dashboard, with the same Boost as the Hive panel.
section: Using Hive Local
order: 8
---

The **Hive Local** card shows heating, hot water or a room on a normal dashboard, as well as in the Hive panel. It's the same card as on the panel's Overview: the temperature, what it's doing now, and a **Boost** button that opens the boost sheet (how long, and for heating and rooms the temperature). Tap anywhere else on the card to open its page in the Hive panel (Control, Schedule and History).

## Adding the card

There's nothing to install: Hive Local adds the card to Home Assistant for you, in every dashboard.

1. Open a dashboard, then **Edit dashboard** → **Add card**.
2. Search for **Hive Local** and pick it. The preview shows your heating.
3. Under **Show**, pick what the card is for: a receiver's heating or hot water, or one of your rooms.

Add the card once for each thing you want on the dashboard.

## In YAML

```yaml
type: custom:hive-local-card
channel: heat        # heat (the default) or water
```

| Option | What it does |
| --- | --- |
| `channel` | `heat` or `water`. Defaults to `heat`. |
| `entry_id` | Which receiver, when you have more than one. Defaults to the first. The visual editor fills it in. |
| `room_id` | Show a room instead of a receiver. The visual editor fills it in. |

If a receiver or room the card was set up for is removed, the card says so: pick another in its settings.

## Notes

- The card only loads Hive Local's panel code when a card is on the screen, so dashboards without one don't get slower.
- In a sections dashboard it takes half a section's width.
