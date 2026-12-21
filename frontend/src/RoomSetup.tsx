import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { EditorFrame } from "./RoomEditor";
import { errorText, type Candidate, type Hass, type Receiver } from "./types";

interface Suggestion {
  name: string;
  valves: string[];
  sensors: string[];
}

/** A rough icon for a room, from its name. */
function roomIcon(name: string) {
  const n = name.toLowerCase();
  if (/lounge|living|sitting|family|snug/.test(n)) return "sofa-outline";
  if (/bed|nursery|guest/.test(n)) return "bed-outline";
  if (/kitchen|dining/.test(n)) return "silverware-fork-knife";
  if (/landing|hall|stair/.test(n)) return "stairs";
  if (/study|office/.test(n)) return "desk";
  if (/bath|shower|en-?suite|wc|toilet/.test(n)) return "shower";
  return "home-thermometer-outline";
}

/**
 * First-time setup: a room per HA area that has Hive valves not in a room yet, with the
 * area's temperature sensor if it has one. Untick any to leave out, then create them.
 */
export function RoomSetupDialog({ getHass, onDone }: { getHass: () => Hass; onDone: () => void }) {
  const [found, setFound] = useState<{ rooms: Suggestion[]; receivers: Receiver[] } | null>(null);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [receiver, setReceiver] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getHass()
      .callWS<{ rooms: Suggestion[]; receivers: Receiver[] }>({ type: "hive_local/rooms/suggest" })
      .then((r) => {
        setFound(r);
        setPicked(new Set(r.rooms.map((_, i) => i)));
      })
      .catch((e) => setError(errorText(e)));
    getHass()
      .callWS<{ valves: Candidate[]; sensors: Candidate[] }>({ type: "hive_local/rooms/candidates" })
      .then((r) => setNames(new Map([...r.valves, ...r.sensors].map((c) => [c.entity_id, c.name]))))
      .catch(() => {});
  }, [getHass]);

  const several = (found?.receivers.length ?? 0) > 1;
  const chosen = (found?.rooms ?? []).map((s, i) => [s, i] as const).filter(([, i]) => picked.has(i));
  const ready = chosen.length > 0 && (!several || chosen.every(([, i]) => receiver[i]));
  const valveCount = (found?.rooms ?? []).reduce((n, s) => n + s.valves.length, 0);

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      for (const [s, i] of chosen) {
        await getHass().callWS({ type: "hive_local/rooms/save", name: s.name, valves: s.valves, sensors: s.sensors, receiver: receiver[i] ?? null });
      }
      onDone();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };
  const toggle = (i: number) =>
    setPicked((p) => {
      const next = new Set(p);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });

  return (
    <EditorFrame dialog label="Set up your rooms" onClose={onDone}>
      <h2>Set up your rooms</h2>
      {!found && !error && <p className="muted setup-intro">Looking for your valves…</p>}
      {found && !found.rooms.length && (
        <p className="muted setup-intro">Every radiator valve with an area is already in a room. Give the others an area in Home Assistant, or add rooms by hand.</p>
      )}
      {found && found.rooms.length > 0 && (
        <>
          <p className="muted setup-intro">
            Found {valveCount} radiator valve{valveCount === 1 ? "" : "s"} in {found.rooms.length} area{found.rooms.length === 1 ? "" : "s"}. Pick the rooms to create. You can rename or change any of them later.
          </p>
          <div className="setup-list">
            {found.rooms.map((s, i) => {
              const on = picked.has(i);
              const valveNames = s.valves.map((v) => names.get(v) ?? v).join(", ");
              const sensorNames = s.sensors.map((id) => names.get(id) ?? id);
              const source = sensorNames.length > 1
                ? `Temperature: average of ${sensorNames.slice(0, -1).join(", ")} and ${sensorNames[sensorNames.length - 1]}`
                : sensorNames.length
                  ? `Temperature: ${sensorNames[0]}`
                  : s.valves.length === 1 ? "Temperature: from the valve" : "Temperature: average of the valves";
              return (
                <div key={s.name} className={`setup-room ${on ? "on" : ""}`}>
                  <button type="button" role="checkbox" aria-checked={on} className="setup-room-main" onClick={() => toggle(i)}>
                    <span className={`valve-check ${on ? "on" : ""}`} aria-hidden="true">{on && <Icon name="check" />}</span>
                    <span className="setup-room-text">
                      <span>{s.name}</span>
                      <span className="muted small">{valveNames}</span>
                      <span className="muted small">{source}</span>
                    </span>
                    <span className="device-icon"><Icon name={roomIcon(s.name)} /></span>
                  </button>
                  {several && on && (
                    <select aria-label={`Which receiver heats ${s.name}`} value={receiver[i] ?? ""} onChange={(e) => setReceiver((r) => ({ ...r, [i]: e.target.value }))}>
                      <option value="" disabled>Heated by…</option>
                      {found.receivers.map((r) => (
                        <option key={r.entry_id} value={r.entry_id}>{r.name}</option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
      {error && <div className="status error">{error}</div>}
      {found && found.rooms.length > 0 && (
        <button className="sheet-go" style={{ ["--hl-accent" as string]: "var(--hl-brand)" }} disabled={busy || !ready} onClick={create}>
          {busy ? "Creating…" : `Create ${chosen.length} room${chosen.length === 1 ? "" : "s"}`}
        </button>
      )}
      <button className="ghost sheet-cancel" onClick={onDone} disabled={busy}>
        {found?.rooms.length ? "I'll set them up myself" : "Close"}
      </button>
    </EditorFrame>
  );
}
