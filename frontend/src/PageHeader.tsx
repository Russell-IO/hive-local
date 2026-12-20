import type { ReactNode } from "react";
import { Icon } from "./Icon";

export type DeviceTab = "control" | "schedule" | "history";

const TABS: { id: DeviceTab; label: string }[] = [
  { id: "control", label: "Control" },
  { id: "schedule", label: "Schedule" },
  { id: "history", label: "History" },
];

/** The top of a heating, hot water or room page: a back arrow, the name and mode, then Control · Schedule · History. */
export function PageHeader({ title, subtitle, tab, onTab, onBack }: { title: string; subtitle: ReactNode; tab: DeviceTab; onTab: (t: DeviceTab) => void; onBack: () => void }) {
  return (
    <>
      <div className="page-head">
        <button className="round ghost" onClick={onBack} aria-label="Back to the overview">
          <Icon name="chevron-left" />
        </button>
        <div className="page-title">
          <h2>{title}</h2>
          <span className="muted small">{subtitle}</span>
        </div>
      </div>
      <div className="page-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} className={t.id === tab ? "on" : ""} onClick={() => onTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
    </>
  );
}
