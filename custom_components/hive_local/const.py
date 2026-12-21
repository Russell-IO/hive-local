"""Constants for Hive Local."""

from datetime import timedelta

from .schedules.schedule import HEAT_MAX, HEAT_MIN, WATER_OFF, WATER_ON  # noqa: F401 - re-exported; 1 °C = "off" in a schedule

DOMAIN = "hive_local"

CONF_TRANSPORT = "transport"
CONF_DEVICE = "device"
CONF_DEVICE_ID = "device_id"  # ZHA: the HA device registry id
CONF_MODEL = "model"
CONF_Z2M_MODEL = "z2m_model"  # the receiver's own model string (from Z2M or ZHA), e.g. SLR1c
CONF_BASE_TOPIC = "base_topic"

# Entries from before ZHA support have no CONF_TRANSPORT and are Z2M.
TRANSPORT_Z2M = "z2m"
TRANSPORT_ZHA = "zha"

DEFAULT_BASE_TOPIC = "zigbee2mqtt"

MODEL_SLR1 = "slr1"  # SLR1 / SLR1b/c/d / OTR1 — single endpoint, heating only
MODEL_SLR2 = "slr2"  # SLR2 / SLR2b/c/d — heat + water endpoints

CHANNEL_HEAT = "heat"
CHANNEL_WATER = "water"

PANEL_URL = "hive"
PANEL_COMPONENT = "hive-local-panel"
STATIC_URL = "/hive_local_static"

# Fired (with no args) whenever any receiver's status changes; the per-entry
# signal is f"{SIGNAL_STATUS}_{entry_id}".
SIGNAL_STATUS = f"{DOMAIN}_status"
# Fired when rooms are added, changed or removed, or anything shown on them changes.
SIGNAL_ROOMS = f"{DOMAIN}_rooms"

# Hive app allows ~6 events per day; Zigbee spec allows 10 per command.
MAX_TRANSITIONS = 6

BOOST_MIN_TEMP = 5.0  # Z2M docs: boost/manual setpoint is 5-32°C
MANUAL_DEFAULT_TEMP = 20.0

DEFAULT_BOOST_MINUTES = 30
DEFAULT_BOOST_TEMP = 21.0

# The receiver reports 1°C during a schedule "off" period and doesn't expose its
# frost-protection temperature, so the user sets it in HA to match the thermostat.
# Display only: it's never sent to the receiver. Same default as Hive Local Thermostat.
FROST_MIN = 5.0
FROST_MAX = 16.0
DEFAULT_FROST_TEMP = 12.0

# Hot water on/off in a schedule, as the panel sees them: WATER_ON / WATER_OFF, from
# schedule.py. The receiver holds 99 / 0 and the transports translate (issue #48).

# How long to collect getWeeklySchedule replies (one per day).
READ_TIMEOUT = 4.0
# The same for a Hive radiator valve, which sleeps between polls of its parent (#5).
VALVE_READ_TIMEOUT = 15.0
# How long to keep trying a request a sleeping Hive valve hasn't picked up (seconds).
VALVE_WAKE_WAIT = 120.0

# How long the config flow waits for Z2M's retained bridge/devices list.
DEVICES_TIMEOUT = 5.0

# SLR2 Thermostat endpoints. SLR1 has one; we use whichever endpoint has the cluster.
ZHA_EP_HEAT = 5
ZHA_EP_WATER = 6

# ZHA doesn't set up reporting for the hold attributes, so re-read them this often.
ZHA_REFRESH_INTERVAL = timedelta(minutes=5)
# After a write or a reported mode/setpoint change, re-read the state this many seconds later.
ZHA_REFRESH_DELAY = 3.0

# How often to re-apply the Hive thermostat's temperature reporting (see zcl.py),
# in case ZHA reconfigured it.
THERMOSTAT_REPORTING_REFRESH = timedelta(hours=24)

# While boosting, re-read the hold duration so the remaining time stays current.
BOOST_POLL_INTERVAL = timedelta(seconds=60)

# If a boost is still running this long after it should have ended, end it ourselves
# (the receiver can lose the hold duration and boost indefinitely).
BOOST_DEADLINE_GRACE = timedelta(minutes=2)

# Holiday mode: the longest holiday we accept.
HOLIDAY_MAX_DAYS = 365

# Pre-heat: how far ahead it may start at most (minutes), and how much history it learns from.
DEFAULT_PREHEAT_MAX_LEAD = 120
PREHEAT_MAX_LEAD_MIN = 15
PREHEAT_MAX_LEAD_MAX = 240
PREHEAT_LEARN_DAYS = 14
PREHEAT_LEARN_INTERVAL = timedelta(hours=6)
# Early stop (#121): turn the heating down this many minutes before a scheduled drop, at most.
DEFAULT_EARLY_STOP_MAX_LEAD = 30
EARLY_STOP_MAX_LEAD_MIN = 10
EARLY_STOP_MAX_LEAD_MAX = 90
