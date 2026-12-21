import { useContext, useEffect, useState } from "react";
import { RoomCard } from "./Overview";
import { type DeviceTab, PageHeader } from "./PageHeader";
import { RoomPreheatCard } from "./Preheat";
import { ReadOnly, SCHEDULE_VIEW_ONLY } from "./ReadOnly";
import { RoomControl } from "./Rooms";
import { roomModeText, windowText } from "./roomText";
import { RoomScheduleDialog } from "./RoomSchedule";
import { Stats } from "./Stats";
import type { Device, Hass, Limits, Room, StatusMap } from "./types";

/**
 * A room on its own page, the same as heating's (Elliot: "an identical idea"): a back arrow
 * and its name, then Control (temperature and Boost, the target, Schedule / Manual / Off,
 * the valves), Schedule (the one kept on its valves) and History (its climate entity).
 */
export function RoomPage({
  getHass,
  roomId,
  devices,
  status,
  limits,
  tab,
  onTab,
  onBack,
}: {
  getHass: () => Hass;
  roomId: string;
  devices: Device[];
  status: StatusMap;
  limits: Limits | null;
  tab: DeviceTab;
  onTab: (t: DeviceTab) => void;
  onBack: () => void;
}) {
  const [room, setRoom] = useState<Room | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const unsub = getHass().connection.subscribeMessage<{ rooms: Room[] }>(
      (msg) => {
        const found = msg.rooms.find((r) => r.id === roomId) ?? null;
        setRoom(found);
        setGone(!found);
      },
      { type: "hive_local/rooms/subscribe" },
    );
    return () => {
      unsub.then((u) => u()).catch(() => {});
    };
  }, [getHass, roomId]);
  // Deleted from its own page (Edit room → Delete): back to the overview.
  useEffect(() => {
    if (gone) onBack();
  }, [gone, onBack]);
  // The schedule stays mounted (hidden) once opened, so moving between tabs keeps unsaved
  // changes and doesn't wake the valves again.
  const readOnly = useContext(ReadOnly);
  const [scheduleOpened, setScheduleOpened] = useState(tab === "schedule");
  useEffect(() => {
    if (tab === "schedule") setScheduleOpened(true);
  }, [tab]);

  if (!room) return null;
  const several = devices.length > 1;
  const heat = status[room.receiver ?? devices[0]?.entry_id ?? ""]?.heat;
  const subtitle = [several ? room.receiver_name : null, roomModeText(room)].filter(Boolean).join(" · ");

  return (
    <div className="device-page room-page">
      <PageHeader
        title={room.name}
        subtitle={
          <>
            {subtitle}
            {windowText(room) && <span className="warn"> · {windowText(room)}</span>}
          </>
        }
        tab={tab}
        onTab={onTab}
        onBack={onBack}
      />

      {tab === "control" && (
        <>
          <RoomCard
            getHass={getHass}
            room={room}
            showReceiver={false}
            limits={limits}
            defaultMinutes={heat?.boost_minutes ?? 60}
            defaultTemp={heat?.boost_temperature ?? 21}
            page
          />
          <RoomControl getHass={getHass} room={room} />
          <RoomPreheatCard getHass={getHass} room={room} />
        </>
      )}
      {scheduleOpened && (
        <div hidden={tab !== "schedule"}>
          {readOnly ? <p className="muted read-only-note">{SCHEDULE_VIEW_ONLY}</p> : <RoomScheduleDialog getHass={getHass} room={room} page />}
        </div>
      )}
      {tab === "history" && <Stats getHass={getHass} devices={devices} roomId={room.id} />}
    </div>
  );
}
