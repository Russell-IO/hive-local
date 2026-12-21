import { createRoot, Root } from "react-dom/client";
import { App } from "./App";
// The dashboard card's React side (hive-local-card-content and its editor), #14.
import "./card";
import { styles } from "./styles";
import type { Hass } from "./types";

/**
 * HA mounts this element for the sidebar panel and sets `hass`, `narrow`,
 * `route` and `panel` as properties. `hass` is reassigned on every state
 * change, so we keep it in a getter instead of re-rendering on each update.
 */
class HiveLocalPanel extends HTMLElement {
  private _hass?: Hass;
  private _narrow = false;
  private _root?: Root;

  set hass(hass: Hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._render();
  }

  set narrow(narrow: boolean) {
    if (narrow !== this._narrow) {
      this._narrow = narrow;
      this._render();
    }
  }

  connectedCallback() {
    if (!this._root) {
      const shadow = this.shadowRoot ?? this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = styles;
      const mount = document.createElement("div");
      shadow.append(style, mount);
      this._root = createRoot(mount);
    }
    this._render();
  }

  disconnectedCallback() {
    this._root?.unmount();
    this._root = undefined;
    this.shadowRoot?.replaceChildren();
  }

  private _render() {
    if (!this._root || !this._hass) return;
    this._root.render(
      <App
        getHass={() => this._hass!}
        narrow={this._narrow}
        onToggleMenu={() =>
          this.dispatchEvent(
            new Event("hass-toggle-menu", { bubbles: true, composed: true }),
          )
        }
      />,
    );
  }
}

if (!customElements.get("hive-local-panel")) {
  customElements.define("hive-local-panel", HiveLocalPanel);
}
