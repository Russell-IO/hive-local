"""Who may use each websocket command (#130): Home Assistant's own user permissions.

Every `hive_local/*` command is one of three kinds, set with the `access` decorator (which
`async_register` insists on, so a new command can't skip it):

- READ: status, stats, schedule reads, candidates, subscriptions. Every user, as before.
- CONTROL: changes a receiver, a room or its valves. Only a user who may control every entity
  involved (`POLICY_CONTROL`: the receiver's climate / water heater and the settings entities it
  goes through, the room's climate entity and its valves). Admins always may. A read-only user
  (HA's `system-read-only` group) gets `unauthorized` and nothing is sent: the check runs here,
  before any MQTT publish or Zigbee command, since those never go through HA's permissions.
- ADMIN: changes Hive Local's own configuration (rooms, house settings, tidying entities, the
  schedule library). Admins only.

While a CONTROL or ADMIN command runs, `helpers.user_context()` is the caller's context, so the Home
Assistant services we call on their behalf (a valve's `climate.set_temperature`, a switch or
number) carry it: core HA checks it too, and the logbook says who did it. Background jobs
(pre-heat, rooms calling for heat, holidays, timers) aren't anyone's, and pass none.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from functools import wraps
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

from ..const import CHANNEL_HEAT, DOMAIN
from ..helpers import USER_CONTEXT
from ..permissions import may_control, receiver_entities
from ..rooms.room_manager import DATA_ROOMS
from ..stats.history import channel_entity_id
from .common import loaded_entries

READ = "read"
CONTROL = "control"
ADMIN = "admin"
KINDS = (READ, CONTROL, ADMIN)

# Set on every handler by `access`, and checked by `async_register`.
ATTR_ACCESS = "hive_local_access"

NOT_ALLOWED = "Your Home Assistant user can't change the heating"
ADMIN_ONLY = "Only a Home Assistant administrator can change Hive Local's settings"

# Which entities a CONTROL command acts on; None in the list = one we couldn't find.
Entities = Callable[[HomeAssistant, dict[str, Any]], Iterable[str | None]]


def access_of(handler: Any) -> str | None:
    return getattr(handler, ATTR_ACCESS, None)


def access(kind: str, entities: Entities | None = None):
    """Mark a websocket handler READ / CONTROL / ADMIN, and refuse users who may not use it.

    Goes directly under `websocket_api.websocket_command`, above `async_response`, so the
    check runs before the handler's task starts.
    """
    if kind not in KINDS:
        raise ValueError(kind)
    if kind == CONTROL and entities is None:
        raise ValueError("A control command needs the entities it acts on")

    def decorator(func):
        @wraps(func)
        def wrapper(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
            user = connection.user
            if kind == ADMIN and not (user and user.is_admin):
                connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, ADMIN_ONLY)
                return
            if kind == CONTROL and not may_control(user, entities(hass, msg)):
                connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, NOT_ALLOWED)
                return
            if kind == READ:
                func(hass, connection, msg)
                return
            # The handler's task (async_response) is created inside, so it keeps the context.
            token = USER_CONTEXT.set(connection.context(msg))
            try:
                func(hass, connection, msg)
            finally:
                USER_CONTEXT.reset(token)

        setattr(wrapper, ATTR_ACCESS, kind)
        return callback(wrapper)

    return decorator


# --- the entities each kind of CONTROL command acts on ------------------------------------


def _ours(hass: HomeAssistant, platform: str, unique_id: str) -> str | None:
    return er.async_get(hass).async_get_entity_id(platform, DOMAIN, unique_id)


def receiver_channel(hass: HomeAssistant, msg: dict[str, Any]) -> list[str | None]:
    """The receiver channel's climate (heating) or water heater (hot water)."""
    return [channel_entity_id(hass, msg["entry_id"], msg.get("channel", CHANNEL_HEAT))]


def receiver_settings(*keys: tuple[str, str]) -> Entities:
    """The channel's entity plus the switches / numbers (platform, key) a settings command goes through."""

    def entities(hass: HomeAssistant, msg: dict[str, Any]) -> list[str | None]:
        channel = msg.get("channel", CHANNEL_HEAT)
        found = [_ours(hass, platform, f"{msg['entry_id']}_{channel}_{key}") for platform, key in keys]
        # A setting this channel doesn't have (hot water has no frost protection) is refused by the handler.
        return receiver_channel(hass, msg) + [e for e in found if e is not None]

    return entities


def receivers(hass: HomeAssistant, msg: dict[str, Any]) -> list[str | None]:
    """Every channel and the Away switch of msg's receiver, or of every receiver without one (holidays)."""
    return receiver_entities(hass, [e for e in loaded_entries(hass) if msg.get("entry_id") in (None, e.entry_id)])


def room(hass: HomeAssistant, msg: dict[str, Any]) -> list[str | None]:
    """The room's climate entity and its valves."""
    found = next((r for r in hass.data[DATA_ROOMS].rooms if r["id"] == msg["room_id"]), None)
    if found is None:
        return []  # the handler says it's gone; only a user who may control everything gets that far
    return [_ours(hass, "climate", f"room_{found['id']}"), *found["valves"]]


def valve(hass: HomeAssistant, msg: dict[str, Any]) -> list[str | None]:
    """A valve (Find presses the Identify button on its device)."""
    return [msg["entity_id"]]


def everything(hass: HomeAssistant) -> list[str | None]:
    """Every receiver and room entity, for the panel's `access.control`."""
    out = receivers(hass, {})
    for found in hass.data[DATA_ROOMS].rooms:
        out += room(hass, {"room_id": found["id"]})
    return out


def as_dict(hass: HomeAssistant, user: Any) -> dict[str, bool]:
    """What the panel shows: `admin` the settings, `control` the controls."""
    return {"admin": bool(user and user.is_admin), "control": may_control(user, everything(hass))}
