import { useAccess } from "./access";
import { useEffect, useRef, useState } from "react";
import { BackToSchedule } from "./BackToSchedule";
import { Icon } from "./Icon";
import { RoomEditor } from "./RoomEditor";
import { fmt, LOW_BATTERY, sensorNote, sensorsLine, windowNote } from "./roomText";
import { errorText, type Hass, type Room, type RoomMode, type ValveState } from "./types";

function ValveRow({ valve, heating }: { valve: ValveState; heating: boolean }) {
  const battery = valve.battery == null ? null : Number(valve.battery);
  const low = battery != null && !Number.isNaN(battery) && battery <= LOW_BATTERY;
  return (
    <li className={`valve ${valve.available ? "" : "off"}`}>
      <Icon name={heating ? "fire" : "radiator"} className={heating ? "valve-icon heating" : "valve-icon"} />
      <span className="valve-name">{valve.name}</span>
      {valve.available ? (
        <span className="valve-temps">
          {fmt(valve.current_temperature)} <span className="muted">→ {fmt(valve.target)}</span>
        </span>
      ) : (
        <span className="chip">Unavailable</span>
      )}
      {battery != null && !Number.isNaN(battery) && (
        <span className={`battery ${low ? "low" : ""}`} title={low ? "Battery low" : "Battery"}>
          <Icon name={low ? "battery-alert-variant-outline" : "battery-outline"} /> {Math.round(battery)}%
        </span>
      )}
    </li>
  );
}

const ROOM_MODES: { id: RoomMode; label: string }[] = [
  { id: "schedule", label: "Schedule" },
  { id: "manual", label: "Manual" },
  { id: "off", label: "Off" },
];

/**
 * A room's Control tab (its page, like the heating's): the target, Schedule / Manual / Off,
 * whether the valves use the room sensor, the valves, and Edit room.
 */
export function RoomControl({ getHass, room }: { getHass: () => Hass; room: Room }) {
  const { admin } = useAccess();
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const mode: RoomMode = room.mode ?? "manual";
  const failedText = (failed: string[]) => {
    const names = room.valve_states.filter((v) => failed.includes(v.entity_id)).map((v) => v.name);
    return `Didn't take on ${names.join(", ")}. It may be asleep: press its dial to wake it and try again.`;
  };

  const shown = pending ?? room.boost?.temperature ?? room.window_target ?? room.target ?? room.target_range?.[1] ?? 20;
  const canAdjust = mode !== "off" || !!room.boost;
  const change = (value: number) => {
    const next = Math.min(32, Math.max(5, value));
    setPending(next);
    setMessage("");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try {
        const r = await getHass().callWS<{ failed: string[] }>({ type: "hive_local/rooms/set_target", room_id: room.id, temperature: next });
        if (r.failed.length) setMessage(failedText(r.failed));
      } catch (e) {
        setMessage(errorText(e));
      } finally {
        setPending(null);
      }
    }, 1200);
  };
  const setMode = async (next: RoomMode | "back") => {
    setBusy(true);
    setMessage("");
    try {
      const r = await getHass().callWS<{ failed: string[] }>(
        next === "back" ? { type: "hive_local/rooms/back_to_schedule", room_id: room.id } : { type: "hive_local/rooms/mode", room_id: room.id, mode: next },
      );
      if (r.failed.length) setMessage(failedText(r.failed));
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const note = sensorNote(room);
  const sensors = sensorsLine(room);
  const windowMsg = windowNote(room);
  const targetHint = room.boost
    ? "Keeps the boost's time left"
    : room.window_target != null && mode !== "off"
      ? "What the valves go back to when the window's closed"
      : mode === "off"
      ? "Turn the room on to set a target"
      : mode === "schedule"
        ? "Until the valves' next scheduled change"
        : room.target_range && pending == null
          ? `The valves are set to ${fmt(room.target_range[0])}–${fmt(room.target_range[1])}`
          : "Held until you change it";

  return (
    <section className="card room-control">
      {windowMsg && (
        <div className="room-sensor-note small warn">
          <Icon name="window-open-variant" /> {windowMsg}.
        </div>
      )}
      {sensors && (
        <div className={`room-sensor-note small ${sensors.warn ? "warn" : "muted"}`}>
          <Icon name="thermometer" /> {sensors.text}.
        </div>
      )}
      {note && (
        <div className={`room-sensor-note small ${note.warn ? "warn" : "muted"}`}>
          <Icon name={note.warn ? "thermometer-alert" : "thermometer-check"} /> {note.text}
        </div>
      )}
      <div className="target-row">
        <div className="target-text">
          <span className="target-label">{room.boost ? "Boost to" : mode === "off" ? "Off" : "Target"}</span>
          <span className="muted small">{targetHint}</span>
        </div>
        <div className="target-control">
          <button className="round target-btn" disabled={!canAdjust} onClick={() => change(shown - 0.5)} aria-label="Lower the target">
            <Icon name="minus" />
          </button>
          <span className={`target-value ${pending != null ? "pending" : ""}`}>{canAdjust ? `${shown.toFixed(1)}°` : "–"}</span>
          <button className="round target-btn" disabled={!canAdjust} onClick={() => change(shown + 0.5)} aria-label="Raise the target">
            <Icon name="plus" />
          </button>
        </div>
      </div>
      {/* Only with a schedule known to be on the valves: a valve never given one has the factory's. */}
      {!room.away && room.has_schedule && (room.boost || mode !== "schedule") && (
        <BackToSchedule
          text={room.boost ? "Boosting instead of the valves' schedule" : "The valves' schedule isn't being used"}
          busy={busy}
          onClick={() => setMode("back")}
        />
      )}
      <div className="segmented full" role="radiogroup" aria-label="Mode">
        {ROOM_MODES.map((m) => (
          <button key={m.id} role="radio" aria-checked={mode === m.id} className={mode === m.id ? "on" : ""} disabled={busy} onClick={() => mode !== m.id && setMode(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      {mode === "schedule" && <p className="muted small room-mode-note">The valves follow the schedule kept on them (the Schedule tab).</p>}
      {room.away && <p className="muted small room-mode-note">Away: the valves hold frost protection, {room.frost ?? 12}°. The room goes back to how it was when you're back (choosing a mode here keeps that instead).</p>}
      {mode === "off" && !room.away && <p className="muted small room-mode-note">Off holds the valves at frost protection, {room.frost ?? 12}° (frost protection in Settings → Receiver). Their targets come back when you turn the room on.</p>}
      {message && <div className="status error">{message}</div>}
      <div className="sheet-field">
        <span className="sheet-label">Valves</span>
        <ul className="valves">
          {room.valve_states.map((v) => (
            <ValveRow key={v.entity_id} valve={v} heating={room.heating_valves.includes(v.entity_id)} />
          ))}
        </ul>
      </div>
      <div className="room-sheet-actions">
        {admin && <button className="ghost" onClick={() => setEditing(true)}><Icon name="pencil-outline" /> Edit room</button>}
      </div>
      {editing && <RoomEditor getHass={getHass} room={room} onDone={() => setEditing(false)} dialog />}
    </section>
  );
}
