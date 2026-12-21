import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { useEscape } from "./api";
import { DAYS, errorText, type Day, type Hass, type Schedule } from "./types";
import { useAccess } from "./access";

/** A week as it was read from or written to the receiver or valves (hive_local/schedules). */
interface Version {
  id: string;
  at: number;
  source: "read" | "write";
  schedule: Schedule;
  complete: boolean;
}

interface Profile {
  name: string;
  at: number;
  schedule: Schedule;
}

/** A built-in recommended week: applies like a profile, but can't be deleted or saved over. */
interface Preset {
  name: string;
  description: string;
  schedule: Schedule;
}

interface Library {
  versions: Version[];
  profiles: Profile[];
  presets?: Preset[];
  replaced?: boolean;
}

/** Which schedule: `{entry_id, channel}` for a receiver, `{room_id}` for a room's valves. */
export type LibraryKey = Record<string, string>;

const short = (d: Day) => d[0].toUpperCase() + d.slice(1, 3);
const TIME = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const DATE = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

/** "Today, 14:02", "Yesterday, 09:10", "Mon 24 Nov, 14:02". */
function when(at: number) {
  const d = new Date(at * 1000);
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000);
  const day = days === 0 ? "Today" : days === 1 ? "Yesterday" : DATE.format(d);
  return `${day}, ${TIME.format(d)}`;
}
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** The days `other` would change in `current`. */
function changes(current: Schedule, other: Schedule): Day[] {
  return DAYS.filter((d) => other[d]?.length && JSON.stringify(other[d]) !== JSON.stringify(current[d]));
}

function changesText(days: Day[]) {
  if (!days.length) return "Same as now";
  if (days.length === 7) return "Different every day";
  return `Different on ${days.map(short).join(", ")}`;
}

function useLibrary(getHass: () => Hass, which: LibraryKey) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getHass()
      .callWS<Library>({ type: "hive_local/schedules", ...which })
      .then(setLibrary, (e) => setError(errorText(e)));
    // which is a new object each render; its values are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getHass, JSON.stringify(which)]);
  return { library, setLibrary, error, setError };
}

