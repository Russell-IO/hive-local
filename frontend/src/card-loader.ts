/**
 * `hive-local-card`, the dashboard card (#14). Home Assistant loads this small file on every
 * page (frontend.add_extra_js_url in __init__.py), so a card works in any dashboard without
 * adding a resource. The panel bundle, which has the card's React code, is only imported once a
 * card is shown or edited. It's the same URL (and version) as the sidebar panel's, so the
 * browser loads it once for both.
 */
type Config = { type: string; entry_id?: string; channel?: string; room_id?: string };
type Inner = HTMLElement & { hass?: unknown; setConfig(config: Config): void };

// This file's URL with the panel bundle's name (the "?v=" query is kept).
const BUNDLE = import.meta.url.replace(/hive-local-card\.js/, "hive-local-panel.js");
let bundle: Promise<unknown> | undefined;
const load = () => (bundle ??= import(/* @vite-ignore */ BUNDLE));

class HiveLocalCard extends HTMLElement {
  private _hass?: unknown;
  private _config?: Config;
  private _inner?: Inner;

  static async getConfigElement() {
    await load();
    return document.createElement("hive-local-card-editor");
  }

  /** The card picker's preview: the first receiver's heating. */
  static getStubConfig() {
    return { channel: "heat" };
  }

  setConfig(config: Config) {
    if (config.channel && !["heat", "water"].includes(config.channel)) throw new Error("channel must be heat or water");
    this._config = config;
    this._inner?.setConfig(config);
  }

  set hass(hass: unknown) {
    this._hass = hass;
    if (this._inner) this._inner.hass = hass;
  }

  connectedCallback() {
    if (this._inner) return;
    load().then(() => {
      if (this._inner) return;
      const inner = document.createElement("hive-local-card-content") as Inner;
      inner.style.display = "block";
      inner.style.height = "100%";
      if (this._config) inner.setConfig(this._config);
      if (this._hass) inner.hass = this._hass;
      this._inner = inner;
      this.append(inner);
    });
  }

  getCardSize() {
    return 3;
  }

  /** Sections dashboards: half a section wide (it needs about 340 px), as tall as it is. */
  getGridOptions() {
    return { columns: 6, min_columns: 6 };
  }
}

if (!customElements.get("hive-local-card")) {
  customElements.define("hive-local-card", HiveLocalCard);
  const w = window as unknown as { customCards?: object[] };
  (w.customCards ??= []).push({
    type: "hive-local-card",
    name: "Hive Local",
    description: "Heating, hot water or a room, with Boost, like the Hive Local panel's Overview.",
    preview: true,
    documentationURL: "https://hivelocal.dev/docs/dashboard-card/",
  });
}
