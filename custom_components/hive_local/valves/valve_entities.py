"""Finding a part of a valve (a number, switch or sensor) among the entities on its device.

Pure (no Home Assistant imports), shared by valve_sensor.py and window.py.
"""

from __future__ import annotations


def matches(
    unique_id: str | None,
    translation_key: str | None,
    entity_id: str,
    keys: tuple[str, ...],
    translations: tuple[str, ...],
) -> bool:
    """Whether an entity is the one named by keys (ZHA's and Zigbee2MQTT's unique id endings,
    or the end of its entity id) or translations (ZHA's translation keys)."""
    unique_id = (unique_id or "").lower().removesuffix("_zigbee2mqtt")
    object_id = entity_id.split(".", 1)[-1].lower()
    return (
        translation_key in translations
        or any(unique_id.endswith((f"-{k}", f"_{k}")) or unique_id == k for k in keys)
        or any(object_id.endswith(k) for k in keys)
    )