function Sheet({ title, intro, onClose, children }: { title: string; intro: string; onClose: () => void; children: React.ReactNode }) {
  useEscape(onClose);
  return (
    <div className="sheet-backdrop" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="sheet heat lib-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <span className="sheet-handle" />
        <div className="sheet-title">
          <h2>{title}</h2>
          <span className="muted small">{intro}</span>
        </div>
        {children}
        <button className="ghost sheet-cancel" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

/** Every week read from or saved to the receiver (or valves), newest first: load one back into the editor. */
export function VersionsSheet({
  getHass,
  which,
  noun,
  current,
  onRestore,
  onClose,
}: {
  getHass: () => Hass;
  which: LibraryKey;
  noun: string;
  current: Schedule;
  onRestore: (v: Version, label: string) => void;
  onClose: () => void;
}) {
  const { library, error } = useLibrary(getHass, which);
  const versions = library?.versions ?? [];
  return (
    <Sheet title="Earlier versions" intro={`Every read and save is kept here, the last 20. Restoring one shows it as unsaved changes, so you can check it before saving it to the ${noun}.`} onClose={onClose}>
      {error && <div className="status error">{error}</div>}
      {library && !versions.length && <p className="muted lib-empty">Nothing yet: each read and save adds one.</p>}
      {versions.length > 0 && (
        <ul className="lib-list">
          {versions.map((v, i) => {
            const days = changes(current, v.schedule);
            const label = when(v.at);
            const missing = DAYS.filter((d) => !v.schedule[d]?.length).length;
            return (
              <li key={v.id} className="lib-row">
                <span className="lib-icon"><Icon name={v.source === "write" ? "upload" : "download"} /></span>
                <span className="lib-text">
                  <span className="lib-name">{label}{i === 0 && <span className="lib-chip">Latest</span>}</span>
                  <span className="muted small">
                    {v.source === "write" ? "Saved" : "Read"}
                    {missing ? ` · ${7 - missing} of 7 days` : ""} · {changesText(days)}
                  </span>
                </span>
                <button onClick={() => onRestore(v, label)} disabled={!days.length}>Restore</button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}

/** Named weeks ("Winter", "Working from home"): save what's shown, or load one into the editor. */
export function ProfilesSheet({
  getHass,
  which,
  current,
  onApply,
  onClose,
}: {
  getHass: () => Hass;
  which: LibraryKey;
  current: Schedule;
  onApply: (p: Profile | Preset) => void;
  onClose: () => void;
}) {
  const { library, setLibrary, error, setError } = useLibrary(getHass, which);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const profiles = library?.profiles ?? [];
  const presets = library?.presets ?? [];
  const empty = !DAYS.some((d) => current[d]?.length);
  // Saving and deleting profiles changes Hive Local's own configuration: admins only (#130).
  const { admin } = useAccess();

  const call = async (msg: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      const r = await getHass().callWS<Library>({ ...msg, ...which });
      setLibrary(r);
      return r;
    } catch (e) {
      setError(errorText(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const r = await call({ type: "hive_local/schedules/profile/save", name, schedule: current });
    if (!r) return;
    setSaved(`${r.replaced ? "Replaced" : "Saved"} ${name.trim()}.`);
    setName("");
  };

  return (
    <Sheet title="Profiles" intro="Weeks you switch between, like Winter or Working from home, plus a recommended week to start from. Applying one shows it as unsaved changes; saving writes only the days that differ." onClose={onClose}>
      {admin && (
      <form className="lib-save" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <span className="sheet-label">Save the schedule shown now as</span>
        <div className="lib-save-row">
          <input type="text" value={name} maxLength={40} placeholder="A name, like Winter" onChange={(e) => { setName(e.target.value); setSaved(null); }} aria-label="Profile name" />
          <button type="submit" className="primary" disabled={busy || empty || !name.trim()}>Save</button>
        </div>
        {profiles.some((p) => p.name.toLowerCase() === name.trim().toLowerCase()) && (
          <span className="muted small">This replaces the profile of the same name.</span>
        )}
      </form>
      )}
      {error && <div className="status error">{error}</div>}
      {saved && <div className="status ok">{saved}</div>}
      {library && !profiles.length && !presets.length && <p className="muted lib-empty">No profiles yet.</p>}
      {(presets.length > 0 || profiles.length > 0) && (
        <ul className="lib-list">
          {presets.map((p) => {
            const days = changes(current, p.schedule);
            return (
              <li key={`preset:${p.name}`} className="lib-row">
                <span className="lib-icon"><Icon name="bookmark-outline" /></span>
                <span className="lib-text">
                  <span className="lib-name">{p.name}<span className="lib-chip">Recommended</span></span>
                  <span className="muted small">{p.description} · {changesText(days)}</span>
                </span>
                <button onClick={() => onApply(p)} disabled={!days.length}>Apply</button>
              </li>
            );
          })}
          {profiles.map((p) => {
            const days = changes(current, p.schedule);
            return (
              <li key={p.name} className="lib-row">
                <span className="lib-icon"><Icon name="bookmark-outline" /></span>
                <span className="lib-text">
                  <span className="lib-name">{p.name}</span>
                  <span className="muted small">{changesText(days)}</span>
                </span>
                {confirm === p.name ? (
                  <button className="danger" onClick={() => { setConfirm(null); call({ type: "hive_local/schedules/profile/delete", name: p.name }); }} disabled={busy}>
                    Delete
                  </button>
                ) : (
                  <>
                    {admin && <button className="round ghost" aria-label={`Delete ${p.name}`} onClick={() => setConfirm(p.name)} disabled={busy}>
                      <Icon name="delete-outline" />
                    </button>}
                    <button onClick={() => onApply(p)} disabled={!days.length}>Apply</button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
