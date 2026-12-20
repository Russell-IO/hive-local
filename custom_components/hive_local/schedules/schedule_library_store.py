"""Schedule versions and profiles, kept in `.storage/hive_local.schedules` (issue #7).

House-wide (`hass.data[DATA_SCHEDULE_LIBRARY]`), keyed by schedule: a receiver's channel
(`receiver/<entry_id>/<channel>`) or a room's valves (`room/<room_id>`). The rules are in
`schedule_library.py`.
"""

from __future__ import annotations

import time
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from ..const import DOMAIN
from . import schedule_library as lib

DATA_SCHEDULE_LIBRARY = f"{DOMAIN}_schedule_library"
STORE_VERSION = 1
SAVE_DELAY = 5


class ScheduleLibrary:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORE_VERSION, f"{DOMAIN}.schedules")
        self._data: dict[str, dict[str, list[dict[str, Any]]]] = {}

    async def async_load(self) -> None:
        self._data = lib.load(await self._store.async_load())

    def _item(self, key: str) -> dict[str, list[dict[str, Any]]]:
        return self._data.setdefault(key, {"versions": [], "profiles": []})

    def _save(self) -> None:
        self._store.async_delay_save(lambda: {"schedules": self._data}, SAVE_DELAY)

    def get(self, key: str) -> dict[str, list[dict[str, Any]]]:
        item = self._data.get(key) or {}
        return {
            "versions": list(item.get("versions", [])),
            "profiles": list(item.get("profiles", [])),
            "presets": lib.presets(key),
        }

    @callback
    def seen(self, key: str, schedule: lib.Schedule, source: str) -> None:
        """A schedule read from (or written to) the receiver or valves."""
        if not schedule:
            return
        item = self._item(key)
        item["versions"] = lib.add_version(item["versions"], schedule, source=source, at=time.time())
        self._save()

    @callback
    def save_profile(self, key: str, name: str, schedule: lib.Schedule) -> bool:
        item = self._item(key)
        item["profiles"], replaced = lib.save_profile(item["profiles"], name, schedule, at=time.time())
        self._save()
        return replaced

    @callback
    def delete_profile(self, key: str, name: str) -> None:
        item = self._item(key)
        item["profiles"] = lib.delete_profile(item["profiles"], name)
        self._save()

    @callback
    def forget(self, prefix: str) -> None:
        """Drop everything kept for a removed receiver or a deleted room."""
        for key in [k for k in self._data if k == prefix or k.startswith(f"{prefix}/")]:
            del self._data[key]
        self._save()

    def diagnostics(self) -> dict[str, Any]:
        return {
            key: {"versions": len(item["versions"]), "profiles": [p["name"] for p in item["profiles"]]}
            for key, item in self._data.items()
        }
