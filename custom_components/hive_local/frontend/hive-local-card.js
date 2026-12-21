// src/card-loader.ts
var e = import.meta.url.replace(/hive-local-card\.js/, "hive-local-panel.js"), t, n = () => t ??= import(
	/* @vite-ignore */
	e
), r = class extends HTMLElement {
	_hass;
	_config;
	_inner;
	static async getConfigElement() {
		return await n(), document.createElement("hive-local-card-editor");
	}
	static getStubConfig() {
		return { channel: "heat" };
	}
	setConfig(e) {
		if (e.channel && !["heat", "water"].includes(e.channel)) throw Error("channel must be heat or water");
		this._config = e, this._inner?.setConfig(e);
	}
	set hass(e) {
		this._hass = e, this._inner && (this._inner.hass = e);
	}
	connectedCallback() {
		this._inner || n().then(() => {
			if (this._inner) return;
			let e = document.createElement("hive-local-card-content");
			e.style.display = "block", e.style.height = "100%", this._config && e.setConfig(this._config), this._hass && (e.hass = this._hass), this._inner = e, this.append(e);
		});
	}
	getCardSize() {
		return 3;
	}
	getGridOptions() {
		return {
			columns: 6,
			min_columns: 6
		};
	}
};
if (!customElements.get("hive-local-card")) {
	customElements.define("hive-local-card", r);
	let e = window;
	(e.customCards ??= []).push({
		type: "hive-local-card",
		name: "Hive Local",
		description: "Heating, hot water or a room, with Boost, like the Hive Local panel's Overview.",
		preview: !0,
		documentationURL: "https://hivelocal.dev/docs/dashboard-card/"
	});
}
