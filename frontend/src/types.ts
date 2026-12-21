export const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export type Day = (typeof DAYS)[number];

export type Channel = "heat" | "water";

export interface Transition {
  time: string; // HH:MM
  setpoint: number;
}

export type Schedule = Partial<Record<Day, Transition[]>>;

export interface Device {
  entry_id: string;
  name: string;
  model: string | null; // receiver model from Z2M or ZHA, e.g. "SLR1c"
  transport?: "z2m" | "zha";
  channels: Channel[];
}

export interface Limits {
  max_transitions: number;
  heat_min: number;
  heat_max: number;
  boost_min_temp: number;
  boost_max_minutes: number;
  water_on: number;
  water_off: number;
  /** Valves only: what "Off" writes (they can't switch off): the heating's frost protection. */
  frost?: number;
}

export type Mode = "schedule" | "manual" | "off" | "boost";

export interface ChannelStatus {
  mode: Mode;
  boost_remaining: number | null;
  current_temperature: number | null;
  setpoint: number | null;
  heating: boolean;
}

export interface ChannelInfo {
  status: ChannelStatus | null; // null until the receiver has reported
  boost_minutes: number;
  boost_temperature: number;
  frost_temperature: number; // HA-side setting, shown during schedule "off" periods
  preheat?: PreheatInfo; // heating only
  holiday?: HolidayInfo | null; // while away
  demand?: DemandInfo; // heating only
}

/** Rooms call for heat (heating): boost while a room this receiver heats is cold. Off by default. */
export interface DemandInfo {
  enabled: boolean;
  outside_schedule: boolean; // may heat during the schedule's "off" periods
  from_manual: boolean; // may heat while the heating is on Manual too
  on_manual: boolean; // its boost is running on top of Manual (it goes back to Manual)
  manual_setpoint: number | null; // the Manual hold it goes back to, while on_manual
  active: boolean; // our boost is running now
  rooms: string[]; // the rooms it's heating for, while active
  calling: string[]; // rooms that want heat now
  setpoint: number | null;
  /** Why it isn't heating: off, warm, no_rooms, stopped, mode, schedule_off, heating, holiday, preheat, waiting. */
  reason: string | null;
}

/** Holiday (away): heating holds `temperature`, hot water is off, until `until`. */
export interface HolidayInfo {
  until: string | null; // ISO, HA's local time; null: until you're back (the Away toggle)
  temperature: number | null; // heating only
  restore_mode: Exclude<Mode, "boost">; // what it goes back to
  holding: boolean; // heating is on the holiday's own boost (its fail-safe), not one started on top
}

/** Pre-heat (heating): start early so it's warm at the scheduled time. */
export interface PreheatInfo {
  enabled: boolean;
  max_lead: number; // minutes
  rate: number | null; // learned °C per hour, null until enough warm-ups
  warmups: number;
  warmups_needed: number;
  rate_known?: boolean; // false until the first learn after a fresh install
  schedule_known: boolean;
  active_for: string | null; // "07:00" while pre-heating
  setpoint?: number | null; // rooms: the temperature it's pre-heating to
  next: { at: string; setpoint: number; start: string; skipped?: boolean } | null;
  /** Weather-aware (#121): the outside temperature now (null without an outdoor entity), the
   * rate for it, and the fit (°C an hour faster per degree warmer; null until there's enough). */
  outdoor?: number | null;
  rate_now?: number | null;
  slope?: number | null;
  outdoor_range?: [number, number] | null;
  slope_warmups_needed?: number;
  /** Early stop (heating only): turn down before a scheduled drop when the house will coast. */
  early_stop?: EarlyStopInfo;
}

export interface EarlyStopInfo {
  enabled: boolean;
  max_lead: number; // minutes
  cooling: number | null; // learned °C an hour, null until enough cool-downs
  cooldowns: number;
  cooldowns_needed: number;
  stopping_for: string | null; // "22:30" while stopped early
  next: { at: string; setpoint: number; start: string; skipped?: boolean } | null;
}

/** entry_id -> channel -> info, pushed by hive_local/subscribe. */
export type StatusMap = Record<string, Partial<Record<Channel, ChannelInfo>>>;

