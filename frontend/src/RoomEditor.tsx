import { useEffect, useRef, useState } from "react";
import { useEscape } from "./api";
import { Icon } from "./Icon";
import { LOW_BATTERY, sensorNote } from "./roomText";
import { errorText, type Candidate, type Hass, type Receiver, type Room, type ValveInfo } from "./types";

interface EditorProps {
  getHass: () => Hass;
  room?: Room;
  onDone: () => void;
  /** In a dialog (a sheet from the bottom on phones) rather than a card. */
  dialog?: boolean;
}

/**
 * Valves as a compact list, the area matching the room's name first: a tick, the name with
 * its area (and the room it's already in), the reading and battery, and Find, which makes
 * the valve flash its light (when HA has an Identify button for it).
 */
/** Show a search box above the valves once there are more than this many. */
const SEARCH_FROM = 8;


function ValvePicker({ getHass, valves, info, roomName, thisRoom, chosen, onToggle }: { getHass: () => Hass; valves: Candidate[]; info: Map<string, ValveInfo>; roomName: string; thisRoom: string | null; chosen: Set<string>; onToggle: (id: string) => void }) {
  const [flashing, setFlashing] = useState<string | null>(null);
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // With a lot of valves, a search box filters by valve name or area.
  const [query, setQuery] = useState("");
  const searchable = valves.length > SEARCH_FROM;
  const q = query.trim().toLowerCase();
  const wanted = roomName.trim().toLowerCase();
  const inArea = (c: Candidate) => !!wanted && (c.area ?? "").toLowerCase() === wanted;
  const elsewhereOf = (c: Candidate) => {
    const room = info.get(c.entity_id)?.room;
    return room && room !== thisRoom ? room : null;
  };
  // Most likely first: chosen, this room's area, not in a room yet, then valves in other rooms. Ordered by
  // what was chosen when the editor opened, so ticking doesn't move rows about.
  const [initial] = useState(() => new Set(chosen));
  const rank = (c: Candidate) => (initial.has(c.entity_id) ? 0 : inArea(c) ? 1 : !elsewhereOf(c) ? 2 : 3);
  const sorted = [...valves].sort((a, b) => rank(a) - rank(b));
  // Every valve, likely ones first; the list scrolls inside itself after about 5 rows.
  const list = q ? sorted.filter((c) => c.name.toLowerCase().includes(q) || (c.area ?? "").toLowerCase().includes(q)) : sorted;

  const find = async (c: Candidate) => {
    setNote(null);
    setFlashing(c.entity_id);
    try {
      await getHass().callWS({ type: "hive_local/rooms/identify", entity_id: c.entity_id });
      setNote({ kind: "ok", text: `${c.name} is flashing its light.` });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setFlashing(null);
        setNote(null);
      }, 10_000);
    } catch (e) {
      setFlashing(null);
      setNote({ kind: "error", text: errorText(e) });
    }
  };

  if (!valves.length) return null;
  return (
    <div className="valve-picker">
      {searchable && (
        <label className="valve-search">
          <Icon name="magnify" />
          <input type="search" value={query} placeholder="Search valves or areas" aria-label="Search valves or areas" onChange={(e) => setQuery(e.target.value)} />
          {query && (
            <button type="button" className="ghost round" aria-label="Clear the search" onClick={() => setQuery("")}>
              <Icon name="close" />
            </button>
          )}
        </label>
      )}
      {!list.length && q && <span className="muted small">No valves match "{query.trim()}".</span>}
      {list.length > 0 && <div className="valve-list">
        {list.map((c) => {
          const v = info.get(c.entity_id);
          const on = chosen.has(c.entity_id);
          const battery = v?.battery == null ? null : Number(v.battery);
          const hasBattery = battery != null && !Number.isNaN(battery);
          const low = hasBattery && battery <= LOW_BATTERY;
          const elsewhere = elsewhereOf(c);
          return (
            <div key={c.entity_id} className={`valve-pick ${on ? "on" : ""}`}>
              <button type="button" role="checkbox" aria-checked={on} className="valve-pick-main" onClick={() => onToggle(c.entity_id)}>
                <span className={`valve-check ${on ? "on" : ""}`} aria-hidden="true">{on && <Icon name="check" />}</span>
                <span className="valve-pick-text">
                  <span>{c.name}</span>
                  <span className="muted small">{[c.area ?? "No area", elsewhere ? `in ${elsewhere}` : null].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="valve-pick-read small">
                  {v && !v.available ? (
                    "Not responding"
                  ) : (
                    <>
                      {v?.current_temperature != null ? `${v.current_temperature.toFixed(1)}°` : ""}
                      {hasBattery && <span className={low ? "warn" : ""}>{v?.current_temperature != null ? " · " : ""}{Math.round(battery)}%</span>}
                    </>
                  )}
                </span>
              </button>
              {v?.identify && (
                <button type="button" className={`valve-find ${flashing === c.entity_id ? "on" : ""}`} onClick={() => find(c)} disabled={flashing === c.entity_id} aria-label={`Find ${c.name}: flash its light`}>
                  <Icon name="lightbulb-on-outline" /> <span className="valve-find-label">{flashing === c.entity_id ? "Flashing" : "Find"}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>}
      {note && <div className={`status ${note.kind} small`}>{note.text}</div>}
    </div>
  );
}

/** A window sensor's icon, by its device class and whether it's open now. */
function windowIcon(c: Candidate): string {
  const open = c.state === "on";
  if (c.device_class === "door") return open ? "door-open" : "door-closed";
  if (c.device_class === "garage_door") return open ? "garage-open" : "garage";
  return open ? "window-open-variant" : "window-closed-variant";
}

function windowState(c: Candidate): { text: string; warn?: boolean } | null {
  if (c.state === "on") return { text: "Open", warn: true };
  if (c.state === "off") return { text: "Closed" };
  if (c.state === "unavailable" || c.state === "unknown") return { text: "Not responding" };
  return null;
}

/**
 * Open windows (#9): an On / Off switch, a line on how the room will tell (sensors, the valves,
 * or a sharp drop), and the window and door sensors to use, in one list like the valves: those
 * chosen or in an area matching the room's name first, then the rest under "Other areas".
 */
function WindowFields({
  candidates,
  chosen,
  onToggle,
  enabled,
  onEnabled,
  method,
  roomName,
}: {
  candidates: Candidate[];
  chosen: Set<string>;
  onToggle: (id: string) => void;
  enabled: boolean;
  onEnabled: (on: boolean) => void;
  method: Room["window_method"];
  roomName: string;
}) {
  const room = roomName.trim().toLowerCase();
  const near = (c: Candidate) => chosen.has(c.entity_id) || (!!room && c.area?.toLowerCase() === room);
  const here = candidates.filter(near);
  const others = candidates.filter((c) => !near(c));
  const how: { icon: string; text: string } = !enabled
    ? { icon: "radiator", text: "The valves carry on heating. A valve that sees an open window itself still closes." }
    : chosen.size
      ? { icon: "window-open-variant", text: "A minute after a sensor opens, the valves go to frost protection until it's closed." }
      : method === "valves"
        ? { icon: "radiator", text: "The valves see open windows themselves and close for a while. The boiler won't fire for the room meanwhile." }
        : { icon: "thermometer-chevron-down", text: "No sensor chosen: if the room cools 1.5° in 5 minutes, the valves go to frost protection for 30 minutes." };
  const row = (c: Candidate) => {
    const on = chosen.has(c.entity_id);
    const st = windowState(c);
    return (
      <div key={c.entity_id} className={`valve-pick ${on ? "on" : ""}`}>
        <button type="button" role="checkbox" aria-checked={on} className="valve-pick-main" onClick={() => onToggle(c.entity_id)}>
          <span className={`valve-check ${on ? "on" : ""}`} aria-hidden="true">{on && <Icon name="check" />}</span>
          <span className={`window-kind ${c.state === "on" ? "open" : ""}`} aria-hidden="true"><Icon name={windowIcon(c)} /></span>
          <span className="valve-pick-text">
            <span>{c.name}</span>
            <span className="muted small">{c.area ?? "No area"}</span>
          </span>
          {st && <span className={`valve-pick-read small ${st.warn ? "warn" : ""}`}>{st.text}</span>}
        </button>
      </div>
    );
  };
  return (
    <fieldset className="field window-field">
      <legend className="window-legend">
        <span>
          Open windows
          {enabled && chosen.size > 0 && <span className="valve-count">{chosen.size} sensor{chosen.size === 1 ? "" : "s"}</span>}
        </span>
        <span className="segmented" role="radiogroup" aria-label="Turn the valves down when a window's open">
          {[true, false].map((on) => (
            <button key={String(on)} type="button" role="radio" aria-checked={enabled === on} className={enabled === on ? "on" : ""} onClick={() => onEnabled(on)}>
              {on ? "On" : "Off"}
            </button>
          ))}
        </span>
      </legend>
      <div className={`window-how ${enabled ? "" : "off"}`}>
        <Icon name={how.icon} />
        <span>{how.text}</span>
      </div>
      {enabled &&
        (candidates.length > 0 ? (
          <div className="valve-list window-list" role="group" aria-label="Window and door sensors">
            {here.map(row)}
            {here.length > 0 && others.length > 0 && <div className="window-group">Other areas</div>}
            {others.map(row)}
          </div>
        ) : (
          <span className="muted small">No window or door sensors in Home Assistant. Add one to know for certain when a window's open.</span>
        ))}
    </fieldset>
  );
}

/**
 * Room temperature from (#23): the temperature sensors as a ticked list like the valves, each with
 * its reading now; those chosen or in an area matching the room's name first, then the rest under
 * "Other areas". Several are averaged; none ticked = the valves' own readings.
 */
function SensorFields({ candidates, chosen, onToggle, roomName }: { candidates: Candidate[]; chosen: Set<string>; onToggle: (id: string) => void; roomName: string }) {
  const room = roomName.trim().toLowerCase();
  // Ordered by what was chosen when the editor opened, so ticking doesn't move rows about.
  const [initial] = useState(() => new Set(chosen));
  const near = (c: Candidate) => initial.has(c.entity_id) || (!!room && c.area?.toLowerCase() === room);
  const here = candidates.filter(near);
  const others = candidates.filter((c) => !near(c));
  const how = !chosen.size
    ? "None ticked: the average of the valves' own readings."
    : chosen.size === 1
      ? "The room temperature is this sensor's reading."
      : "The room temperature is the average of these. One that stops reporting is left out until it's back.";
  const row = (c: Candidate) => {
    const on = chosen.has(c.entity_id);
    return (
      <div key={c.entity_id} className={`valve-pick ${on ? "on" : ""}`}>
        <button type="button" role="checkbox" aria-checked={on} className="valve-pick-main" onClick={() => onToggle(c.entity_id)}>
          <span className={`valve-check ${on ? "on" : ""}`} aria-hidden="true">{on && <Icon name="check" />}</span>
          <span className="valve-pick-text">
            <span>{c.name}</span>
            <span className="muted small">{c.area ?? "No area"}</span>
          </span>
          <span className="valve-pick-read small">{c.temperature == null ? "Not responding" : `${c.temperature.toFixed(1)}°`}</span>
        </button>
      </div>
    );
  };
  return (
    <fieldset className="field">
      <legend>
        Room temperature from
        {chosen.size > 1 && <span className="valve-count">average of {chosen.size}</span>}
      </legend>
      <span className="muted small">{how}</span>
      {candidates.length > 0 ? (
        <div className="valve-list window-list" role="group" aria-label="Temperature sensors">
          {here.map(row)}
          {here.length > 0 && others.length > 0 && <div className="window-group">Other areas</div>}
          {others.map(row)}
        </div>
      ) : (
        <span className="muted small">No temperature sensors in Home Assistant.</span>
      )}
    </fieldset>
  );
}

/** A card, or a dialog (a sheet from the bottom on phones). Top level, so typing doesn't remount the form. */
export function EditorFrame({ dialog, label, onClose, children }: { dialog: boolean; label: string; onClose: () => void; children: React.ReactNode }) {
  if (!dialog) return <section className="card room-editor">{children}</section>;
  return (
    <div className="sheet-backdrop" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="sheet room-sheet room-editor" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <span className="sheet-handle" />
        {children}
      </div>
    </div>
  );
}

/** The room editor as a dialog: a sheet from the bottom on phones, centred on wide screens. */
export function RoomEditorDialog(props: Omit<EditorProps, "dialog">) {
  return <RoomEditor {...props} dialog />;
}

export function RoomEditor({ getHass, room, onDone, dialog }: EditorProps) {
  useEscape(onDone, !!dialog);

  const [candidates, setCandidates] = useState<{ valves: Candidate[]; sensors: Candidate[]; windows?: Candidate[]; receivers: Receiver[] } | null>(null);
  const [receiver, setReceiver] = useState(room?.receiver ?? "");
  const [name, setName] = useState(room?.name ?? "");
  const [valves, setValves] = useState<Set<string>>(new Set(room?.valves ?? []));
  const [sensors, setSensors] = useState<Set<string>>(new Set(room?.sensors ?? []));
  const [onValves, setOnValves] = useState(room?.sensor_on_valves ?? true);
  const [windows, setWindows] = useState<Set<string>>(new Set(room?.windows ?? []));
  const [windowDetection, setWindowDetection] = useState(room?.window_detection ?? true);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  // Each valve's reading, battery and room, for the picker.
  const [info, setInfo] = useState<Map<string, ValveInfo>>(new Map());
  useEffect(() => {
    getHass()
      .callWS<{ valves: Candidate[]; sensors: Candidate[]; windows?: Candidate[]; receivers: Receiver[] }>({ type: "hive_local/rooms/candidates" })
      .then(setCandidates)
      .catch((e) => setError(errorText(e)));
    getHass()
      .callWS<{ valves: ValveInfo[] }>({ type: "hive_local/rooms/valves" })
      .then((r) => setInfo(new Map(r.valves.map((v) => [v.entity_id, v]))))
      .catch(() => {});
  }, [getHass]);
  const manyReceivers = (candidates?.receivers.length ?? 0) > 1;
  // Hive valves and Sonoff TRVZBs on Zigbee2MQTT can heat to the room sensor's reading (#133); a TRVZB on ZHA can't yet.
  const chosenValves = (candidates?.valves ?? []).filter((c) => valves.has(c.entity_id));
  const sensorCapable = (c: Candidate) => c.capabilities?.includes("room_sensor") ?? true;
  const canUseSensor = chosenValves.some(sensorCapable);
  const sensorText = chosenValves.every(sensorCapable)
    ? "The valves heat to the room temperature instead of their own reading, taken beside the radiator."
    : "The valves that can heat to the room temperature do, instead of their own reading. A Sonoff TRVZB on ZHA keeps using its own.";
  // How the valves are doing with the saved sensor (not shown for unsaved changes).
  const sameSensors = !!room && room.sensors.length === sensors.size && room.sensors.every((s) => sensors.has(s));
  const editorNote = room && sameSensors && onValves && (room.sensor_on_valves ?? true) ? sensorNote(room) : null;

  const run = async (msg: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    try {
      await getHass().callWS(msg);
      onDone();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  const toggle = (id: string) =>
    setValves((v) => {
      const next = new Set(v);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });


  return (
    <EditorFrame dialog={!!dialog} label={room ? `Edit ${room.name}` : "New room"} onClose={onDone}>
      <h2>{room ? `Edit ${room.name}` : "New room"}</h2>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          run({
            type: "hive_local/rooms/save",
            ...(room ? { room_id: room.id } : {}),
            name,
            valves: [...valves],
            sensors: [...sensors],
            receiver: receiver || null,
            sensor_on_valves: onValves,
            windows: [...windows],
            window_detection: windowDetection,
          });
        }}
      >
        <label className="field">
          <span>Name</span>
          <input id={`room-name-${room?.id ?? "new"}`} type="text" value={name} maxLength={40} placeholder="Lounge" onChange={(e) => setName(e.target.value)} />
        </label>

        <fieldset className="field">
          <legend>
            Radiator valves
            {valves.size > 0 && <span className="valve-count">{valves.size} chosen</span>}
          </legend>
          {!candidates && !error && <span className="muted small">Loading…</span>}
          {candidates && !candidates.valves.length && (
            <span className="muted small">No radiator valves found. Pair Hive valves or Sonoff TRVZBs with ZHA or Zigbee2MQTT first.</span>
          )}
          <ValvePicker getHass={getHass} valves={candidates?.valves ?? []} info={info} roomName={name} thisRoom={room?.name ?? null} chosen={valves} onToggle={toggle} />
        </fieldset>

        {candidates && (
          <SensorFields
            candidates={[
              ...candidates.sensors,
              // A chosen sensor that's offline loses its device class, so it isn't offered: list it, so it can be unticked.
              ...(room?.sensor_states ?? [])
                .filter((s) => !candidates.sensors.some((c) => c.entity_id === s.entity_id))
                .map((s) => ({ entity_id: s.entity_id, name: s.name, area: null, temperature: null })),
            ]}
            chosen={sensors}
            onToggle={(id) =>
              setSensors((s) => {
                const next = new Set(s);
                next.has(id) ? next.delete(id) : next.add(id);
                return next;
              })
            }
            roomName={name}
          />
        )}

        {sensors.size > 0 && canUseSensor && (
          <div className="sensor-toggle">
            <button type="button" role="checkbox" aria-checked={onValves} className="sensor-toggle-main" onClick={() => setOnValves((v) => !v)}>
              <span className={`valve-check ${onValves ? "on" : ""}`} aria-hidden="true">{onValves && <Icon name="check" />}</span>
              <span className="valve-pick-text">
                <span>Use the room sensor on the valves</span>
                <span className="muted small">{sensorText}</span>
              </span>
            </button>
            {editorNote && <span className={`small ${editorNote.warn ? "warn" : "muted"}`}>{editorNote.text}.</span>}
          </div>
        )}

        <WindowFields
          candidates={candidates?.windows ?? []}
          chosen={windows}
          onToggle={(id) =>
            setWindows((w) => {
              const next = new Set(w);
              next.has(id) ? next.delete(id) : next.add(id);
              return next;
            })
          }
          enabled={windowDetection}
          onEnabled={setWindowDetection}
          method={room && (room.windows ?? []).length === windows.size ? room.window_method ?? null : null}
          roomName={name}
        />

        {manyReceivers && (
          <label className="field">
            <span>Heated by</span>
            <select id={`room-receiver-${room?.id ?? "new"}`} value={receiver} onChange={(e) => setReceiver(e.target.value)}>
              <option value="" disabled>
                Choose the receiver for this room's radiators
              </option>
              {candidates!.receivers.map((r) => (
                <option key={r.entry_id} value={r.entry_id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {error && <div className="status error">{error}</div>}

        <div className="actions">
          <button className="primary" type="submit" disabled={busy || !name.trim() || !valves.size || (manyReceivers && !receiver)}>
            {room ? "Save" : "Add room"}
          </button>
          <button type="button" className="ghost" onClick={onDone} disabled={busy}>
            Cancel
          </button>
          <span className="spacer" />
          {room &&
            (confirmDelete ? (
              <>
                <span className="muted small">Delete {room.name}? The valves aren't changed.</span>
                <button type="button" className="danger" disabled={busy} onClick={() => run({ type: "hive_local/rooms/delete", room_id: room.id })}>
                  Delete
                </button>
                <button type="button" className="ghost" onClick={() => setConfirmDelete(false)}>
                  Keep
                </button>
              </>
            ) : (
              <button type="button" className="danger" onClick={() => setConfirmDelete(true)} disabled={busy}>
                <Icon name="delete-outline" /> Delete room
              </button>
            ))}
        </div>
      </form>
    </EditorFrame>
  );
}
