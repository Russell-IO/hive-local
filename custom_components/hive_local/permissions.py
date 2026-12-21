"""Who may change the heating through Hive Local (#130): the same test core uses for an
integration's own actions (`verify_domain_control`), so a user in HA's read-only group can see
everything but change nothing, while admins and normal users keep everything."""

from __future__ import annotations

from homeassistant.auth.models import User
from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN


def may_control(hass: HomeAssistant, user: User | None) -> bool:
    """Whether `user` may change things: control of every entity, or of any of ours. No user
    (an automation, a script, Hive Local itself) may."""
    if user is None:
        return True
    if user.permissions.access_all_entities(POLICY_CONTROL):
        return True
    return any(
        user.permissions.check_entity(entity.entity_id, POLICY_CONTROL)
        for entity in er.async_get(hass).entities.values()
        if entity.platform == DOMAIN
    )
