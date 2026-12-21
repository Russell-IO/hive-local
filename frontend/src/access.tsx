import { createContext, useContext, type ReactNode } from "react";

/** What this Home Assistant user may do (#130), from hive_local/devices: `control` the heating, `admin` the settings. */
export interface Access {
  admin: boolean;
  control: boolean;
}

// Until hive_local/devices answers (and from an older backend without it), everything shows; the
// backend refuses what the user may not do either way.
export const FULL_ACCESS: Access = { admin: true, control: true };

export const AccessContext = createContext<Access>(FULL_ACCESS);

export const useAccess = () => useContext(AccessContext);

/** Its controls are disabled for a user who can't change the heating (a disabled fieldset, laid out as if it weren't there). */
export function Controls({ children }: { children: ReactNode }) {
  const { control } = useAccess();
  return (
    <fieldset className="hl-controls" disabled={!control}>
      {children}
    </fieldset>
  );
}
