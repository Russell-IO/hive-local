import { useContext, useState } from "react";
import { useSender, type Result } from "./api";
import { Icon } from "./Icon";
import { ReadOnly } from "./ReadOnly";
import { errorText, type Device, type EarlyStopInfo, type Hass, type PreheatInfo, type Room } from "./types";

const LEADS = [60, 90, 120, 180];
const STOP_LEADS = [15, 30, 45, 60];

/** "1 h", "1½ h", "45 min". */
function leadText(m: number) {
  if (m < 60) return `${m} min`;
  return `${m / 60} h`.replace(".5 h", "½ h");
}

/**
 * Pre-heat on the heating Control tab: start early so it's warm at the scheduled time.
 * Learns how fast the house warms up from the recorder; off by default.
 */
export function PreheatCard({ getHass, device, info }: { getHass: () => Hass; device: Device; info: PreheatInfo }) {
  const { busy, result, send } = useSender(getHass, device.entry_id, "heat");
  return <PreheatBody info={info} busy={busy} result={result} send={(msg, done) => send({ type: "hive_local/preheat", ...msg }, done)} />;
}

/**
 * The same for a room on its valves' schedule (its page's Control tab): its valves go to the
 * coming temperature early, and the boiler is asked for heat.
 */
export function RoomPreheatCard({ getHass, room }: { getHass: () => Hass; room: Room }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  if (!room.preheat) return null;
  const send = async (msg: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await getHass().callWS({ type: "hive_local/rooms/preheat", room_id: room.id, ...msg });
      setResult({ kind: "ok", text: done });
    } catch (e) {
      setResult({ kind: "error", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };
  return <PreheatBody info={room.preheat} busy={busy} result={result} send={send} room={room} />;
}

function PreheatBody({
  info,
  busy,
  result,
  send,
  room,
}: {
  info: PreheatInfo;
  busy: boolean;
  result: Result;
  send: (msg: Record<string, unknown>, done: string) => void;
  room?: Room;
}) {
  const what = room ? "this room" : "your home";
  // A view-only user (#130): no instructions they can't follow.
  const readOnly = useContext(ReadOnly);
  const leads = [...new Set([...LEADS, info.max_lead])].sort((a, b) => a - b);

  let line: string;
  const offSchedule = room && room.mode !== "schedule";
  if (!info.enabled)
    line = room
      ? "Warm the room up early, so it's there by the time its valves' schedule says."
      : "Start heating early, so it's warm by the time the schedule says.";
  else if (info.active_for) line = `Pre-heating now${info.setpoint != null ? ` to ${info.setpoint}°` : ""}, for ${info.active_for}.`;
  else if (offSchedule) line = "Only while the room is on Schedule (its valves' own schedule).";
  else if (info.rate == null && info.rate_known === false) line = `Working out how fast ${what} warms up…`;
  else if (info.rate == null)
    line = `Still learning how fast ${what} warms up (${info.warmups} of ${info.warmups_needed} warm-ups seen).`;
  else if (!info.schedule_known)
    line = room ? `Reading the valves' schedule${readOnly ? "" : " (open the Schedule tab, or press a valve's dial to wake it)"}…` : "Reading the heating schedule…";
  else if (info.next?.skipped)
    line = `Not pre-heating for ${info.next.at}: it was stopped early.${readOnly ? "" : " Turn pre-heat off and on to start it again."}`;
  else if (info.next)
    line =
      `Next: starts ${info.next.start} to reach ${info.next.setpoint}° by ${info.next.at}` +
      (info.slope != null && info.outdoor != null ? `, it's ${Math.round(info.outdoor)}° outside.` : ".");
  else line = "Nothing to pre-heat for yet.";

  return (
    <section className="card preheat">
      <div className="target-row">
        <div className="device-row">
          <span className="device-icon"><Icon name="sun-clock" /></span>
          <div className="target-text">
            <span className="target-label">Pre-heat</span>
            <span className="muted small">{line}</span>
          </div>
        </div>
        <div className="segmented write" role="radiogroup" aria-label="Pre-heat">
          {[true, false].map((on) => (
            <button
              key={String(on)}
              role="radio"
              aria-checked={info.enabled === on}
              className={info.enabled === on ? "on" : ""}
              disabled={busy}
              onClick={() => send({ enabled: on }, on ? "Pre-heat on" : "Pre-heat off")}
            >
              {on ? "On" : "Off"}
            </button>
          ))}
        </div>
      </div>
      {info.enabled && (
        <div className="target-row">
          <div className="target-text">
            <span>Start at most<span className="view-only"> {leadText(info.max_lead)}</span></span>
            <span className="muted small">
              {rateLine(info, room ? "This room" : "Your home")}
            </span>
          </div>
          <div className="segmented write" role="radiogroup" aria-label="Start at most">
            {leads.map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={info.max_lead === m}
                className={info.max_lead === m ? "on" : ""}
                disabled={busy}
                onClick={() => send({ max_lead: m }, "Saved")}
              >
                {leadText(m)}
              </button>
            ))}
          </div>
        </div>
      )}
      {!room && info.early_stop && <EarlyStop info={info.early_stop} busy={busy} send={send} />}
      {room && info.active_for && (
        <div className="room-sheet-actions write">
          <button className="ghost" disabled={busy} onClick={() => send({ stop: true }, "Stopped")}>
            <span className="stop-square" /> Stop pre-heating
          </button>
        </div>
      )}
      {result?.kind === "error" && <div className="status error">{result.text}</div>}
    </section>
  );
}

