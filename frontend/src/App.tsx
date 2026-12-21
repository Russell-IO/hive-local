import { useCallback, useEffect, useState } from "react";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { Overview } from "./Overview";
import { DevicePage, type DeviceTab } from "./DevicePage";
import { Devices } from "./Devices";
import { Onboarding } from "./Onboarding";
import { RoomPage } from "./RoomPage";
import { ReadOnly } from "./ReadOnly";
import { Settings } from "./Settings";
import { Stats } from "./Stats";
import { errorText, type Channel, type Device, type Hass, type Limits, type StatusMap } from "./types";

interface Props {
  getHass: () => Hass;
  narrow: boolean;
  onToggleMenu: () => void;
}

type Tab = "overview" | "devices" | "stats" | "settings";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "view-dashboard-outline" },
  { id: "devices", label: "Devices", icon: "devices" },
  { id: "stats", label: "Stats", icon: "chart-box-outline" },
  { id: "settings", label: "Settings", icon: "tune-variant" },
];

export function App({ getHass, narrow, onToggleMenu }: Props) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [limits, setLimits] = useState<Limits | null>(null);
  const [status, setStatus] = useState<StatusMap>({});
  const [tab, setTab] = useState<Tab>("overview");
  // Heating or hot water opened from its Overview card, and which of its tabs is showing.
  const [opened, setOpened] = useState<{ entry: string; channel: Channel } | null>(null);
  const [deviceTab, setDeviceTab] = useState<DeviceTab>("control");
  // A room opened (as a sheet) from its Overview card.
  const [openedRoom, setOpenedRoom] = useState<string | null>(null);
  const [error, setError] = useState("");
  // The first-run walkthrough: shown until it's finished or skipped (stored house-wide).
  const [onboarding, setOnboarding] = useState(false);
  // The user may not change the heating (#130): state only, no Settings, no walkthrough. Unknown
  // (null) until hive_local/devices answers, and treated as read-only meanwhile, so no control
  // shows and then vanishes.
  const [canChange, setCanChange] = useState<boolean | null>(null);
  const readOnly = canChange !== true;

  useEffect(() => {
    getHass()
      .callWS<{ devices: Device[]; limits: Limits; read_only?: boolean }>({ type: "hive_local/devices" })
      .then((r) => {
        setDevices(r.devices);
        setLimits(r.limits);
        setCanChange(!r.read_only);
        if (r.read_only) setTab((t) => (t === "settings" ? "overview" : t));
      })
      .catch((e) => setError(errorText(e)));

    getHass()
      .callWS<{ onboarded?: boolean }>({ type: "hive_local/settings" })
      .then((r) => setOnboarding(r.onboarded === false))
      .catch(() => {});

    const unsub = getHass().connection.subscribeMessage<{ status: StatusMap }>(
      (msg) => setStatus(msg.status),
      { type: "hive_local/subscribe" },
    );
    return () => {
      unsub.then((u) => u()).catch(() => {});
    };
  }, [getHass]);

  // The dashboard card opens the panel on a device's or room's page: /hive?device=<entry>&channel=heat
  // or /hive?room=<id>. Read once at start and whenever HA navigates, then dropped from the URL.
  useEffect(() => {
    const follow = () => {
      const q = new URLSearchParams(window.location.search);
      const device = q.get("device");
      const room = q.get("room");
      if (!device && !room) return;
      setTab("overview");
      setDeviceTab("control");
      if (room) {
        setOpened(null);
        setOpenedRoom(room);
      } else {
        setOpenedRoom(null);
        setOpened({ entry: device!, channel: q.get("channel") === "water" ? "water" : "heat" });
      }
      history.replaceState(history.state, "", window.location.pathname);
    };
    follow();
    window.addEventListener("location-changed", follow);
    return () => window.removeEventListener("location-changed", follow);
  }, []);

  // A room opens its own page, like heating's (Control · Schedule · History).
  const openRoom = (id: string) => {
    setOpenedRoom(id);
    setDeviceTab("control");
  };
  const closeRoom = useCallback(() => setOpenedRoom(null), []);
  const openDevice = (entry: string, channel: Channel) => {
    setOpened({ entry, channel });
    setDeviceTab("control");
  };
  const goTo = (t: Tab) => {
    setTab(t);
    setOpened(null);
    setOpenedRoom(null);
  };
  const openedDevice = opened && devices.find((d) => d.entry_id === opened.entry);
  const tabs = readOnly ? TABS.filter((t) => t.id !== "settings") : TABS;

  return (
    <ReadOnly.Provider value={readOnly}>
    <div className={readOnly ? "panel read-only" : "panel"}>
      <header>
        <div className="toolbar-row">
          {narrow && (
            <button className="menu" onClick={onToggleMenu} aria-label="Menu">
              <Icon name="menu" />
            </button>
          )}
          <div className="brand">
            <Logo />
            <h1>Hive Local</h1>
          </div>
          <nav className="tabs" role="tablist">
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-selected={t.id === tab} className={t.id === tab ? "on" : ""} onClick={() => goTo(t.id)}>
                <Icon name={t.icon} />
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main>
        {canChange === false && (
          <div className="status read-only-note">
            <Icon name="eye-outline" /> View only: your account can't change the heating.
          </div>
        )}
        {error && <div className="status error">{error}</div>}
        {!devices.length && !error && (
          <div className="empty-state">
            <Logo size={56} />
            <p>No receivers yet. Add one under Settings → Devices & services → Add integration → Hive Local.</p>
          </div>
        )}

        {/* A device's page opens over whichever tab it was opened from; back returns there. */}
        {openedDevice && limits ? (
          <DevicePage
            key={`${opened!.entry}-${opened!.channel}`}
            getHass={getHass}
            device={openedDevice}
            channel={opened!.channel}
            info={status[openedDevice.entry_id]?.[opened!.channel]}
            limits={limits}
            showDevice={devices.length > 1}
            tab={deviceTab}
            onTab={setDeviceTab}
            onBack={() => setOpened(null)}
          />
        ) : openedRoom ? (
          <RoomPage
            key={openedRoom}
            getHass={getHass}
            roomId={openedRoom}
            devices={devices}
            status={status}
            limits={limits}
            tab={deviceTab}
            onTab={setDeviceTab}
            onBack={closeRoom}
          />
        ) : (
          <>
            {tab === "overview" && (
              <Overview getHass={getHass} devices={devices} status={status} limits={limits} onOpenDevice={openDevice} onOpenRoom={openRoom} />
            )}
            {tab === "devices" && devices.length > 0 && <Devices getHass={getHass} devices={devices} status={status} onOpenDevice={openDevice} />}
            {tab === "stats" && devices.length > 0 && <Stats getHass={getHass} devices={devices} />}
            {tab === "settings" && !readOnly && devices.length > 0 && <Settings getHass={getHass} devices={devices} status={status} onSetup={() => setOnboarding(true)} />}
          </>
        )}
      </main>

      {onboarding && !readOnly && devices.length > 0 && (
        <Onboarding
          getHass={getHass}
          devices={devices}
          status={status}
          onDone={() => {
            setOnboarding(false);
            setTab("overview");
            getHass().callWS({ type: "hive_local/settings/set", onboarded: true }).catch(() => {});
          }}
        />
      )}
    </div>
    </ReadOnly.Provider>
  );
}
