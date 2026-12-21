"""The dashboard card (#14): its loader is added to every page, and imports the panel's bundle."""
import re

from homeassistant.components import frontend
from homeassistant.setup import async_setup_component


async def test_card_loader_on_every_page(hass, hass_client):
    assert await async_setup_component(hass, "hive_local", {})
    await hass.async_block_till_done()

    urls = [u for u in hass.data[frontend.DATA_EXTRA_MODULE_URL].urls if "hive-local-card.js" in u]
    assert urls == [urls[0]], urls  # added once, before any receiver
    loader = urls[0]
    assert re.fullmatch(r"/hive_local_static/hive-local-card\.js\?v=\d+", loader)

    client = await hass_client()
    resp = await client.get(loader)
    assert resp.status == 200
    body = await resp.text()
    assert "hive-local-card" in body and "customCards" in body
    # It imports the panel bundle by swapping its own file name, keeping the same ?v=, so the
    # card and the sidebar panel share one copy of it.
    assert "hive-local-panel.js" in body
    resp = await client.get(loader.replace("hive-local-card.js", "hive-local-panel.js"))
    assert resp.status == 200
    bundle = await resp.text()
    assert "hive-local-card-content" in bundle and "hive-local-card-editor" in bundle
