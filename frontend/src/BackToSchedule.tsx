import { Icon } from "./Icon";

/**
 * A row on a heating, hot water or room page while it isn't following its schedule (Manual,
 * Off or a boost): one tap ends the boost and goes back to the schedule.
 */
export function BackToSchedule({ text, busy, onClick }: { text: string; busy: boolean; onClick: () => void }) {
  return (
    <div className="holiday-row back-to-schedule">
      <Icon name="calendar-clock" />
      <span className="holiday-text">{text}</span>
      <button className="ghost write" disabled={busy} onClick={onClick}>Back to schedule</button>
    </div>
  );
}
