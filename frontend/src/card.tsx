import { type ReactNode, useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChannelCard, RoomCard } from "./Overview";
import { styles } from "./styles";
import { CHANNEL_LABEL, errorText, type Channel, type Device, type Hass, type Limits, type Room, type StatusMap } from "./types";

/**
 * The dashboard card (#14): the Overview's heating, hot water or room card on a normal
 * dashboard, with the same boost sheet. `hive-local-card` itself is the small loader in
 * card-loader.ts (loaded on every page), which imports this bundle only when a card is shown
 * and puts a `hive-local-card-content` inside itself.
 */
export interface CardConfig {
  type: string;
  /** The receiver (config entry); the first one when left out. */
  entry_id?: string;
  /** heat (default) or water. */
  channel?: Channel;
  /** A room instead of a receiver's channel. */
  room_id?: string;
}

/** The sidebar panel's path (PANEL_URL in const.py). */
const PANEL_PATH = "/hive";

/** Open the panel on a device's or room's page (App reads the query, see `useDeepLink`). */
function openInPanel(query: Record<string, string>) {
  history.pushState(null, "", `${PANEL_PATH}?${new URLSearchParams(query)}`);
  window.dispatchEvent(new CustomEvent("location-changed"));
}

const CARD_STYLES = `
:host { background: none; height: 100%; }
ha-card { height: 100%; overflow: hidden; }
.card.device { border: 0; border-radius: 0; background: none; }
.card-note { padding: 16px; }
`;

function HiveCard({ getHass, config }: { getHass: () => Hass; config: CardConfig }) {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [limits, setLimits] = useState<Limits | null>(null);
  const [status, setStatus] = useState<StatusMap>({});
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [error, setError] = useState("");
  // A user who may not change the heating (#130): the card shows state only.
  const [canChange, setCanChange] = useState(false);
  const roomId = config.room_id;

  useEffect(() => {
    getHass()
      .callWS<{ devices: Device[]; limits: Limits; read_only?: boolean }>({ type: "hive_local/devices" })
      .then((r) => {
        setDevices(r.devices);
        setLimits(r.limits);
        setCanChange(!r.read_only);
      })
      .catch((e) => setError(errorText(e)));
    const subs = [
      getHass().connection.subscribeMessage<{ status: StatusMap }>((msg) => setStatus(msg.status), { type: "hive_local/subscribe" }),
    ];
    if (roomId)
      subs.push(getHass().connection.subscribeMessage<{ rooms: Room[] }>((msg) => setRooms(msg.rooms), { type: "hive_local/rooms/subscribe" }));
    return () => {
      for (const s of subs) s.then((u) => u()).catch(() => {});
    };
  }, [getHass, roomId]);

  const note = (text: string) => <div className="card-note muted">{text}</div>;
  if (error) return note(error);
  if (!devices || (roomId && !rooms)) return note("Loading…");
  if (!devices.length) return note("No Hive receivers yet. Add one under Settings → Devices & services.");
  const several = devices.length > 1;
  // `.read-only .write` (styles.ts) hides Boost and the rest of a card's controls.
  const view = (content: ReactNode) => (
    <div className={canChange ? undefined : "read-only"} style={{ display: "contents" }}>
      {content}
    </div>
  );

  if (roomId) {
    const room = rooms!.find((r) => r.id === roomId);
    if (!room) return note("This room isn't in Hive Local any more. Pick another in the card's settings.");
    const heat = status[room.receiver ?? devices[0].entry_id]?.heat;
    return view(
      <RoomCard
        getHass={getHass}
        room={room}
        showReceiver={several}
        limits={limits}
        defaultMinutes={heat?.boost_minutes ?? 60}
        defaultTemp={heat?.boost_temperature ?? 21}
        onOpen={() => openInPanel({ room: room.id })}
      />,
    );
  }

  const device = config.entry_id ? devices.find((d) => d.entry_id === config.entry_id) : devices[0];
  if (!device) return note("This receiver isn't in Hive Local any more. Pick another in the card's settings.");
  const channel = config.channel ?? device.channels[0];
  if (!device.channels.includes(channel)) return note(`${device.name} has no ${CHANNEL_LABEL[channel].toLowerCase()}.`);
  return view(
    <ChannelCard
      getHass={getHass}
      device={device}
      channel={channel}
      info={status[device.entry_id]?.[channel]}
      showDevice={several}
      limits={limits}
      onOpen={() => openInPanel({ device: device.entry_id, channel })}
    />,
  );
}