/** The bits of HA's `hass` object we use. */
export interface Hass {
  callWS<T>(msg: Record<string, unknown>): Promise<T>;
  connection: {
    subscribeMessage<T>(callback: (msg: T) => void, msg: Record<string, unknown>): Promise<() => Promise<void>>;
    addEventListener?(event: "ready", listener: () => void): void;
    removeEventListener?(event: "ready", listener: () => void): void;
  };
  themes?: { darkMode?: boolean };
}

export const CHANNEL_LABEL: Record<Channel, string> = { heat: "Heating", water: "Hot water" };

/** home-assistant-js-websocket's code for a command cut off by a dropped connection. */
const ERR_CONNECTION_LOST = 3;

/** The {code, message} inside a websocket rejection: HA sends it bare, but a dropped
 * connection rejects with the whole result message ({type, success, error}). */
const wsError = (e: any) => (e && typeof e === "object" && e.error && typeof e.error === "object" ? e.error : e);

/** True when a command failed only because the connection dropped (the app was backgrounded, HA restarted). */
export const connectionLost = (e: any) => wsError(e)?.code === ERR_CONNECTION_LOST;

export const errorText = (e: any) => {
  const err = wsError(e);
  if (typeof err === "string") return err;
  if (typeof err?.message === "string" && err.message) return err.message;
  if (err?.code !== undefined) return `Error: ${err.code}`;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
};

/** A radiator valve's live state, as the backend reads it from its HA entity. */
export interface ValveState {
  entity_id: string;
  name: string;
  available: boolean;
  current_temperature: number | null;
  target: number | null;
  hvac_action: string | null;
  battery: string | null; // the battery sensor's state, e.g. "85"
  identify?: boolean; // HA has an Identify button for it (Find flashes its light)
  /** Whether it heats to the room sensor's reading (issue #3). */
  external_sensor?: "using" | "waiting" | "offline" | "unsupported" | "off";
  external_sensor_sent?: number | null; // °C last given to it
  external_sensor_reported?: number | null; // °C it reports holding (-80: its own sensor)
  radiator_covered?: boolean | null;
  /** Which valve it is: a Hive one, or a Sonoff TRVZB on Zigbee2MQTT (#62). */
  kind?: ValveKind | null;
}

export type ValveKind = "hive" | "sonoff_trvzb";
/** What only some valves can do: keep a schedule, use the room sensor, keep their clock set. */
export type ValveCapability = "schedule" | "room_sensor" | "clock";

/** hive_local/rooms/valves: any valve rooms can use, for the Devices tab. */
export interface ValveInfo extends ValveState {
  area: string | null;
  room: string | null; // the room it's in, if any
}

export interface Room {
  id: string;
  name: string;
  valves: string[];
  /** Temperature sensors, averaged (#23); none: the valves' own readings. */
  sensors: string[];
  receiver: string | null; // entry_id of the receiver (heating zone) that heats it
  receiver_name: string | null;
  /** Each sensor's name and reading now (null: not reporting). */
  sensor_states: SensorState[];
  valve_states: ValveState[];
  current_temperature: number | null;
  temperature_source: "sensor" | "valves" | null;
  target: number | null; // when all valves agree
  target_range: [number, number] | null; // when they don't
  heating: boolean;
  heating_valves: string[];
  unavailable: string[];
  lowest_battery: number | null;
  battery_low: boolean;
  sensor_on_valves?: boolean; // push the sensor's reading into the valves (default on)
  external_sensor?: "using" | "partly" | "waiting" | "offline" | "unsupported" | "off" | null;
  /** A room boost running now: the valves at `temperature` until `until` (ISO, local). */
  boost?: { until: string; temperature: number; remaining: number } | null;
  /** Like the room's climate entity: schedule (the valves' own), manual (hold the target) or off (5 °C). */
  mode?: RoomMode;
  /** Held Off by Away (the holiday or the Away toggle); its own mode comes back after. */
  away?: boolean;
  /** What Off holds the valves at: the room's receiver's frost protection. */
  frost?: number;
  /** A schedule is known to be on its valves (read or written here, or it's on Schedule). */
  has_schedule?: boolean;
  /** What every valve in the room can do (a Sonoff TRVZB can't take the room sensor, #62). */
  capabilities?: ValveCapability[];
  /** Warming the room up early for its valves' schedule (opt-in). */
  preheat?: PreheatInfo | null;
  /** Window sensors (binary sensors) for open windows (#9). */
  windows?: string[];
  /** Turn the valves down when a window's open (default on). */
  window_detection?: boolean;
  /** A window open now, or null. */
  window?: RoomWindow | null;
  /** How the room finds open windows: its sensors, the valves' own detection, a sharp drop, or off. */
  window_method?: "sensors" | "valves" | "drop" | "off" | null;
  /** While a window's open the valves sit at frost protection: the target they go back to. */
  window_target?: number | null;
}