/** How fast it warms: for the temperature outside now once that's learned, else the median. */
function rateLine(info: PreheatInfo, who: string) {
  if (info.rate == null) return "Before the scheduled time";
  if (info.slope != null && info.rate_now != null && info.outdoor != null)
    return `${who} warms about ${info.rate_now.toFixed(1)}° an hour at ${Math.round(info.outdoor)}° outside`;
  return `${who} warms about ${info.rate.toFixed(1)}° an hour`;
}

/** Early stop (heating): turn down before a scheduled drop when the house will coast to it. */
function EarlyStop({
  info,
  busy,
  send,
}: {
  info: EarlyStopInfo;
  busy: boolean;
  send: (msg: Record<string, unknown>, done: string) => void;
}) {
  const leads = [...new Set([...STOP_LEADS, info.max_lead])].sort((a, b) => a - b);
  let line: string;
  if (!info.enabled) line = "Turn the heating down before the schedule drops, when your home will stay warm until then.";
  else if (info.stopping_for) line = `Stopped early: the schedule takes over at ${info.stopping_for}.`;
  else if (info.cooling == null) line = `Still learning how fast your home cools (${info.cooldowns} of ${info.cooldowns_needed} cool-downs seen).`;
  else if (info.next?.skipped) line = `Not stopping early for ${info.next.at}: it was changed by hand.`;
  else if (info.next) line = `Stopping early at ${info.next.start}, for ${info.next.at}.`;
  else line = "Nothing to stop early for yet.";
  return (
    <>
      <div className="target-row early-stop">
        <div className="device-row">
          <span className="device-icon"><Icon name="weather-night" /></span>
          <div className="target-text">
            <span className="target-label">Stop early</span>
            <span className="muted small">{line}</span>
          </div>
        </div>
        <div className="segmented write" role="radiogroup" aria-label="Stop early">
          {[true, false].map((on) => (
            <button
              key={String(on)}
              role="radio"
              aria-checked={info.enabled === on}
              className={info.enabled === on ? "on" : ""}
              disabled={busy}
              onClick={() => send({ early_stop: on }, on ? "Early stop on" : "Early stop off")}
            >
              {on ? "On" : "Off"}
            </button>
          ))}
        </div>
      </div>
      {info.enabled && (
        <div className="target-row">
          <div className="target-text">
            <span>Stop at most<span className="view-only"> {leadText(info.max_lead)}</span></span>
            <span className="muted small">
              {info.cooling != null ? `Your home cools about ${info.cooling.toFixed(1)}° an hour with the boiler off` : "Before the scheduled drop"}
            </span>
          </div>
          <div className="segmented write" role="radiogroup" aria-label="Stop at most">
            {leads.map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={info.max_lead === m}
                className={info.max_lead === m ? "on" : ""}
                disabled={busy}
                onClick={() => send({ early_stop_max_lead: m }, "Saved")}
              >
                {leadText(m)}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