/** Rendered by `hive-local-card` (the loader) once this bundle has loaded. */
class HiveLocalCardContent extends HTMLElement {
  private _hass?: Hass;
  private _config?: CardConfig;
  private _root?: Root;

  set hass(hass: Hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._render();
  }

  setConfig(config: CardConfig) {
    this._config = config;
    this._render();
  }

  connectedCallback() {
    if (!this._root) {
      const shadow = this.shadowRoot ?? this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = styles + CARD_STYLES;
      const card = document.createElement("ha-card");
      shadow.append(style, card);
      this._root = createRoot(card);
    }
    this._render();
  }

  disconnectedCallback() {
    this._root?.unmount();
    this._root = undefined;
    this.shadowRoot?.replaceChildren();
  }

  private _render() {
    if (!this._root || !this._hass || !this._config) return;
    // A new key per config, so a changed config (in the editor) starts afresh.
    const config = this._config;
    this._root.render(<HiveCard key={JSON.stringify(config)} getHass={() => this._hass!} config={config} />);
  }
}

/**
 * The card's visual editor: one dropdown (HA's own form) listing every receiver's heating
 * and hot water, then every room.
 */
class HiveLocalCardEditor extends HTMLElement {
  private _hass?: Hass;
  private _config?: CardConfig;
  private _options: { value: string; label: string }[] | null = null;
  private _form?: HTMLElement & Record<string, unknown>;

  set hass(hass: Hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    if (!this._options) this._load();
  }

  setConfig(config: CardConfig) {
    this._config = config;
    this._render();
  }

  private async _load() {
    this._options = [];
    const hass = this._hass!;
    try {
      const { devices } = await hass.callWS<{ devices: Device[] }>({ type: "hive_local/devices" });
      const rooms = await new Promise<Room[]>((resolve) => {
        const sub = hass.connection.subscribeMessage<{ rooms: Room[] }>(
          (msg) => {
            resolve(msg.rooms);
            sub.then((u) => u()).catch(() => {});
          },
          { type: "hive_local/rooms/subscribe" },
        );
        sub.catch(() => resolve([]));
      });
      const several = devices.length > 1;
      this._options = [
        ...devices.flatMap((d) =>
          d.channels.map((c) => ({ value: `${d.entry_id}/${c}`, label: several ? `${d.name} · ${CHANNEL_LABEL[c]}` : CHANNEL_LABEL[c] })),
        ),
        ...rooms.map((r) => ({ value: `room/${r.id}`, label: r.name })),
      ];
    } catch {
      // Leave the list empty: the dropdown says there's nothing to pick.
    }
    this._render();
  }

  private _value(): string {
    const c = this._config;
    if (!c) return "";
    if (c.room_id) return `room/${c.room_id}`;
    const first = this._options?.find((o) => !o.value.startsWith("room/"))?.value.split("/")[0];
    return `${c.entry_id ?? first ?? ""}/${c.channel ?? "heat"}`;
  }

  private _render() {
    if (!this._config || !this._options) return;
    if (!this._form) {
      this._form = document.createElement("ha-form") as HTMLElement & Record<string, unknown>;
      this._form.computeLabel = () => "Show";
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const show = String((ev as CustomEvent<{ value: { show?: string } }>).detail.value.show ?? "");
        const [first, second] = show.split("/");
        const config: CardConfig = first === "room" ? { type: this._config!.type, room_id: second } : { type: this._config!.type, entry_id: first, channel: second as Channel };
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.append(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = [{ name: "show", required: true, selector: { select: { mode: "dropdown", options: this._options } } }];
    this._form.data = { show: this._value() };
  }
}

if (!customElements.get("hive-local-card-content")) customElements.define("hive-local-card-content", HiveLocalCardContent);
if (!customElements.get("hive-local-card-editor")) customElements.define("hive-local-card-editor", HiveLocalCardEditor);