export interface RoomWindow {
  /** sensor: a window sensor; drop: the room cooled sharply; valve: a valve closed itself. */
  source: "sensor" | "drop" | "valve";
  since: string | null;
  /** A drop's hold ends by then (ISO, local). */
  until: string | null;
  sensors: string[]; // names of the open window sensors
  valves: string[]; // names of the valves that closed themselves
}

export interface SensorState {
  entity_id: string;
  name: string;
  temperature: number | null;
}

export interface Candidate {
  entity_id: string;
  name: string;
  area: string | null;
  /** Window sensors only: their device class (window, door, opening, garage_door) and state now. */
  device_class?: string;
  state?: string;
  /** Temperature sensors only: the reading now (null: not reporting). */
  temperature?: number | null;
  /** Valves only: which kind, and what it can do. */
  kind?: ValveKind;
  capabilities?: ValveCapability[];
}

export interface Receiver {
  entry_id: string;
  name: string;
}

export type StatsPeriod = 1 | 7 | 30;

export interface StatsBucket {
  t: number; // epoch seconds
  current: number | null;
  target: number | null;
  heating: number | null; // fraction of the bucket spent heating; null = no data
  outdoor: number | null; // average outdoor temperature, if an outdoor source is set
}

/** hive_local/stats: one channel over a period, from HA's recorder. */
/** Room insights (#122), with a room's stats: null until learned (a few minutes after start). */
export interface RoomInsights {
  short: { target: number; shortfall: number; days: number; of: number } | null;
  cooling: number | null; // °C an hour with the boiler off
  warming: number | null; // °C an hour with its valves open and the boiler firing
  cools_fast: boolean;
  cooling_compare: InsightCompare | null;
  warming_compare: InsightCompare | null;
  learned_at: string | null;
}

export interface InsightCompare {
  room: string; // the room it's compared with: the slowest of the others
  rate: number;
  ratio: number;
  rank: "fastest" | "slowest" | null; // among three or more rooms
}

export interface Stats {
  start: number;
  end: number;
  period: StatsPeriod;
  entity_id: string;
  has_data: boolean;
  heating_minutes: number;
  known_minutes: number;
  unknown_minutes: number;
  cycles: number;
  boosts: number;
  mode_minutes: Record<Mode, number>;
  temperature: { avg: number | null; min: number | null; max: number | null };
  target_avg: number | null;
  /** null when the receiver has no outdoor temperature set (its options). */
  outdoor: { avg: number | null; min: number | null; max: number | null } | null;
  outdoor_entity: string | null;
  /** Rooms only. */
  insights?: RoomInsights | null;
  /** Estimated cost, heating only; null until a boiler output and gas price are set (Settings). */
  cost: {
    /** The boiler's average output while on: learned from a gas meter, else 40% of its rated output. */
    kw: number;
    basis: "meter" | "rated";
    boiler_kw: number | null;
    price: number;
    per_hour: number;
    currency: string;
    source: string;
  } | null;
  previous: {
    has_data: boolean;
    heating_minutes: number;
    known_minutes: number;
    cycles: number;
    outdoor_avg?: number | null;
  } | null;
  days: {
    start: number;
    heating_minutes: number | null;
    known_minutes: number;
    temp_avg: number | null;
    temp_min: number | null;
    temp_max: number | null;
    outdoor_avg: number | null;
    outdoor_min: number | null;
    outdoor_max: number | null;
  }[];
  offset: number;
  period_end: number;
  series: StatsBucket[];
}

export type RoomMode = "schedule" | "manual" | "off";
