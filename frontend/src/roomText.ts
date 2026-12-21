/** Words about a room, shared by its card, page and editor. */
import { formatMinutes } from "./api";
import type { Room } from "./types";

export const LOW_BATTERY = 20;
export const fmt = (t: number | null) => (t == null ? "–" : `${t.toFixed(1)}°`);

/** Where the room temperature comes from, for the settings list: a sensor's name, or how many are averaged. */
export function sensorSource(room: Room): string {
  const sensors = room.sensor_states ?? [];
  if (!sensors.length) return "temperature from the valves";
  return sensors.length === 1 ? sensors[0].name : `average of ${sensors.length} sensors`;
}

/**
 * With several sensors (#23), the average and each reading: "Average of 2 sensors: Lounge 19.6°,
 * Bookshelf 20.1°". Null with one sensor or none, where the temperature says it all.
 */
export function sensorsLine(room: Room): { text: string; warn: boolean } | null {
  const sensors = room.sensor_states ?? [];
  if (sensors.length < 2) return null;
  const each = sensors.map((s) => `${s.name} ${s.temperature == null ? "not responding" : fmt(s.temperature)}`).join(", ");
  const reporting = sensors.filter((s) => s.temperature != null).length;
  if (!reporting) return null; // sensorNote says they're not responding
  return { text: `Average of ${reporting === sensors.length ? sensors.length : `${reporting} of ${sensors.length}`} sensors: ${each}`, warn: reporting < sensors.length };
}

/** Whether the room's valves heat to its sensor's reading (null when it has no sensor). */
export function sensorNote(room: Room): { text: string; warn: boolean } | null {
  if (!(room.sensors ?? []).length || !room.external_sensor) return null;
  const n = room.valve_states.length;
  const names = (s: string) => room.valve_states.filter((v) => v.external_sensor === s).map((v) => v.name);
  if (room.external_sensor === "off") return { text: n === 1 ? "The valve uses its own sensor" : "The valves use their own sensors", warn: false };
  if (room.external_sensor === "using") return { text: n === 1 ? "The valve uses the room sensor" : "The valves use the room sensor", warn: false };
  // A Sonoff TRVZB that stopped taking the room's reading (#133): it's switched back at the next check.
  if (room.external_sensor === "offline") {
    const lost = names("offline");
    return { text: `${n === 1 ? "The valve" : lost.join(", ")} stopped taking the room temperature and ${lost.length === 1 ? "uses its own sensor" : "use their own sensors"} for now`, warn: true };
  }
  if (room.external_sensor === "unsupported") {
    // A Sonoff TRVZB on ZHA can't take the room sensor's reading yet (#133): not a fault, just how it heats.
    if (!(room.capabilities?.includes("room_sensor") ?? true)) return { text: n === 1 ? "The valve heats to its own reading" : "The valves heat to their own readings", warn: false };
    return { text: n === 1 ? "This valve can't use the room sensor" : "These valves can't use the room sensor", warn: false };
  }
  if (room.temperature_source !== "sensor")
    return { text: room.sensors.length > 1 ? "Room sensors not responding: the valves use their own" : "Room sensor not responding: the valves use their own", warn: true };
  if (room.external_sensor === "partly") {
    const cant = names("unsupported");
    const using = names("using").length;
    return { text: `${using} of ${n} valves ${using === 1 ? "uses" : "use"} the room sensor${cant.length ? `; ${cant.join(", ")} can't` : ""}`, warn: false };
  }
  return { text: "Giving the valves the room temperature…", warn: false };
}

/** "Window open" (a sensor says so) or "Window open?" (we guessed, or a valve did), for cards. */
export function windowText(room: Room): string | null {
  if (!room.window) return null;
  return room.window.source === "sensor" ? "Window open" : "Window open?";
}

const clock = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null);

/** The longer story, for the room's Control tab. */
export function windowNote(room: Room): string | null {
  const w = room.window;
  if (!w) return null;
  const frost = `${(room.frost ?? 12).toFixed(0)}°`;
  if (w.source === "sensor") {
    const what = w.sensors.length ? w.sensors.join(", ") : "A window";
    return `${what} ${w.sensors.length > 1 ? "are" : "is"} open: the valves are at ${frost} until it's closed`;
  }
  if (w.source === "drop") {
    const until = clock(w.until);
    return `The room cooled quickly, so a window may be open: the valves are at ${frost}${until ? ` until ${until}` : ""}, or until it warms up again`;
  }
  const valves = w.valves.join(", ") || "A valve";
  return `${valves} closed itself for an open window. The boiler won't fire for this room meanwhile`;
}

/** What a room's mode means, for its page's subtitle. */
export function roomModeText(room: Room): string {
  if (room.boost) return `Boost · ${formatMinutes(room.boost.remaining)} left`;
  if (room.away) return "Away";
  if (room.preheat?.active_for) return `Pre-heating for ${room.preheat.active_for}`;
  return room.mode === "schedule" ? "On the valves' schedule" : room.mode === "off" ? "Off" : "Manual";
}
