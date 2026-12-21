"""Who may change the heating (#130): Home Assistant's own entity permissions.

`may_control` is the rule the panel's websocket commands use (websocket/access.py); `async_check`
applies it to Hive Local's actions and voice intents, which carry the caller's context. A call
with no user (an automation, a script, Hive Local itself) is allowed, as for core's own actions.
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import TYPE_CHECKING, Any

from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import Unauthorized, UnknownUser
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN
from .stats.history import channel_entity_id

if TYPE_CHECKING:
    from .data import HiveConfigEntry


def may_control(user: Any, entity_ids: Iterable[str | None]) -> bool:
    """True if `user` may control every one of `entity_ids` (admins always may).

    An entity we couldn't find (missing or never created) needs control of every entity,
    which a normal user has and a read-only one hasn't, so it can't be used to slip past.
    """
    if user is None:
        return False
    if user.is_admin:
        return True
    permissions = user.permissions
    ids = list(entity_ids)
    if (not ids or None in ids) and not permissions.access_all_entities(POLICY_CONTROL):
        return False
    return all(permissions.check_entity(e, POLICY_CONTROL) for e in ids if e is not None)


def receiver_entities(hass: HomeAssistant, entries: Iterable[HiveConfigEntry]) -> list[str | None]:
    """Each receiver's heating / hot water entity and its Away switch."""
    out: list[str | None] = []
    for entry in entries:
        out += [channel_entity_id(hass, entry.entry_id, c) for c in entry.runtime_data.transport.channels]
        out.append(er.async_get(hass).async_get_entity_id("switch", DOMAIN, f"{entry.entry_id}_away"))
    return out


async def async_check(hass: HomeAssistant, context: Context, entries: Iterable[HiveConfigEntry]) -> None:
    """Raise `Unauthorized` for an action or intent from a user who may not control these receivers."""
    if (user_id := context.user_id) is None:
        return
    user = await hass.auth.async_get_user(user_id)
    if user is None:
        raise UnknownUser(context=context, permission=POLICY_CONTROL, user_id=user_id)
    if not may_control(user, receiver_entities(hass, entries)):
        raise Unauthorized(context=context, permission=POLICY_CONTROL, user_id=user_id)
