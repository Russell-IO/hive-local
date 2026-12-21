import { createContext } from "react";

/**
 * The user may not change the heating (Home Assistant's read-only group, #130): the panel shows
 * state only. Most controls are hidden by the `write` class under the panel's `read-only` class;
 * this is for the places that render something else instead.
 */
export const ReadOnly = createContext(false);

export const SCHEDULE_VIEW_ONLY = "Schedules are read from the devices, which needs permission to change the heating.";
